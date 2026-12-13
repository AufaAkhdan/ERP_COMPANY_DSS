import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady, getSpkData } from '@/lib/db';
import { assertSameOrigin, getClientIp, validateCriterionPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { criteria } = await getSpkData();
  return NextResponse.json({ criteria });
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('spk:write');
  if (!auth.ok) return auth.response;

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
    `SELECT COALESCE(MAX(\`sort_order\`), 0) AS max_ord FROM \`criteria\``,
  );
  const nextOrder = Number(maxOrder[0]?.max_ord ?? 5) + 1;

  let insertId = 0;
  try {
    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO \`criteria\` (\`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`) VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [d.code, d.name, d.type, d.weight, d.description, nextOrder],
    );
    insertId = res.insertId;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: `Kode kriteria ${d.code} sudah terdaftar.` }, { status: 409 });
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
    summary: `Menambahkan kriteria tambahan ${d.code} (${d.name}, bobot ${d.weight})`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, id: insertId }, { status: 201 });
}
