import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { ensureDatabaseReady, getSiteSettings } from '@/lib/db';
import { assertSameOrigin, getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('admin:access');
  if (!auth.ok) return auth.response;

  const settings = await getSiteSettings();
  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('settings:write');
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const appTitle = String(body.appTitle ?? '').trim().slice(0, 140);
  const caseStudy = String(body.caseStudy ?? '').trim().slice(0, 260);
  const academicFooter = String(body.academicFooter ?? '').trim().slice(0, 200);
  const publicRegisterEnabled = Boolean(body.publicRegisterEnabled);
  const userLoginMaxAttempts = Math.min(20, Math.max(2, Math.round(Number(body.userLoginMaxAttempts) || 5)));
  const adminLoginMaxAttempts = Math.min(10, Math.max(2, Math.round(Number(body.adminLoginMaxAttempts) || 3)));
  const lockoutMinutes = Math.min(120, Math.max(1, Math.round(Number(body.lockoutMinutes) || 15)));

  if (appTitle.length < 3) {
    return NextResponse.json({ error: 'Nama aplikasi minimal 3 karakter.' }, { status: 400 });
  }

  const entries: Array<[string, string]> = [
    ['app_title', appTitle],
    ['case_study', caseStudy],
    ['academic_footer', academicFooter],
    ['public_register_enabled', publicRegisterEnabled ? 'true' : 'false'],
    ['user_login_max_attempts', String(userLoginMaxAttempts)],
    ['admin_login_max_attempts', String(adminLoginMaxAttempts)],
    ['lockout_minutes', String(lockoutMinutes)],
  ];

  const pool = await ensureDatabaseReady();
  for (const [k, v] of entries) {
    await pool.execute(
      `INSERT INTO \`site_settings\` (\`setting_key\`, \`setting_value\`, \`updated_by\`) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`setting_value\` = VALUES(\`setting_value\`), \`updated_by\` = VALUES(\`updated_by\`)`,
      [k, v, auth.session.user.id],
    );
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'SETTINGS_UPDATE',
    entityType: 'site_settings',
    entityId: 'global',
    summary: `Memperbarui pengaturan website (daftar publik: ${publicRegisterEnabled ? 'dibuka' : 'ditutup'})`,
    ipAddress: getClientIp(request),
  });

  const settings = await getSiteSettings();
  return NextResponse.json({ ok: true, settings });
}
