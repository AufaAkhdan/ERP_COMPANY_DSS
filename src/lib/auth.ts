import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { generateRandomToken, sha256Hex } from './crypto';
import { ensureDatabaseReady, getSiteSettings } from './db';
import { getRoleLabel, hasPermission, normalizeRoleSlug } from './rbac';
import type { AuthUser, Permission, PortalType, RoleSlug, SessionInfo, UserSessionRow } from './types';

export const SESSION_COOKIE_NAME = 'spk_session';
const SESSION_TTL_DAYS = 7;

export async function cleanupExpiredAuthRows(): Promise<void> {
  const pool = await ensureDatabaseReady();
  await pool.execute(`DELETE FROM \`sessions\` WHERE \`expires_at\` <= NOW()`);
  await pool.execute(`DELETE FROM \`password_reset_tokens\` WHERE \`expires_at\` <= NOW() OR \`used_at\` IS NOT NULL AND \`created_at\` < DATE_SUB(NOW(), INTERVAL 7 DAY)`);
}

export async function createSessionForUser(params: {
  userId: number;
  portal: PortalType;
  ipAddress: string;
  userAgent: string;
}): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
  const pool = await ensureDatabaseReady();
  await cleanupExpiredAuthRows();

  const rawToken = generateRandomToken();
  const sessionId = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await pool.execute(
    `INSERT INTO \`sessions\` (\`id\`, \`user_id\`, \`portal\`, \`ip_address\`, \`user_agent\`, \`expires_at\`) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      sessionId,
      params.userId,
      params.portal,
      params.ipAddress.slice(0, 64),
      params.userAgent.slice(0, 255),
      expiresAt,
    ],
  );

  await pool.execute(
    `UPDATE \`users\` SET \`failed_login_count\` = 0, \`locked_until\` = NULL, \`last_login_at\` = NOW() WHERE \`id\` = ?`,
    [params.userId],
  );

  return { rawToken, sessionId, expiresAt };
}

export function attachSessionCookie(response: NextResponse, rawToken: string, expiresAt: Date): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.FORCE_SECURE_COOKIE === 'true',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getCurrentSession(): Promise<SessionInfo | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 32) return null;

  const sessionId = sha256Hex(rawToken);
  const pool = await ensureDatabaseReady();

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       s.\`id\` AS session_id,
       s.\`portal\` AS session_portal,
       u.\`id\` AS user_id,
       u.\`role_id\`,
       r.\`slug\` AS role_slug,
       r.\`name\` AS role_name,
       u.\`full_name\`,
       u.\`username\`,
       u.\`email\`,
       u.\`avatar_url\`,
       u.\`is_active\`,
       u.\`last_login_at\`
     FROM \`sessions\` s
     INNER JOIN \`users\` u ON u.\`id\` = s.\`user_id\`
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     WHERE s.\`id\` = ? AND s.\`expires_at\` > NOW()
     LIMIT 1`,
    [sessionId],
  );

  const row = rows[0];
  if (!row || !row.is_active) return null;

  const normalizedRole = normalizeRoleSlug(String(row.role_slug));
  const user: AuthUser = {
    id: Number(row.user_id),
    roleId: Number(row.role_id),
    role: normalizedRole,
    roleName: getRoleLabel(normalizedRole),
    fullName: String(row.full_name),
    username: String(row.username),
    email: String(row.email),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
  };

  return {
    sessionId: String(row.session_id),
    portal: row.session_portal === 'admin' ? 'admin' : 'user',
    user,
  };
}

export async function requirePageSession(opts?: {
  permission?: Permission;
  loginPath?: '/login' | '/admin/login';
}): Promise<SessionInfo> {
  const session = await getCurrentSession();
  if (!session) {
    redirect(opts?.loginPath || '/login');
  }
  if (opts?.permission && !hasPermission(session.user.role, opts.permission)) {
    redirect('/akses-ditolak');
  }
  return session;
}

export async function requireApiSession(permission?: Permission): Promise<
  | { ok: true; session: SessionInfo }
  | { ok: false; response: NextResponse }
> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Sesi login tidak ditemukan atau sudah kedaluwarsa.' }, { status: 401 }),
    };
  }
  if (permission && !hasPermission(session.user.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Anda tidak memiliki izin untuk aksi ini.' }, { status: 403 }),
    };
  }
  return { ok: true, session };
}

export async function checkIpRateLimit(
  ipAddress: string,
  portal: PortalType,
): Promise<{ blocked: boolean; retryMinutes: number; maxAttempts: number }> {
  const pool = await ensureDatabaseReady();
  const settings = await getSiteSettings();
  const maxAttempts =
    portal === 'admin' ? settings.adminLoginMaxAttempts : settings.userLoginMaxAttempts;
  const windowMinutes = settings.lockoutMinutes;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS fail_count
     FROM \`login_attempts\`
     WHERE \`ip_address\` = ? AND \`portal\` = ? AND \`is_success\` = 0
       AND \`attempted_at\` >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [ipAddress, portal, windowMinutes],
  );
  const count = Number(rows[0]?.fail_count ?? 0);
  return {
    blocked: count >= maxAttempts * 2,
    retryMinutes: windowMinutes,
    maxAttempts,
  };
}

export async function recordLoginAttempt(params: {
  identifier: string;
  portal: PortalType;
  ipAddress: string;
  isSuccess: boolean;
}): Promise<void> {
  const pool = await ensureDatabaseReady();
  await pool.execute(
    `INSERT INTO \`login_attempts\` (\`identifier\`, \`portal\`, \`ip_address\`, \`is_success\`) VALUES (?, ?, ?, ?)`,
    [
      params.identifier.slice(0, 160),
      params.portal,
      params.ipAddress.slice(0, 64),
      params.isSuccess ? 1 : 0,
    ],
  );
}

export async function listUserSessions(userId: number, currentSessionId: string): Promise<UserSessionRow[]> {
  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`portal\`, \`ip_address\`, \`user_agent\`, \`expires_at\`, \`created_at\`
     FROM \`sessions\`
     WHERE \`user_id\` = ? AND \`expires_at\` > NOW()
     ORDER BY \`created_at\` DESC`,
    [userId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    portal: r.portal === 'admin' ? 'admin' : 'user',
    ipAddress: String(r.ip_address),
    userAgent: String(r.user_agent),
    expiresAt: new Date(r.expires_at).toISOString(),
    createdAt: new Date(r.created_at).toISOString(),
    isCurrent: String(r.id) === currentSessionId,
  }));
}

export async function deleteSessionById(sessionId: string): Promise<void> {
  const pool = await ensureDatabaseReady();
  await pool.execute(`DELETE FROM \`sessions\` WHERE \`id\` = ?`, [sessionId]);
}
