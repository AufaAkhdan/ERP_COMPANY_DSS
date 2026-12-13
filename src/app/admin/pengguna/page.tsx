import type { RowDataPacket } from 'mysql2/promise';
import { AdminUsersClient } from '@/components/features/AdminUsersClient';
import { requirePageSession } from '@/lib/auth';
import { ensureDatabaseReady } from '@/lib/db';
import type { AdminUserListItem, RoleSlug } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`full_name\`, u.\`username\`, u.\`email\`, r.\`slug\` AS role_slug, r.\`name\` AS role_name,
            u.\`is_active\`, u.\`failed_login_count\`, u.\`locked_until\`, u.\`last_login_at\`, u.\`created_at\`
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     ORDER BY FIELD(r.\`slug\`, 'super_admin', 'admin', 'user'), u.\`id\` ASC`,
  );

  const users: AdminUserListItem[] = rows.map((r) => ({
    id: Number(r.id),
    fullName: String(r.full_name),
    username: String(r.username),
    email: String(r.email),
    role: String(r.role_slug) as RoleSlug,
    roleName: String(r.role_name),
    isActive: Boolean(r.is_active),
    failedLoginCount: Number(r.failed_login_count ?? 0),
    lockedUntil: r.locked_until ? new Date(r.locked_until).toISOString() : null,
    lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return <AdminUsersClient users={users} actorRole={session.user.role} />;
}
