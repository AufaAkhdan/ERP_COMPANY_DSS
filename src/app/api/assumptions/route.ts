import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady } from '@/lib/db';
import { getSelectedSpkContext, resolvePeriodContext } from '@/lib/period';
import { assertSameOrigin, getClientIp, validateAssumptionsPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { assumptions, period } = await getSelectedSpkContext();
  return NextResponse.json({ assumptions, period });
}

export async function PUT(request: NextRequest) {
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

  const validated = validateAssumptionsPayload(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const d = validated.data;
  const pool = await ensureDatabaseReady();
  await pool.execute(
    `INSERT INTO \`assumptions\` (\`period_id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       \`users\` = VALUES(\`users\`),
       \`kurs\` = VALUES(\`kurs\`),
       \`min_reviews\` = VALUES(\`min_reviews\`),
       \`sens_target_code\` = VALUES(\`sens_target_code\`),
       \`sens_weight_up\` = VALUES(\`sens_weight_up\`),
       \`sens_weight_down\` = VALUES(\`sens_weight_down\`)`,
    [ctx.period.id, d.users, d.kurs, d.minReviews, d.sensTargetCode, d.sensWeightUp, d.sensWeightDown],
  );

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'ASSUMPTION_UPDATE',
    entityType: 'assumptions',
    entityId: ctx.period.id,
    summary: `[${ctx.period.code}] Memperbarui asumsi global (${d.users} user, kurs Rp ${d.kurs.toLocaleString('id-ID')}, min ${d.minReviews} ulasan)`,
    metadata: { periodCode: ctx.period.code, ...d },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, assumptions: { id: ctx.period.id, periodId: ctx.period.id, ...d } });
}
