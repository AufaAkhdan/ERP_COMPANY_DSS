'use client';

import { AlertTriangle, Database, ExternalLink, RefreshCw } from 'lucide-react';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isDbError = /ECONNREFUSED|ETIMEDOUT|Access denied|ER_BAD_DB_ERROR|mysql/i.test(
    error.message || '',
  );

  return (
    <main id="main-content" className="app-main flex items-center justify-center">
      <section
        className="pane-glass p-lg sm:p-8 stack-md w-full"
        role="alert"
        style={{ maxWidth: 620 }}
      >
        <div className="flex items-start gap-3">
          <span className="text-error mt-1 shrink-0">
            {isDbError ? (
              <Database className="w-5 h-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            )}
          </span>
          <div>
            <span className="tag tag--danger">
              {isDbError ? 'Basis Data Terputus' : 'Gangguan Server'}
            </span>
            <h1 className="mt-1" style={{ fontSize: 'var(--text-xl)' }}>
              {isDbError ? 'Koneksi MySQL XAMPP Belum Aktif' : 'Terjadi Gangguan pada Server'}
            </h1>
          </div>
        </div>

        <p className="text-sm text-ink-2 leading-relaxed">
          {isDbError
            ? 'Aplikasi tidak dapat menjangkau server MySQL lokal (127.0.0.1:3306). Buka XAMPP Control Panel, klik tombol Start pada modul Apache dan MySQL hingga indikator berwarna hijau, kemudian muat ulang halaman ini.'
            : 'Permintaan tidak dapat diselesaikan karena gangguan tak terduga. Silakan coba muat ulang halaman.'}
        </p>

        {error.message ? (
          <div className="pane-subtle p-sm text-xs text-muted num font-mono break-all">
            {error.message}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={reset} className="btn btn--primary">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Coba hubungkan ulang
          </button>
          {isDbError ? (
            <a
              href="http://localhost/phpmyadmin"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--quiet"
            >
              phpMyAdmin <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : null}
          <a href="/login" className="btn btn--quiet">
            Halaman login
          </a>
        </div>
      </section>
    </main>
  );
}
