import { NextResponse, type NextRequest } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { hashPassword } from '@/lib/crypto';
import { ensureDatabaseReady } from '@/lib/db';
import { getRoleLabel, normalizeRoleSlug } from '@/lib/rbac';
import type { RoleSlug } from '@/lib/types';
import {
  assertSameOrigin,
  getClientIp,
  validateEmail,
  validatePasswordStrength,
  validateUsername,
} from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('admin:access');
  if (!auth.ok) return auth.response;

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`full_name\`, u.\`username\`, u.\`email\`, u.\`avatar_url\`, r.\`slug\` AS role_slug, r.\`name\` AS role_name,
            u.\`is_active\`, u.\`failed_login_count\`, u.\`locked_until\`, u.\`last_login_at\`, u.\`created_at\`
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     ORDER BY FIELD(r.\`slug\`, 'admin', 'user'), u.\`id\` ASC`,
  );

  const users = rows.map((r) => {
    const role = normalizeRoleSlug(String(r.role_slug));
    return {
      id: Number(r.id),
      fullName: String(r.full_name),
      username: String(r.username),
      email: String(r.email),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      role,
      roleName: getRoleLabel(role),
      isActive: Boolean(r.is_active),
      failedLoginCount: Number(r.failed_login_count ?? 0),
      lockedUntil: r.locked_until ? new Date(r.locked_until).toISOString() : null,
      lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
    };
  });

  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('users:manage_all');
  if (!auth.ok) return auth.response;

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
  const rawRole = String(body.role ?? 'user');

  if (rawRole !== 'admin' && rawRole !== 'user') {
    return NextResponse.json({ error: 'Role tidak valid. Pilih Admin atau User.' }, { status: 400 });
  }
  const roleSlug: RoleSlug = rawRole;

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json({ error: 'Nama lengkap minimal 2 karakter.' }, { status: 400 });
  }
  if (!validateUsername(username)) {
    return NextResponse.json({ error: 'Format username tidak valid.' }, { status: 400 });
  }
  if (!validateEmail(email)) {
    return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    return NextResponse.json({ error: pwErr }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [roleRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`roles\` WHERE \`slug\` = ? LIMIT 1`,
    [roleSlug],
  );
  const roleId = Number(roleRows[0]?.id);
  if (!roleId) {
    return NextResponse.json({ error: 'Role tidak ditemukan.' }, { status: 400 });
  }

  const [dup] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`users\` WHERE LOWER(\`username\`) = ? OR LOWER(\`email\`) = ? LIMIT 1`,
    [username, email],
  );
  if (dup.length > 0) {
    return NextResponse.json({ error: 'Username atau email sudah terdaftar.' }, { status: 409 });
  }

  const pwHash = await hashPassword(password);
  const [res] = await pool.execute<ResultSetHeader>(
    `INSERT INTO \`users\` (\`role_id\`, \`full_name\`, \`username\`, \`email\`, \`password_hash\`, \`is_active\`) VALUES (?, ?, ?, ?, ?, 1)`,
    [roleId, fullName, username, email, pwHash],
  );

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'USER_CREATE',
    entityType: 'user',
    entityId: res.insertId,
    summary: `Membuat akun ${username} dengan peran ${getRoleLabel(roleSlug)}`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, id: res.insertId }, { status: 201 });
}
