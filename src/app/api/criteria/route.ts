import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady } from '@/lib/db';
import { getSelectedSpkContext, resolvePeriodContext } from '@/lib/period';
import { assertSameOrigin, getClientIp, validateCriterionPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { criteria, period } = await getSelectedSpkContext();
  return NextResponse.json({ criteria, period });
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

  const validated = validateCriterionPayload(body, false);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const d = validated.data;
  const pool = await ensureDatabaseReady();

  const [maxOrder] = await pool.execute<RowDataPacket[]>(
    `SELECT COALESCE(MAX(\`sort_order\`), 0) AS max_ord FROM \`criteria\` WHERE \`period_id\` = ?`,
    [ctx.period.id],
  );
  const nextOrder = Number(maxOrder[0]?.max_ord ?? 5) + 1;

  let insertId = 0;
  try {
    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO \`criteria\` (\`period_id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [ctx.period.id, d.code, d.name, d.type, d.weight, d.description, nextOrder],
    );
    insertId = res.insertId;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json(
        { error: `Kode kriteria ${d.code} sudah terdaftar pada periode ${ctx.period.code}.` },
        { status: 409 },
      );
    }
    throw err;
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'CRITERIA_CREATE',
    entityType: 'criterion',
    entityId: insertId,
    summary: `[${ctx.period.code}] Menambahkan kriteria tambahan ${d.code} (${d.name}, bobot ${d.weight})`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, id: insertId }, { status: 201 });
}
