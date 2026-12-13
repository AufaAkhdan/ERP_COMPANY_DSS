import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady } from '@/lib/db';
import { assertSameOrigin, getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!/^[a-f0-9]{64}$/.test(id)) {
    return NextResponse.json({ error: 'ID sesi tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [res] = await pool.execute<ResultSetHeader>(
    `DELETE FROM \`sessions\` WHERE \`id\` = ? AND \`user_id\` = ?`,
    [id, auth.session.user.id],
  );

  if (res.affectedRows === 0) {
    return NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404 });
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'SESSION_REVOKE',
    entityType: 'session',
    entityId: id.slice(0, 12),
    summary: 'Memutus sesi perangkat aktif dari halaman profil akun',
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
