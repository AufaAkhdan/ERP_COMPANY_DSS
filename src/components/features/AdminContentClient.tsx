'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  FileSpreadsheet,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { formatIdInt } from '@/lib/smart-engine';

interface AdminContentClientProps {
  periodCode: string;
  periodName: string;
  isReadOnly: boolean;
  altCount: number;
  critCount: number;
  usersCount: number;
  kurs: number;
  minReviews: number;
  canReset: boolean;
}

export function AdminContentClient({
  periodCode,
  periodName,
  isReadOnly,
  altCount,
  critCount,
  usersCount,
  kurs,
  minReviews,
  canReset,
}: AdminContentClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [err, setErr] = useState('');
  const [resetting, setResetting] = useState(false);

  async function runReset(e: React.FormEvent) {
    e.preventDefault();
    if (confirmWord.trim() !== 'RESET') {
      setErr('Ketik kata RESET dengan huruf kapital persis sebelum melanjutkan.');
      return;
    }
    setErr('');
    setResetting(true);
    try {
      const res = await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmWord: confirmWord.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(data.error || 'Reset dataset gagal.');
        return;
      }
      setModalOpen(false);
      setConfirmWord('');
      notify(`Dataset periode ${periodCode} berhasil dipulihkan ke 15 ERP awal dan kurs Rp 18.379.`, 'success');
      router.refresh();
    } catch {
      setErr('Gagal terhubung ke server.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="stack-lg">
      <div className="stack-xs">
        <h1>Data SPK dan Reset Dataset</h1>
        <p className="text-sm text-muted">
          Pemeliharaan dataset untuk periode <strong className="num text-ink">{periodCode}</strong> ({periodName}) serta ekspor buku kerja Excel.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/alternatif"
          className="pane-slate p-md stack-xs"
          style={{ textDecoration: 'none' }}
        >
          <div className="flex items-center justify-between gap-2 text-accent">
            <Boxes className="w-4 h-4" aria-hidden="true" />
            <ArrowUpRight className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <h2>{altCount} Sistem ERP</h2>
          <p className="text-xs text-muted">
            Tambah, ubah, atau hapus kandidat ERP pada periode {periodCode}.
          </p>
        </Link>

        <Link
          href="/kriteria"
          className="pane-slate p-md stack-xs"
          style={{ textDecoration: 'none' }}
        >
          <div className="flex items-center justify-between gap-2 text-ink-2">
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <ArrowUpRight className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <h2>{critCount} Kriteria dan Asumsi</h2>
          <p className="text-xs text-muted num">
            {usersCount} user, kurs Rp {formatIdInt(kurs)}, min. {minReviews} ulasan.
          </p>
        </Link>

        <a
          href="/api/export?format=xlsx"
          className="pane-slate p-md stack-xs"
          style={{ textDecoration: 'none' }}
        >
          <div className="flex items-center justify-between gap-2 text-accent">
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <ArrowUpRight className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <h2>Unduh Laporan Excel</h2>
          <p className="text-xs text-muted">
            Ekspor buku kerja .xlsx berumus aktif untuk periode {periodCode}.
          </p>
        </a>
      </div>

      <section className="pane-danger p-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3" style={{ maxWidth: '60ch' }}>
          <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
          <div className="stack-xs">
            <h2 className="text-error">Reset Dataset Periode {periodCode}</h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              Memulihkan dataset SPK pada periode <strong className="num text-ink">{periodCode}</strong> ke 15 sistem ERP awal, 5 kriteria inti, dan kurs acuan Rp 18.379. Periode lain, akun pengguna, pengaturan situs, dan log aktivitas tetap aman.
            </p>
          </div>
        </div>
        {canReset ? (
          <button
            type="button"
            onClick={() => {
              setConfirmWord('');
              setErr('');
              setModalOpen(true);
            }}
            className="btn btn--danger"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset dataset
          </button>
        ) : (
          <span className="tag tag--amber">
            {isReadOnly ? 'Periode Arsip Terkunci' : 'Akses Terbatas'}
          </span>
        )}
      </section>

      {modalOpen ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <form className="modal-panel stack-md" onSubmit={runReset} noValidate>
            <h2 id="reset-dialog-title" className="text-error">
              Konfirmasi Reset Periode {periodCode}
            </h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              Ketik <code className="code-badge">RESET</code> untuk mengembalikan 15 alternatif ERP awal, 5 kriteria, dan kurs{' '}
              <strong className="num text-ink">Rp 18.379</strong> pada periode <strong className="num text-ink">{periodCode}</strong>. Periode arsip lain dan akun tetap tersimpan.
            </p>
            <div>
              <label htmlFor="reset-confirm-input" className="field-label">
                Kata konfirmasi
              </label>
              <input
                id="reset-confirm-input"
                type="text"
                value={confirmWord}
                onChange={(e) => {
                  setConfirmWord(e.target.value);
                  if (err && e.target.value.trim() === 'RESET') setErr('');
                }}
                placeholder="Ketik RESET"
                aria-invalid={Boolean(err)}
                aria-describedby={err ? 'reset-err' : undefined}
                className="inp num font-mono"
              />
              <p
                id="reset-err"
                className={`inp-help ${err ? 'text-error font-medium' : ''}`}
                role={err ? 'alert' : 'status'}
              >
                {err}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn--quiet"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={resetting}
                aria-busy={resetting}
                className="btn btn--danger"
              >
                {resetting ? 'Memulihkan...' : 'Jalankan reset'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
