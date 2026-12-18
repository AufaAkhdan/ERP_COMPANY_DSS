import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { requireApiSession } from '@/lib/auth';
import { checkDatabaseHealth, ensureDatabaseReady } from '@/lib/db';
import { getSelectedSpkContext } from '@/lib/period';
import { computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('admin:access');
  if (!auth.ok) return auth.response;

  const pool = await ensureDatabaseReady();
  const [roleCounts] = await pool.execute<RowDataPacket[]>(
    `SELECT r.\`slug\`, COUNT(u.\`id\`) AS cnt
     FROM \`roles\` r
     LEFT JOIN \`users\` u ON u.\`role_id\` = r.\`id\`
     GROUP BY r.\`slug\``,
  );

  const [failRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`login_attempts\`
     WHERE \`is_success\` = 0 AND \`attempted_at\` >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
  );

  const { period, periods, alternatives, criteria, assumptions } = await getSelectedSpkContext();
  const smart = computeSmart(alternatives, criteria, assumptions);
  const db = await checkDatabaseHealth();

  const byRole = Object.fromEntries(
    roleCounts.map((r) => [String(r.slug), Number(r.cnt)]),
  );

  return NextResponse.json({
    usersByRole: {
      admin: byRole.admin ?? 0,
      user: byRole.user ?? 0,
      total: (byRole.admin ?? 0) + (byRole.user ?? 0),
    },
    period,
    periodsCount: periods.length,
    alternativesCount: alternatives.length,
    criteriaCount: criteria.length,
    failedLogins24h: Number(failRows[0]?.cnt ?? 0),
    topWinner: smart.sorted[0]
      ? {
          code: smart.sorted[0].alternative.code,
          name: smart.sorted[0].alternative.name,
          score: smart.sorted[0].score,
        }
      : null,
    kurs: assumptions.kurs,
    db,
  });
}
