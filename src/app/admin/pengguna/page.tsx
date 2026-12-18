import type { RowDataPacket } from 'mysql2/promise';
import { AdminUsersClient } from '@/components/features/AdminUsersClient';
import { requirePageSession } from '@/lib/auth';
import { ensureDatabaseReady } from '@/lib/db';
import { getRoleLabel, normalizeRoleSlug } from '@/lib/rbac';
import type { AdminUserListItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const session = await requirePageSession({
    permission: 'users:manage_all',
    loginPath: '/admin/login',
  });

  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.\`id\`, u.\`full_name\`, u.\`username\`, u.\`email\`, u.\`avatar_url\`, r.\`slug\` AS role_slug, r.\`name\` AS role_name,
            u.\`is_active\`, u.\`failed_login_count\`, u.\`locked_until\`, u.\`last_login_at\`, u.\`created_at\`
     FROM \`users\` u
     INNER JOIN \`roles\` r ON r.\`id\` = u.\`role_id\`
     ORDER BY FIELD(r.\`slug\`, 'admin', 'user'), u.\`id\` ASC`,
  );

  const users: AdminUserListItem[] = rows.map((r) => {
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

  return <AdminUsersClient users={users} actorRole={session.user.role} />;
}
