import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { listUserSessions, requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { ensureDatabaseReady } from '@/lib/db';
import {
  assertSameOrigin,
  getClientIp,
  validateEmail,
  validatePasswordStrength,
  validateUsername,
} from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const sessions = await listUserSessions(auth.session.user.id, auth.session.sessionId);
  return NextResponse.json({
    user: auth.session.user,
    portal: auth.session.portal,
    sessions,
  });
}

export async function PATCH(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const fullName = String(body.fullName ?? auth.session.user.fullName).trim();
  const username = String(body.username ?? auth.session.user.username).trim().toLowerCase();
  const email = String(body.email ?? auth.session.user.email).trim().toLowerCase();
  const currentPassword = String(body.currentPassword ?? '');
  const newPassword = String(body.newPassword ?? '');

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json({ error: 'Nama lengkap harus 2 hingga 120 karakter.' }, { status: 400 });
  }
  if (!validateUsername(username)) {
    return NextResponse.json({ error: 'Format username tidak valid.' }, { status: 400 });
  }
  if (!validateEmail(email)) {
    return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [dup] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`users\` WHERE (LOWER(\`username\`) = ? OR LOWER(\`email\`) = ?) AND \`id\` <> ? LIMIT 1`,
    [username, email, auth.session.user.id],
  );
  if (dup.length > 0) {
    return NextResponse.json({ error: 'Username atau email sudah dipakai akun lain.' }, { status: 409 });
  }

  let newHash: string | null = null;
  if (newPassword) {
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) return NextResponse.json({ error: pwErr }, { status: 400 });
    const [uRow] = await pool.execute<RowDataPacket[]>(
      `SELECT \`password_hash\` FROM \`users\` WHERE \`id\` = ? LIMIT 1`,
      [auth.session.user.id],
    );
    const validOld = await verifyPassword(currentPassword, String(uRow[0]?.password_hash ?? ''));
    if (!validOld) {
      return NextResponse.json({ error: 'Password saat ini tidak cocok.' }, { status: 400 });
    }
    newHash = await hashPassword(newPassword);
  }

  if (newHash) {
    await pool.execute(
      `UPDATE \`users\` SET \`full_name\` = ?, \`username\` = ?, \`email\` = ?, \`password_hash\` = ? WHERE \`id\` = ?`,
      [fullName, username, email, newHash, auth.session.user.id],
    );
  } else {
    await pool.execute(
      `UPDATE \`users\` SET \`full_name\` = ?, \`username\` = ?, \`email\` = ? WHERE \`id\` = ?`,
      [fullName, username, email, auth.session.user.id],
    );
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: fullName,
    actorRole: auth.session.user.role,
    action: newHash ? 'ACCOUNT_PASSWORD_CHANGE' : 'ACCOUNT_PROFILE_UPDATE',
    entityType: 'user',
    entityId: auth.session.user.id,
    summary: newHash ? 'Memperbarui profil dan password akun sendiri' : 'Memperbarui profil akun sendiri',
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
