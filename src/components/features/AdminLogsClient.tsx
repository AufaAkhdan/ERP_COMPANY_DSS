'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ActivityLogItem } from '@/lib/types';

interface AdminLogsClientProps {
  logs: ActivityLogItem[];
  scope: 'all' | 'spk_and_self';
}

export function AdminLogsClient({ logs, scope }: AdminLogsClientProps) {
  const [actorQuery, setActorQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const actions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs],
  );

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (
        actorQuery.trim() &&
        !l.actorName.toLowerCase().includes(actorQuery.toLowerCase()) &&
        !l.summary.toLowerCase().includes(actorQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [logs, actorQuery, actionFilter]);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Riwayat Aktivitas</h1>
          <p className="text-sm text-muted">
            Jejak audit append-only bersifat permanen (tidak dapat diubah atau dihapus lewat antarmuka web).{' '}
            {scope === 'all'
              ? 'Menampilkan seluruh aktivitas sistem.'
              : 'Menampilkan aktivitas domain SPK dan aktivitas akun Anda.'}
          </p>
        </div>
        <span className="tag tag--blue num">{filtered.length} entri</span>
      </div>

      <div className="pane-slate p-md grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="log-search" className="field-label">
            Cari pelaku atau ringkasan
          </label>
          <div className="relative">
            <span
              className="text-muted"
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </span>
            <input
              id="log-search"
              type="search"
              value={actorQuery}
              onChange={(e) => setActorQuery(e.target.value)}
              placeholder="Contoh: Aufa, ERPNext, kurs..."
              className="inp"
              style={{ paddingLeft: 38 }}
            />
          </div>
        </div>
        <div>
          <label htmlFor="log-action" className="field-label">
            Filter jenis aksi
          </label>
          <select
            id="log-action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="inp"
          >
            <option value="all">Semua jenis aksi</option>
            {actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filtered.map((l) => (
          <article key={l.id} className="pane-slate p-md stack-xs text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="tag tag--blue num">{l.action}</span>
              <span className="num text-muted">
                {new Date(l.createdAt).toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <p className="text-sm font-medium text-ink">{l.summary}</p>
            <p className="text-muted num">
              {l.actorName} ({l.actorRole}, {l.ipAddress})
            </p>
          </article>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block pane-glass overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Pelaku</th>
              <th>Aksi</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-sm text-muted">
                  Tidak ada catatan aktivitas sesuai filter.
                </td>
              </tr>
            ) : (
              filtered.map((l) => (
                <tr key={l.id}>
                  <td className="num text-xs text-muted whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td>
                    <div className="font-medium text-ink">{l.actorName}</div>
                    <div className="text-xs text-muted num">
                      {l.actorRole}, {l.ipAddress}
                    </div>
                  </td>
                  <td>
                    <span className="tag tag--blue num">{l.action}</span>
                  </td>
                  <td className="text-ink-2">{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
