import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady } from '@/lib/db';
import { getSelectedSpkContext, resolvePeriodContext } from '@/lib/period';
import { assertSameOrigin, getClientIp, validateAlternativePayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { alternatives, period } = await getSelectedSpkContext();
  return NextResponse.json({ alternatives, period });
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('spk:write');
  if (!auth.ok) return auth.response;

  const ctx = await resolvePeriodContext();
  if (ctx.isReadOnly) {
    return NextResponse.json(
      { error: `Periode ${ctx.period.code} berstatus Selesai (Arsip) dan terkunci dari perubahan.` },
      { status: 409 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const validated = validateAlternativePayload(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const d = validated.data;
  const pool = await ensureDatabaseReady();
  const conn = await pool.getConnection();
  let insertId = 0;

  try {
    await conn.beginTransaction();
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO \`alternatives\`
       (\`period_id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ctx.period.id,
        d.code,
        d.name,
        d.pricePerUser,
        d.platformFeeMonthly,
        d.fixedFeeYearly,
        d.implMinMonths,
        d.implMaxMonths,
        d.companySizeIndex,
        d.easeOfUse,
        d.customerService,
        d.reviewCount,
        d.notes,
        d.capterraUrl,
        d.pricingUrl,
      ],
    );
    insertId = res.insertId;

    for (const [critIdStr, scoreVal] of Object.entries(d.extraScores)) {
      const critId = Number(critIdStr);
      await conn.execute(
        `INSERT INTO \`alternative_scores\` (\`alternative_id\`, \`criterion_id\`, \`value\`) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`)`,
        [insertId, critId, scoreVal],
      );
    }

    await conn.commit();
  } catch (err: unknown) {
    await conn.rollback();
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json(
        { error: `Kode alternatif ${d.code} sudah digunakan pada periode ${ctx.period.code}.` },
        { status: 409 },
      );
    }
    throw err;
  } finally {
    conn.release();
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'ALT_CREATE',
    entityType: 'alternative',
    entityId: insertId,
    summary: `[${ctx.period.code}] Menambahkan alternatif ${d.code} (${d.name})`,
    metadata: { periodId: ctx.period.id, periodCode: ctx.period.code, code: d.code, name: d.name },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, id: insertId }, { status: 201 });
}
