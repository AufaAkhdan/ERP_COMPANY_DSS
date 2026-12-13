import Link from 'next/link';
import type { RowDataPacket } from 'mysql2/promise';
import { ArrowRight, Database, ShieldAlert, Trophy, Users } from 'lucide-react';
import { requirePageSession } from '@/lib/auth';
import { ensureDatabaseReady, getSpkData } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import { computeSmart, formatIdInt, formatIdNumber } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });

  const pool = await ensureDatabaseReady();
  const canReadAll = hasPermission(session.user.role, 'logs:read_all');

  const [[roleCounts], [failRows], [logRows], spk] = await Promise.all([
    pool.execute<RowDataPacket[]>(
      `SELECT r.\`slug\`, COUNT(u.\`id\`) AS cnt FROM \`roles\` r LEFT JOIN \`users\` u ON u.\`role_id\` = r.\`id\` GROUP BY r.\`slug\``,
    ),
    pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM \`login_attempts\` WHERE \`is_success\` = 0 AND \`attempted_at\` >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
    ),
    canReadAll
      ? pool.execute<RowDataPacket[]>(
          `SELECT \`id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`summary\`, \`created_at\` FROM \`activity_logs\` ORDER BY \`created_at\` DESC, \`id\` DESC LIMIT 10`,
        )
      : pool.execute<RowDataPacket[]>(
          `SELECT \`id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`summary\`, \`created_at\` FROM \`activity_logs\` WHERE \`entity_type\` IN ('alternative','criterion','assumptions','export','dataset') OR \`user_id\` = ? ORDER BY \`created_at\` DESC, \`id\` DESC LIMIT 10`,
          [session.user.id],
        ),
    getSpkData(),
  ]);

  const byRole = Object.fromEntries(roleCounts.map((r) => [String(r.slug), Number(r.cnt)]));
  const totalUsers = (byRole.super_admin ?? 0) + (byRole.admin ?? 0) + (byRole.user ?? 0);
  const failedCount = Number(failRows[0]?.cnt ?? 0);
  const smart = computeSmart(spk.alternatives, spk.criteria, spk.assumptions);
  const top = smart.sorted[0];

  return (
    <div className="stack-lg">
      <div className="stack-xs">
        <h1>Ringkasan Panel Admin</h1>
        <p className="text-sm text-muted">
          Tata kelola sistem dan keamanan: pantau distribusi akun pengguna, status dataset MySQL XAMPP, percobaan login gagal 24 jam terakhir, serta log aktivitas terbaru.
        </p>
      </div>

      <section className="tally-strip" aria-label="Statistik panel admin">
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Pengguna terdaftar</span>
            <Users className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">{totalUsers} Akun</strong>
          <span className="tally-sub num">
            {byRole.super_admin ?? 0} SA, {byRole.admin ?? 0} Admin, {byRole.user ?? 0} User
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Dataset SPK aktif</span>
            <Database className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">
            {spk.alternatives.length} ERP / {spk.criteria.length} Kriteria
          </strong>
          <span className="tally-sub num">Kurs Rp {formatIdInt(spk.assumptions.kurs)}</span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Peringkat puncak</span>
            <Trophy className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val">{top?.alternative.name ?? '-'}</strong>
          <span className="tally-sub num">
            Skor {top ? formatIdNumber(top.score, 6) : '-'}
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Gagal login (24 jam)</span>
            <ShieldAlert className={`w-4 h-4 ${failedCount > 0 ? 'text-error' : 'text-accent'}`} aria-hidden="true" />
          </div>
          <strong className="tally-val num">{failedCount}</strong>
          <span className="tally-sub">Tercatat pada login_attempts</span>
        </div>
      </section>

      <section className="pane-glass overflow-hidden">
        <div
          className="p-md sm:px-6 hairline-b flex items-center justify-between gap-2"
          style={{ background: 'var(--color-surface-subtle)' }}
        >
          <div>
            <h2>10 Aktivitas Sistem Terbaru</h2>
            <p className="text-xs text-muted mt-0.5">
              Jejak audit perubahan data dan autentikasi pengguna secara kronologis.
            </p>
          </div>
          <Link href="/admin/aktivitas" className="btn btn--quiet btn--sm">
            <span>Semua log</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pelaku</th>
                <th>Aksi</th>
                <th>Ringkasan</th>
              </tr>
            </thead>
            <tbody>
              {logRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-sm text-muted">
                    Belum ada aktivitas tercatat.
                  </td>
                </tr>
              ) : (
                logRows.map((l) => (
                  <tr key={Number(l.id)}>
                    <td className="num text-xs text-muted whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="font-medium text-ink">{String(l.actor_name)}</td>
                    <td>
                      <span className="tag tag--blue num">{String(l.action)}</span>
                    </td>
                    <td className="text-ink-2">{String(l.summary)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
