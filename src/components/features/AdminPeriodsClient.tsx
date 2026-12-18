'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive,
  CalendarRange,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { formatIdInt, formatIdNumber } from '@/lib/smart-engine';
import type { PeriodStatus, PeriodSummary } from '@/lib/types';

interface AdminPeriodsClientProps {
  periods: PeriodSummary[];
  selectedPeriodId: number;
}

function statusMeta(status: PeriodStatus): { label: string; tagClass: string } {
  if (status === 'active') return { label: 'Aktif', tagClass: 'tag--emerald' };
  if (status === 'closed') return { label: 'Selesai', tagClass: 'tag--amber' };
  return { label: 'Draf', tagClass: '' };
}

function formatDateRange(startDate: string, endDate: string): string {
  const fmt = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };
  return `${fmt(startDate)} s.d. ${fmt(endDate)}`;
}

export function AdminPeriodsClient({ periods, selectedPeriodId }: AdminPeriodsClientProps) {
  const router = useRouter();
  const { notify } = useToast();

  const activePeriod = periods.find((p) => p.status === 'active') || periods[0];
  const closedCount = periods.filter((p) => p.status === 'closed').length;
  const draftCount = periods.filter((p) => p.status === 'draft').length;

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('2027-01-01');
  const [endDate, setEndDate] = useState('2027-03-31');
  const [status, setStatus] = useState<PeriodStatus>('draft');
  const [seedSource, setSeedSource] = useState<'clone' | 'default'>('clone');
  const [notes, setNotes] = useState('');
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState<PeriodSummary | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editErr, setEditErr] = useState('');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<PeriodSummary | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  function openEdit(p: PeriodSummary) {
    setEditTarget(p);
    setEditCode(p.code);
    setEditName(p.name);
    setEditStart(p.startDate);
    setEditEnd(p.endDate);
    setEditNotes(p.notes);
    setEditErr('');
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      const res = await fetch('/api/periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, name, startDate, endDate, status, seedSource, notes }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormErr(data.error || 'Gagal membuat periode baru.');
        return;
      }
      setCreateOpen(false);
      setCode('');
      setName('');
      setNotes('');
      setStatus('draft');
      setSeedSource('clone');
      notify(`Periode ${code.trim().toUpperCase()} berhasil dibuat.`, 'success');
      router.refresh();
    } catch {
      setFormErr('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setEditErr('');
    setSaving(true);
    try {
      const res = await fetch(`/api/periods/${editTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: editCode,
          name: editName,
          startDate: editStart,
          endDate: editEnd,
          notes: editNotes,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditErr(data.error || 'Gagal memperbarui periode.');
        return;
      }
      notify(`Periode ${editCode.trim().toUpperCase()} berhasil diperbarui.`, 'success');
      setEditTarget(null);
      router.refresh();
    } catch {
      setEditErr('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(p: PeriodSummary, nextStatus: PeriodStatus) {
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/periods/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Gagal mengubah status periode.', 'danger');
        return;
      }
      notify(
        nextStatus === 'active'
          ? `Periode ${p.code} sekarang Aktif; periode aktif sebelumnya otomatis diarsipkan.`
          : `Periode ${p.code} diarsipkan (hanya baca).`,
        'success',
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function viewPeriodData(p: PeriodSummary) {
    setBusyId(p.id);
    try {
      const res = await fetch('/api/periods/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodId: p.id }),
      });
      if (!res.ok) {
        notify('Gagal beralih periode.', 'danger');
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/periods/${deleteTarget.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Gagal menghapus periode.', 'danger');
        return;
      }
      notify(`Periode ${deleteTarget.code} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Manajemen Periode Evaluasi</h1>
          <p className="text-sm text-muted">
            Kelola siklus penilaian sistem ERP per kuartal atau tahun. Setiap periode menyimpan kurs acuan, bobot kriteria, dan 15 alternatif ERP tersendiri.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormErr('');
            setCreateOpen(true);
          }}
          className="btn btn--primary"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> Buat periode baru
        </button>
      </div>

      {/* Signature Dose Plastic Tray for Active Period */}
      {activePeriod ? (
        <section className="plastic p-md" aria-label="Ringkasan periode aktif">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="pharmacy-label">
              <div className="flex items-start justify-between gap-3">
                <div className="stack-2xs min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="code-badge">{activePeriod.code}</span>
                    <span className="text-xs text-muted num">
                      {formatDateRange(activePeriod.startDate, activePeriod.endDate)}
                    </span>
                  </div>
                  <h2 style={{ fontSize: 'var(--text-xl)' }}>{activePeriod.name}</h2>
                </div>
                <span className="stamp">Aktif</span>
              </div>
              <p className="text-xs text-ink-2">
                {activePeriod.notes || 'Periode evaluasi utama yang menjadi default seluruh pengguna.'}
              </p>
              <div className="pharmacy-stub">
                <span>Kurs: Rp {formatIdInt(activePeriod.kurs)} / USD</span>
                <span>
                  {activePeriod.winnerName
                    ? `#1 ${activePeriod.winnerName} (${formatIdNumber(activePeriod.winnerScore ?? 0, 6)})`
                    : `${activePeriod.alternativesCount} ERP`}
                </span>
              </div>
            </article>

            <article className="pharmacy-label">
              <div className="flex items-start justify-between gap-3">
                <div className="stack-2xs min-w-0">
                  <span className="text-xs text-muted">Cakupan Dataset Periode</span>
                  <h2 style={{ fontSize: 'var(--text-xl)' }}>Isolasi Data & Arsip Terkunci</h2>
                </div>
                <span className="stamp stamp--muted">SMART</span>
              </div>
              <p className="text-xs text-ink-2">
                Membuat periode baru dapat menyalin seluruh alternatif ERP, bobot kriteria, dan asumsi dari periode aktif agar langsung siap disesuaikan. Periode berstatus Selesai otomatis terkunci hanya baca.
              </p>
              <div className="pharmacy-stub">
                <span>
                  {activePeriod.alternativesCount} ERP · {activePeriod.criteriaCount} Kriteria
                </span>
                <button
                  type="button"
                  onClick={() => viewPeriodData(activePeriod)}
                  className="btn btn--quiet btn--sm"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buka Ringkasan</span>
                </button>
              </div>
            </article>
          </div>
        </section>
      ) : null}

      {/* Ruled Tally Strip */}
      <section className="tally-strip tally-strip--3" aria-label="Statistik periode">
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Total periode</span>
            <CalendarRange className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">{periods.length} Periode</strong>
          <span className="tally-sub">Tersimpan pada evaluation_periods</span>
        </div>
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Periode aktif berjalan</span>
            <CheckCircle2 className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">{activePeriod?.code ?? '-'}</strong>
          <span className="tally-sub">Default saat User & Admin masuk</span>
        </div>
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Arsip selesai & draf</span>
            <Archive className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <strong className="tally-val num">
            {closedCount} Arsip · {draftCount} Draf
          </strong>
          <span className="tally-sub">Arsip terkunci dari perubahan</span>
        </div>
      </section>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {periods.map((p) => {
          const meta = statusMeta(p.status);
          const isBusy = busyId === p.id;
          return (
            <article key={p.id} className="pane-slate p-md stack-xs text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="code-badge">{p.code}</span>
                  <strong className="text-sm text-ink truncate">{p.name}</strong>
                </div>
                <span className={`tag ${meta.tagClass}`}>{meta.label}</span>
              </div>
              <p className="num text-muted">{formatDateRange(p.startDate, p.endDate)}</p>
              <p className="num text-ink-2">
                {p.alternativesCount} ERP, {p.criteriaCount} kriteria, kurs Rp {formatIdInt(p.kurs)}
              </p>
              {p.winnerName ? (
                <p className="text-ink-2">
                  Peringkat #1: <strong className="text-ink">{p.winnerName}</strong>{' '}
                  <span className="num text-accent">({formatIdNumber(p.winnerScore ?? 0, 6)})</span>
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => viewPeriodData(p)}
                  className="btn btn--quiet btn--touch flex-1"
                >
                  Lihat Data
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => openEdit(p)}
                  className="btn btn--quiet btn--touch flex-1"
                >
                  Ubah
                </button>
                {p.status !== 'active' ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => updateStatus(p, 'active')}
                    className="btn btn--quiet btn--touch flex-1"
                  >
                    Aktifkan
                  </button>
                ) : null}
                {p.status === 'draft' ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => updateStatus(p, 'closed')}
                    className="btn btn--quiet btn--touch flex-1"
                  >
                    Arsipkan
                  </button>
                ) : null}
                {p.status !== 'active' ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteTarget(p)}
                    className="btn btn--danger btn--touch w-full"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop Table */}
      <section className="hidden md:block pane-glass overflow-hidden">
        <div
          className="p-md sm:px-6 hairline-b flex items-center justify-between gap-2"
          style={{ background: 'var(--color-surface-subtle)' }}
        >
          <div>
            <h2>Daftar Periode Evaluasi</h2>
            <p className="text-xs text-muted mt-0.5">
              Aktifkan periode untuk menjadikannya default sistem, atau klik Lihat untuk meninjau hasil SMART pada periode tersebut.
            </p>
          </div>
          <span className="tag num">{periods.length} entri</span>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Periode</th>
                <th>Rentang Tanggal</th>
                <th>Dataset & Kurs</th>
                <th>Peringkat #1</th>
                <th>Status</th>
                <th>Diubah Oleh</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => {
                const meta = statusMeta(p.status);
                const isBusy = busyId === p.id;
                const isViewing = p.id === selectedPeriodId;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="code-badge">{p.code}</span>
                        <div>
                          <div className="font-medium text-ink">{p.name}</div>
                          {isViewing ? (
                            <span className="text-[11px] text-accent">Sedang ditampilkan</span>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="num text-xs text-muted whitespace-nowrap">
                      {formatDateRange(p.startDate, p.endDate)}
                    </td>
                    <td className="num text-xs text-ink-2 whitespace-nowrap">
                      {p.alternativesCount} ERP · Rp {formatIdInt(p.kurs)}
                    </td>
                    <td className="text-xs">
                      {p.winnerName ? (
                        <>
                          <strong className="text-ink">{p.winnerName}</strong>{' '}
                          <span className="num text-muted">
                            ({formatIdNumber(p.winnerScore ?? 0, 6)})
                          </span>
                        </>
                      ) : (
                        <span className="text-muted">Belum dihitung</span>
                      )}
                    </td>
                    <td>
                      <span className={`tag ${meta.tagClass}`}>{meta.label}</span>
                    </td>
                    <td className="text-xs text-muted whitespace-nowrap">
                      {p.updatedByName || p.createdByName}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => viewPeriodData(p)}
                          className="btn btn--quiet btn--sm"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          Lihat
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEdit(p)}
                          className="btn btn--quiet btn--sm"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Ubah
                        </button>
                        {p.status !== 'active' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateStatus(p, 'active')}
                            className="btn btn--quiet btn--sm"
                          >
                            Aktifkan
                          </button>
                        ) : null}
                        {p.status === 'draft' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateStatus(p, 'closed')}
                            className="btn btn--ghost btn--sm"
                          >
                            Arsipkan
                          </button>
                        ) : null}
                        {p.status !== 'active' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`Hapus periode ${p.code}`}
                            className="btn btn--danger btn--sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create Period Modal */}
      {createOpen ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-period-title"
        >
          <form className="modal-panel stack-md" onSubmit={handleCreate}>
            <div className="flex items-center justify-between gap-2 hairline-b pb-3">
              <div>
                <h2 id="create-period-title">Buat Periode Evaluasi Baru</h2>
                <p className="text-xs text-muted mt-0.5">
                  Setiap periode menyimpan kurs, kriteria, dan alternatif ERP secara terpisah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Tutup dialog"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {formErr ? (
              <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
                {formErr}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cp-code" className="field-label">
                  Kode periode
                </label>
                <input
                  id="cp-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="2027-Q1"
                  required
                  className="inp num"
                />
              </div>
              <div>
                <label htmlFor="cp-status" className="field-label">
                  Status awal
                </label>
                <select
                  id="cp-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PeriodStatus)}
                  className="inp"
                >
                  <option value="draft">Draf (persiapan)</option>
                  <option value="active">Langsung jadikan Aktif</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cp-name" className="field-label">
                Nama periode
              </label>
              <input
                id="cp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Evaluasi ERP Manufaktur Q1 2027"
                required
                className="inp"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cp-start" className="field-label">
                  Tanggal mulai
                </label>
                <input
                  id="cp-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
              <div>
                <label htmlFor="cp-end" className="field-label">
                  Tanggal selesai
                </label>
                <input
                  id="cp-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
            </div>

            <div className="stack-xs">
              <span className="field-label">Sumber dataset awal</span>
              <label className="period-choice">
                <input
                  type="radio"
                  name="seedSource"
                  value="clone"
                  checked={seedSource === 'clone'}
                  onChange={() => setSeedSource('clone')}
                  className="mt-0.5"
                />
                <span className="stack-3xs">
                  <strong className="text-sm text-ink">
                    Salin dari periode aktif ({activePeriod?.code ?? 'Aktif'})
                  </strong>
                  <span className="text-xs text-muted">
                    Menduplikasi seluruh ERP, bobot kriteria, dan kurs terbaru agar siap disesuaikan.
                  </span>
                </span>
              </label>
              <label className="period-choice">
                <input
                  type="radio"
                  name="seedSource"
                  value="default"
                  checked={seedSource === 'default'}
                  onChange={() => setSeedSource('default')}
                  className="mt-0.5"
                />
                <span className="stack-3xs">
                  <strong className="text-sm text-ink">Dataset standar bawaan</strong>
                  <span className="text-xs text-muted">
                    15 sistem ERP awal, 5 kriteria inti, dan kurs acuan Rp 18.379 / USD.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label htmlFor="cp-notes" className="field-label">
                Catatan konteks evaluasi (opsional)
              </label>
              <textarea
                id="cp-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pembaruan kurs kuartal baru dan penyesuaian bobot dukungan vendor."
                className="inp py-2"
                style={{ minHeight: 76 }}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn btn--quiet"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                aria-busy={saving}
                className="btn btn--primary"
              >
                {saving ? 'Menyimpan...' : 'Simpan periode'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Edit Period Modal */}
      {editTarget ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-period-title"
        >
          <form className="modal-panel stack-md" onSubmit={handleEdit}>
            <div className="flex items-center justify-between gap-2 hairline-b pb-3">
              <div>
                <h2 id="edit-period-title">Ubah Periode {editTarget.code}</h2>
                <p className="text-xs text-muted mt-0.5">Perbarui kode, nama, tanggal, atau catatan periode.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Tutup dialog"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {editErr ? (
              <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
                {editErr}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ep-code" className="field-label">
                  Kode periode
                </label>
                <input
                  id="ep-code"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
              <div>
                <label htmlFor="ep-name" className="field-label">
                  Nama periode
                </label>
                <input
                  id="ep-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="inp"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ep-start" className="field-label">
                  Tanggal mulai
                </label>
                <input
                  id="ep-start"
                  type="date"
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
              <div>
                <label htmlFor="ep-end" className="field-label">
                  Tanggal selesai
                </label>
                <input
                  id="ep-end"
                  type="date"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ep-notes" className="field-label">
                Catatan
              </label>
              <textarea
                id="ep-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="inp py-2"
                style={{ minHeight: 76 }}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="btn btn--quiet"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                aria-busy={saving}
                className="btn btn--primary"
              >
                {saving ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Delete Period Modal */}
      {deleteTarget ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-period-title"
        >
          <div className="modal-panel stack-md">
            <h2 id="delete-period-title" className="text-error">
              Hapus Periode {deleteTarget.code}?
            </h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              Seluruh data SPK di dalam periode <strong>{deleteTarget.name}</strong> ({deleteTarget.alternativesCount} ERP, {deleteTarget.criteriaCount} kriteria, dan asumsi kursnya) akan dihapus permanen. Periode aktif lain tidak terpengaruh.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn btn--quiet"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={confirmDelete}
                className="btn btn--danger"
              >
                {busyId === deleteTarget.id ? 'Menghapus...' : 'Hapus periode'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
