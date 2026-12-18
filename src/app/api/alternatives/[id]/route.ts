import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady, getPeriodById } from '@/lib/db';
import { getSelectedSpkContext } from '@/lib/period';
import { assertSameOrigin, getClientIp, validateAlternativePayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const altId = Number(id);
  if (!Number.isInteger(altId) || altId <= 0) {
    return NextResponse.json({ error: 'ID alternatif tidak valid.' }, { status: 400 });
  }

  const { alternatives } = await getSelectedSpkContext();
  const found = alternatives.find((a) => a.id === altId);
  if (!found) {
    return NextResponse.json({ error: 'Alternatif tidak ditemukan.' }, { status: 404 });
  }
  return NextResponse.json({ alternative: found });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('spk:write');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const altId = Number(id);
  if (!Number.isInteger(altId) || altId <= 0) {
    return NextResponse.json({ error: 'ID alternatif tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [ownerRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`period_id\` FROM \`alternatives\` WHERE \`id\` = ? LIMIT 1`,
    [altId],
  );
  if (ownerRows.length === 0) {
    return NextResponse.json({ error: 'Alternatif tidak ditemukan.' }, { status: 404 });
  }
  const ownerPeriod = await getPeriodById(Number(ownerRows[0].period_id));
  if (ownerPeriod?.status === 'closed') {
    return NextResponse.json(
      { error: `Periode ${ownerPeriod.code} berstatus Selesai (Arsip) dan terkunci dari perubahan.` },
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
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    const [res] = await conn.execute<ResultSetHeader>(
      `UPDATE \`alternatives\`
       SET \`code\` = ?, \`name\` = ?, \`price_per_user\` = ?, \`platform_fee_monthly\` = ?, \`fixed_fee_yearly\` = ?,
           \`impl_min_months\` = ?, \`impl_max_months\` = ?, \`company_size_index\` = ?, \`ease_of_use\` = ?,
           \`customer_service\` = ?, \`review_count\` = ?, \`notes\` = ?, \`capterra_url\` = ?, \`pricing_url\` = ?
       WHERE \`id\` = ?`,
      [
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
        altId,
      ],
    );

    if (res.affectedRows === 0) {
      await conn.rollback();
      return NextResponse.json({ error: 'Alternatif tidak ditemukan.' }, { status: 404 });
    }

    for (const [critIdStr, scoreVal] of Object.entries(d.extraScores)) {
      const critId = Number(critIdStr);
      await conn.execute(
        `INSERT INTO \`alternative_scores\` (\`alternative_id\`, \`criterion_id\`, \`value\`) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`)`,
        [altId, critId, scoreVal],
      );
    }

    await conn.commit();
  } catch (err: unknown) {
    await conn.rollback();
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: `Kode alternatif ${d.code} sudah digunakan pada periode ini.` }, { status: 409 });
    }
    throw err;
  } finally {
    conn.release();
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'ALT_UPDATE',
    entityType: 'alternative',
    entityId: altId,
    summary: `[${ownerPeriod?.code ?? ''}] Memperbarui alternatif ${d.code} (${d.name})`,
    metadata: { periodCode: ownerPeriod?.code, code: d.code, name: d.name },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('spk:write');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const altId = Number(id);
  if (!Number.isInteger(altId) || altId <= 0) {
    return NextResponse.json({ error: 'ID alternatif tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [existing] = await pool.execute<RowDataPacket[]>(
    `SELECT \`period_id\`, \`code\`, \`name\` FROM \`alternatives\` WHERE \`id\` = ? LIMIT 1`,
    [altId],
  );
  if (existing.length === 0) {
    return NextResponse.json({ error: 'Alternatif tidak ditemukan.' }, { status: 404 });
  }
  const ownerPeriod = await getPeriodById(Number(existing[0].period_id));
  if (ownerPeriod?.status === 'closed') {
    return NextResponse.json(
      { error: `Periode ${ownerPeriod.code} berstatus Selesai (Arsip) dan terkunci dari perubahan.` },
      { status: 409 },
    );
  }

  await pool.execute(`DELETE FROM \`alternatives\` WHERE \`id\` = ?`, [altId]);

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'ALT_DELETE',
    entityType: 'alternative',
    entityId: altId,
    summary: `[${ownerPeriod?.code ?? ''}] Menghapus alternatif ${String(existing[0].code)} (${String(existing[0].name)})`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
