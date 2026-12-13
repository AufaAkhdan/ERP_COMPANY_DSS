import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { logActivity } from '@/lib/audit';
import { hashPassword, sha256Hex } from '@/lib/crypto';
import { ensureDatabaseReady } from '@/lib/db';
import { assertSameOrigin, getClientIp, validatePasswordStrength } from '@/lib/validators';

export const dynamic = 'force-dynamic';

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

  const rawToken = String(body.token ?? '').trim();
  const newPassword = String(body.newPassword ?? '');

  if (rawToken.length < 32) {
    return NextResponse.json({ error: 'Token reset password tidak valid.' }, { status: 400 });
  }
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) {
    return NextResponse.json({ error: pwErr }, { status: 400 });
  }

  const tokenHash = sha256Hex(rawToken);
  const pool = await ensureDatabaseReady();
  const conn = await pool.getConnection();

  let userId = 0;
  let fullName = '';
  let roleSlug = 'user';

  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT t.\`id\` AS token_id, t.\`user_id\`, u.\`full_name\`, r.\`slug\` AS role_slug
       FROM \`password_reset_tokens\` t
       INNER JOIN \`users\` u ON u.\`id\` = t.\`user_id\`
       INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
       WHERE t.\`token_hash\` = ? AND t.\`used_at\` IS NULL AND t.\`expires_at\` > NOW()
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );

    const row = rows[0];
    if (!row) {
      await conn.rollback();
      return NextResponse.json(
        { error: 'Token reset sudah kedaluwarsa, pernah digunakan, atau tidak valid.' },
        { status: 400 },
      );
    }

    userId = Number(row.user_id);
    fullName = String(row.full_name);
    roleSlug = String(row.role_slug);

    const passwordHash = await hashPassword(newPassword);
    await conn.execute(
      `UPDATE \`users\` SET \`password_hash\` = ?, \`failed_login_count\` = 0, \`locked_until\` = NULL WHERE \`id\` = ?`,
      [passwordHash, userId],
    );
    await conn.execute(
      `UPDATE \`password_reset_tokens\` SET \`used_at\` = NOW() WHERE \`id\` = ?`,
      [Number(row.token_id)],
    );
    await conn.execute(`DELETE FROM \`sessions\` WHERE \`user_id\` = ?`, [userId]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await logActivity({
    userId,
    actorName: fullName,
    actorRole: roleSlug,
    action: 'AUTH_RESET_COMPLETE',
    entityType: 'user',
    entityId: userId,
    summary: 'Password berhasil diperbarui dan seluruh sesi aktif sebelumnya dihentikan',
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    redirectTo: roleSlug === 'user' ? '/login' : '/admin/login',
  });
}
