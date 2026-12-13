import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { logActivity } from '@/lib/audit';
import { generateRandomToken, sha256Hex } from '@/lib/crypto';
import { ensureDatabaseReady } from '@/lib/db';
import { assertSameOrigin, getClientIp, validateEmail } from '@/lib/validators';

export const dynamic = 'force-dynamic';

const NEUTRAL_MSG =
  'Jika alamat email terdaftar dan aktif, tautan atur ulang password berlaku 15 menit telah diproses.';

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

  const email = String(body.email ?? '').trim().toLowerCase();
  if (!validateEmail(email)) {
    return NextResponse.json({ error: 'Masukkan alamat email yang valid.' }, { status: 400 });
  }

  const ipAddress = getClientIp(request);
  const pool = await ensureDatabaseReady();

  // Rate limit: max 3 requests / 15 minutes per IP or email
  const [recent] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`activity_logs\`
     WHERE \`action\` = 'AUTH_RESET_REQUEST'
       AND (\`ip_address\` = ? OR \`entity_id\` = ?)
       AND \`created_at\` >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
    [ipAddress, email],
  );
  if (Number(recent[0]?.cnt ?? 0) >= 3) {
    return NextResponse.json(
      { error: 'Permintaan reset password terlalu sering. Coba kembali 15 menit lagi.' },
      { status: 429 },
    );
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`full_name\`, r.\`slug\` AS role_slug, u.\`is_active\`
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     WHERE LOWER(u.\`email\`) = ?
     LIMIT 1`,
    [email],
  );

  const user = rows[0];
  let devResetUrl: string | undefined;

  if (user && user.is_active) {
    const rawToken = generateRandomToken();
    const tokenHash = sha256Hex(rawToken);
    await pool.execute(
      `INSERT INTO \`password_reset_tokens\` (\`user_id\`, \`token_hash\`, \`expires_at\`) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [Number(user.id), tokenHash],
    );

    const origin = request.headers.get('origin') || 'http://127.0.0.1:3000';
    const resetUrl = `${origin}/reset-password?token=${rawToken}`;
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[ERP·SMART DEV RESET LINK] ${email} -> ${resetUrl}`);
      devResetUrl = resetUrl;
    }
  }

  await logActivity({
    userId: user ? Number(user.id) : null,
    actorName: user ? String(user.full_name) : 'Tamu',
    actorRole: user ? String(user.role_slug) : 'guest',
    action: 'AUTH_RESET_REQUEST',
    entityType: 'auth',
    entityId: email,
    summary: `Permintaan reset password untuk ${email}`,
    ipAddress,
  });

  return NextResponse.json({
    ok: true,
    message: NEUTRAL_MSG,
    ...(devResetUrl ? { devResetUrl } : {}),
  });
}
