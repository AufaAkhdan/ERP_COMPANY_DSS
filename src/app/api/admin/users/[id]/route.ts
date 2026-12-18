import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { hashPassword } from '@/lib/crypto';
import { ensureDatabaseReady } from '@/lib/db';
import { canManageUserTarget, getRoleLabel, normalizeRoleSlug } from '@/lib/rbac';
import type { RoleSlug } from '@/lib/types';
import { assertSameOrigin, getClientIp, validatePasswordStrength } from '@/lib/validators';

export const dynamic = 'force-dynamic';

async function countActiveAdmins(pool: Awaited<ReturnType<typeof ensureDatabaseReady>>): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     WHERE r.\`slug\` = 'admin' AND u.\`is_active\` = 1`,
  );
  return Number(rows[0]?.cnt ?? 0);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('users:manage_all');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`username\`, u.\`full_name\`, u.\`is_active\`, r.\`slug\` AS role_slug
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     WHERE u.\`id\` = ?
     LIMIT 1`,
    [targetId],
  );
  const target = rows[0];
  if (!target) {
    return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
  }
  const targetRole = normalizeRoleSlug(String(target.role_slug));
  const actorRole = auth.session.user.role;
  const ipAddress = getClientIp(request);

  // Action 1: Change role (Admin)
  if (typeof body.role === 'string') {
    if (!canManageUserTarget(actorRole, targetRole, 'change_role')) {
      return NextResponse.json({ error: 'Hanya Admin yang dapat mengubah peran akun.' }, { status: 403 });
    }
    if (body.role !== 'admin' && body.role !== 'user') {
      return NextResponse.json({ error: 'Peran tujuan tidak valid. Pilih Admin atau User.' }, { status: 400 });
    }
    const nextRole: RoleSlug = body.role;
    if (targetRole === 'admin' && nextRole !== 'admin') {
      const activeAdmins = await countActiveAdmins(pool);
      if (activeAdmins <= 1 && target.is_active) {
        return NextResponse.json(
          { error: 'Tidak dapat menurunkan peran karena hanya tersisa 1 Admin aktif.' },
          { status: 400 },
        );
      }
    }
    const [rRows] = await pool.execute<RowDataPacket[]>(
      `SELECT \`id\` FROM \`roles\` WHERE \`slug\` = ? LIMIT 1`,
      [nextRole],
    );
    const nextRoleId = Number(rRows[0]?.id);
    if (!nextRoleId) {
      return NextResponse.json({ error: 'Role tidak ditemukan.' }, { status: 400 });
    }
    await pool.execute(`UPDATE \`users\` SET \`role_id\` = ? WHERE \`id\` = ?`, [nextRoleId, targetId]);
    await pool.execute(`DELETE FROM \`sessions\` WHERE \`user_id\` = ?`, [targetId]);

    await logActivity({
      userId: auth.session.user.id,
      actorName: auth.session.user.fullName,
      actorRole,
      action: 'USER_ROLE_CHANGE',
      entityType: 'user',
      entityId: targetId,
      summary: `Mengubah peran ${String(target.username)} dari ${getRoleLabel(targetRole)} menjadi ${getRoleLabel(nextRole)}`,
      ipAddress,
    });
    return NextResponse.json({ ok: true });
  }

  // Action 2: Force reset password (Admin)
  if (typeof body.newPassword === 'string') {
    if (!canManageUserTarget(actorRole, targetRole, 'reset_password')) {
      return NextResponse.json({ error: 'Hanya Admin yang dapat mereset password pengguna lain.' }, { status: 403 });
    }
    const pwErr = validatePasswordStrength(body.newPassword);
    if (pwErr) return NextResponse.json({ error: pwErr }, { status: 400 });

    const newHash = await hashPassword(body.newPassword);
    await pool.execute(
      `UPDATE \`users\` SET \`password_hash\` = ?, \`failed_login_count\` = 0, \`locked_until\` = NULL WHERE \`id\` = ?`,
      [newHash, targetId],
    );
    await pool.execute(`DELETE FROM \`sessions\` WHERE \`user_id\` = ?`, [targetId]);

    await logActivity({
      userId: auth.session.user.id,
      actorName: auth.session.user.fullName,
      actorRole,
      action: 'USER_PASSWORD_RESET_BY_ADMIN',
      entityType: 'user',
      entityId: targetId,
      summary: `Mereset password akun ${String(target.username)} dan memutus seluruh sesi aktifnya`,
      ipAddress,
    });
    return NextResponse.json({ ok: true });
  }

  // Action 3: Toggle active / unlock
  if (typeof body.isActive === 'boolean') {
    if (!canManageUserTarget(actorRole, targetRole, 'toggle_active')) {
      return NextResponse.json({ error: 'Hanya Admin yang dapat mengubah status akun.' }, { status: 403 });
    }
    if (!body.isActive && targetRole === 'admin') {
      const activeAdmins = await countActiveAdmins(pool);
      if (activeAdmins <= 1 && target.is_active) {
        return NextResponse.json(
          { error: 'Tidak dapat menonaktifkan akun karena hanya tersisa 1 Admin aktif.' },
          { status: 400 },
        );
      }
    }
    await pool.execute(
      `UPDATE \`users\` SET \`is_active\` = ?, \`failed_login_count\` = 0, \`locked_until\` = NULL WHERE \`id\` = ?`,
      [body.isActive ? 1 : 0, targetId],
    );
    if (!body.isActive) {
      await pool.execute(`DELETE FROM \`sessions\` WHERE \`user_id\` = ?`, [targetId]);
    }

    await logActivity({
      userId: auth.session.user.id,
      actorName: auth.session.user.fullName,
      actorRole,
      action: body.isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
      entityType: 'user',
      entityId: targetId,
      summary: `${body.isActive ? 'Mengaktifkan' : 'Menonaktifkan'} akun ${String(target.username)}`,
      ipAddress,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Tidak ada perubahan valid yang dikirim.' }, { status: 400 });
}
