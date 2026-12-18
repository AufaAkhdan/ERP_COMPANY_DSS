import { NextResponse, type NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { ensureDatabaseReady } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireApiSession('admin:access');
  if (!auth.ok) return auth.response;

  const canReadAll = hasPermission(auth.session.user.role, 'logs:read_all');
  const actionFilter = request.nextUrl.searchParams.get('action')?.trim() || '';
  const actorFilter = request.nextUrl.searchParams.get('actor')?.trim() || '';
  const limit = Math.min(200, Math.max(10, Number(request.nextUrl.searchParams.get('limit')) || 80));

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!canReadAll) {
    // Admin sees SPK domain logs + own logs only
    conditions.push(`(\`entity_type\` IN ('alternative','criterion','assumptions','export','dataset','period') OR \`user_id\` = ?)`);
    params.push(auth.session.user.id);
  }
  if (actionFilter) {
    conditions.push(`\`action\` = ?`);
    params.push(actionFilter);
  }
  if (actorFilter) {
    conditions.push(`\`actor_name\` LIKE ?`);
    params.push(`%${actorFilter}%`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const pool = await ensureDatabaseReady();

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`user_id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`entity_type\`, \`entity_id\`, \`summary\`, \`metadata_json\`, \`ip_address\`, \`created_at\`
     FROM \`activity_logs\`
     ${whereSql}
     ORDER BY \`created_at\` DESC, \`id\` DESC
     LIMIT ${limit}`,
    params,
  );

  const logs = rows.map((r) => ({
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

  return NextResponse.json({ logs, scope: canReadAll ? 'all' : 'spk_and_self' });
}
