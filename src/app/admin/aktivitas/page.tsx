import type { RowDataPacket } from 'mysql2/promise';
import { AdminLogsClient } from '@/components/features/AdminLogsClient';
import { requirePageSession } from '@/lib/auth';
import { ensureDatabaseReady } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import type { ActivityLogItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminLogsPage() {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });

  const canReadAll = hasPermission(session.user.role, 'logs:read_all');
  const pool = await ensureDatabaseReady();

  const [rows] = canReadAll
    ? await pool.execute<RowDataPacket[]>(
        `SELECT \`id\`, \`user_id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`entity_type\`, \`entity_id\`, \`summary\`, \`metadata_json\`, \`ip_address\`, \`created_at\`
         FROM \`activity_logs\`
         ORDER BY \`created_at\` DESC, \`id\` DESC
         LIMIT 120`,
      )
    : await pool.execute<RowDataPacket[]>(
        `SELECT \`id\`, \`user_id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`entity_type\`, \`entity_id\`, \`summary\`, \`metadata_json\`, \`ip_address\`, \`created_at\`
         FROM \`activity_logs\`
         WHERE \`entity_type\` IN ('alternative','criterion','assumptions','export','dataset') OR \`user_id\` = ?
         ORDER BY \`created_at\` DESC, \`id\` DESC
         LIMIT 120`,
        [session.user.id],
      );

  const logs: ActivityLogItem[] = rows.map((r) => ({
    id: Number(r.id),
    userId: r.user_id ? Number(r.user_id) : null,
    actorName: String(r.actor_name),
    actorRole: String(r.actor_role),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    summary: String(r.summary),
    metadata: typeof r.metadata_json === 'string' ? JSON.parse(r.metadata_json) : r.metadata_json,
    ipAddress: String(r.ip_address),
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return <AdminLogsClient logs={logs} scope={canReadAll ? 'all' : 'spk_and_self'} />;
}
