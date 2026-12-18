import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady, getPeriodById } from '@/lib/db';
import { assertSameOrigin, getClientIp, validateCriterionPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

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
  const critId = Number(id);
  if (!Number.isInteger(critId) || critId <= 0) {
    return NextResponse.json({ error: 'ID kriteria tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`period_id\`, \`code\`, \`is_core\` FROM \`criteria\` WHERE \`id\` = ? LIMIT 1`,
    [critId],
  );
  const existing = rows[0];
  if (!existing) {
    return NextResponse.json({ error: 'Kriteria tidak ditemukan.' }, { status: 404 });
  }
  const ownerPeriod = await getPeriodById(Number(existing.period_id));
  if (ownerPeriod?.status === 'closed') {
    return NextResponse.json(
      { error: `Periode ${ownerPeriod.code} berstatus Selesai (Arsip) dan terkunci dari perubahan.` },
      { status: 409 },
    );
  }
  const isCore = Boolean(existing.is_core);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const validated = validateCriterionPayload(body, isCore);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const d = validated.data;
  const finalCode = isCore ? String(existing.code) : d.code;

  try {
    await pool.execute(
      `UPDATE \`criteria\` SET \`code\` = ?, \`name\` = ?, \`type\` = ?, \`weight\` = ?, \`description\` = ? WHERE \`id\` = ?`,
      [finalCode, d.name, d.type, d.weight, d.description, critId],
    );
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: `Kode kriteria ${finalCode} sudah terdaftar pada periode ini.` }, { status: 409 });
    }
    throw err;
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'CRITERIA_UPDATE',
    entityType: 'criterion',
    entityId: critId,
    summary: `[${ownerPeriod?.code ?? ''}] Memperbarui kriteria ${finalCode} (${d.type}, bobot ${d.weight})`,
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
  const auth = await requireApiSession('criteria:delete');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const critId = Number(id);
  if (!Number.isInteger(critId) || critId <= 0) {
    return NextResponse.json({ error: 'ID kriteria tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`period_id\`, \`code\`, \`name\`, \`is_core\` FROM \`criteria\` WHERE \`id\` = ? LIMIT 1`,
    [critId],
  );
  const existing = rows[0];
  if (!existing) {
    return NextResponse.json({ error: 'Kriteria tidak ditemukan.' }, { status: 404 });
  }
  const ownerPeriod = await getPeriodById(Number(existing.period_id));
  if (ownerPeriod?.status === 'closed') {
    return NextResponse.json(
      { error: `Periode ${ownerPeriod.code} berstatus Selesai (Arsip) dan terkunci dari perubahan.` },
      { status: 409 },
    );
  }
  if (existing.is_core) {
    return NextResponse.json(
      { error: `Kriteria inti ${String(existing.code)} tidak dapat dihapus agar rumus biaya SMART tetap valid.` },
      { status: 400 },
    );
  }

  await pool.execute(`DELETE FROM \`criteria\` WHERE \`id\` = ?`, [critId]);

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'CRITERIA_DELETE',
    entityType: 'criterion',
    entityId: critId,
    summary: `[${ownerPeriod?.code ?? ''}] Menghapus kriteria tambahan ${String(existing.code)} (${String(existing.name)})`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
