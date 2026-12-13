import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { logActivity } from '@/lib/audit';
import { hashPassword } from '@/lib/crypto';
import { ensureDatabaseReady, getSiteSettings } from '@/lib/db';
import {
  assertSameOrigin,
  getClientIp,
  validateEmail,
  validatePasswordStrength,
  validateUsername,
} from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }

  const settings = await getSiteSettings();
  if (!settings.publicRegisterEnabled) {
    return NextResponse.json(
      { error: 'Pendaftaran akun publik sedang ditutup oleh Super Admin.' },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const fullName = String(body.fullName ?? '').trim();
  const username = String(body.username ?? '').trim().toLowerCase();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json({ error: 'Nama lengkap minimal 2 karakter.' }, { status: 400 });
  }
  if (!validateUsername(username)) {
    return NextResponse.json(
      { error: 'Username harus 3 hingga 40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).' },
      { status: 400 },
    );
  }
  if (!validateEmail(email)) {
    return NextResponse.json({ error: 'Format alamat email tidak valid.' }, { status: 400 });
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    return NextResponse.json({ error: pwErr }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [roleRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`roles\` WHERE \`slug\` = 'user' LIMIT 1`,
  );
  const userRoleId = Number(roleRows[0]?.id);
  if (!userRoleId) {
    return NextResponse.json({ error: 'Konfigurasi role user belum tersedia.' }, { status: 500 });
  }

  const [existing] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`users\` WHERE LOWER(\`username\`) = ? OR LOWER(\`email\`) = ? LIMIT 1`,
    [username, email],
  );
  if (existing.length > 0) {
    return NextResponse.json({ error: 'Username atau email sudah terdaftar.' }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO \`users\` (\`role_id\`, \`full_name\`, \`username\`, \`email\`, \`password_hash\`, \`is_active\`) VALUES (?, ?, ?, ?, ?, 1)`,
    [userRoleId, fullName, username, email, passwordHash],
  );

  await logActivity({
    userId: result.insertId,
    actorName: fullName,
    actorRole: 'user',
    action: 'AUTH_REGISTER',
    entityType: 'user',
    entityId: result.insertId,
    summary: `Pendaftaran akun publik baru (${username}) dengan peran User`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, id: result.insertId }, { status: 201 });
}
