import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import {
  attachSessionCookie,
  checkIpRateLimit,
  createSessionForUser,
  recordLoginAttempt,
} from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { DUMMY_SCRYPT_HASH, verifyPassword } from '@/lib/crypto';
import { ensureDatabaseReady, getSiteSettings } from '@/lib/db';
import { canRoleUsePortal, getRoleLabel, normalizeRoleSlug } from '@/lib/rbac';
import type { RoleSlug } from '@/lib/types';
import { assertSameOrigin, getClientIp, parsePortal, sanitizeNextPath } from '@/lib/validators';

export const dynamic = 'force-dynamic';

const GENERIC_AUTH_ERROR = 'Kredensial tidak valid atau akun tidak memiliki akses pada portal ini.';

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const identifier = String(body.identifier ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const portal = parsePortal(body.portal);
  const nextRaw = typeof body.next === 'string' ? body.next : null;

  if (!portal || !identifier || !password) {
    return NextResponse.json({ error: 'Email/username, password, dan portal wajib diisi.' }, { status: 400 });
  }

  const ipAddress = getClientIp(request);
  const userAgent = request.headers.get('user-agent') || '';

  const rate = await checkIpRateLimit(ipAddress, portal);
  if (rate.blocked) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login gagal. Coba kembali dalam ${rate.retryMinutes} menit.` },
      { status: 429 },
    );
  }

  const pool = await ensureDatabaseReady();
  const settings = await getSiteSettings();
  const maxAttempts = portal === 'admin' ? settings.adminLoginMaxAttempts : settings.userLoginMaxAttempts;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`role_id\`, r.\`slug\` AS role_slug, r.\`name\` AS role_name,
            u.\`full_name\`, u.\`username\`, u.\`email\`, u.\`avatar_url\`, u.\`password_hash\`,
            u.\`is_active\`, u.\`failed_login_count\`, u.\`locked_until\`
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     WHERE LOWER(u.\`username\`) = ? OR LOWER(u.\`email\`) = ? OR LOWER(u.\`full_name\`) = ?
     LIMIT 1`,
    [identifier, identifier, identifier],
  );

  const userRow = rows[0];

  if (userRow?.locked_until && new Date(userRow.locked_until).getTime() > Date.now()) {
    const minsLeft = Math.max(
      1,
      Math.ceil((new Date(userRow.locked_until).getTime() - Date.now()) / 60_000),
    );
    return NextResponse.json(
      { error: `Akun dikunci sementara karena percobaan gagal berulang. Coba lagi dalam ${minsLeft} menit.` },
      { status: 429 },
    );
  }

  // Constant-time password verification even if user does not exist
  const hashToCheck = userRow ? String(userRow.password_hash) : DUMMY_SCRYPT_HASH;
  const passwordOk = await verifyPassword(password, hashToCheck);
  const roleSlug: RoleSlug | null = userRow ? normalizeRoleSlug(String(userRow.role_slug)) : null;
  const portalOk = Boolean(roleSlug && canRoleUsePortal(roleSlug, portal));
  const activeOk = Boolean(userRow?.is_active);

  if (!userRow || !passwordOk || !portalOk || !activeOk) {
    await recordLoginAttempt({ identifier, portal, ipAddress, isSuccess: false });

    if (userRow) {
      const nextFails = Number(userRow.failed_login_count ?? 0) + 1;
      const shouldLock = nextFails >= maxAttempts;
      await pool.execute(
        `UPDATE \`users\`
         SET \`failed_login_count\` = ?,
             \`locked_until\` = CASE WHEN ? THEN DATE_ADD(NOW(), INTERVAL ? MINUTE) ELSE \`locked_until\` END
         WHERE \`id\` = ?`,
        [nextFails, shouldLock ? 1 : 0, settings.lockoutMinutes, Number(userRow.id)],
      );
    }

    await logActivity({
      userId: userRow ? Number(userRow.id) : null,
      actorName: userRow ? String(userRow.full_name) : 'Tamu',
      actorRole: roleSlug || 'guest',
      action: portal === 'admin' ? 'AUTH_ADMIN_FAIL' : 'AUTH_USER_FAIL',
      entityType: 'auth',
      entityId: identifier,
      summary: `Login gagal pada portal ${portal} untuk ${identifier}`,
      metadata: { portal },
      ipAddress,
    });

    return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
  }

  await recordLoginAttempt({ identifier, portal, ipAddress, isSuccess: true });
  const { rawToken, expiresAt } = await createSessionForUser({
    userId: Number(userRow.id),
    portal,
    ipAddress,
    userAgent,
  });

  await logActivity({
    userId: Number(userRow.id),
    actorName: String(userRow.full_name),
    actorRole: roleSlug!,
    action: portal === 'admin' ? 'AUTH_ADMIN_LOGIN' : 'AUTH_USER_LOGIN',
    entityType: 'auth',
    entityId: String(userRow.id),
    summary: `Masuk ke portal ${portal} sebagai ${getRoleLabel(roleSlug!)}`,
    metadata: { portal },
    ipAddress,
  });

  const defaultDest = portal === 'admin' ? '/admin' : '/';
  const safeNext = sanitizeNextPath(nextRaw, defaultDest);
  const redirectTo =
    portal === 'user' && safeNext.startsWith('/admin') ? '/' : safeNext;

  const response = NextResponse.json({
    ok: true,
    redirectTo,
    user: {
      id: Number(userRow.id),
      role: roleSlug,
      roleName: getRoleLabel(roleSlug!),
      fullName: String(userRow.full_name),
      username: String(userRow.username),
      email: String(userRow.email),
      avatarUrl: userRow.avatar_url ? String(userRow.avatar_url) : null,
    },
  });
  attachSessionCookie(response, rawToken, expiresAt);
  return response;
}
