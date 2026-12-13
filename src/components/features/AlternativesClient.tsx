'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  Calculator,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { computeAnnualCostMillions, formatIdInt, formatIdNumber } from '@/lib/smart-engine';
import type { Alternative, Criterion, SmartResult } from '@/lib/types';

type SortCol = 'rank' | 'score' | 'cost' | 'dur' | 'eou';

interface AlternativesClientProps {
  smart: SmartResult;
  canWrite: boolean;
}

interface DraftForm {
  id?: number;
  code: string;
  name: string;
  pricePerUser: string;
  platformFeeMonthly: string;
  fixedFeeYearly: string;
  implMinMonths: string;
  implMaxMonths: string;
  companySizeIndex: string;
  easeOfUse: string;
  customerService: string;
  reviewCount: string;
  notes: string;
  capterraUrl: string;
  pricingUrl: string;
  extraScores: Record<number, string>;
}

function rankMedalClass(rank: number): string {
  if (rank === 1) return 'rank-medal rank-medal--1';
  if (rank === 2) return 'rank-medal rank-medal--2';
  if (rank === 3) return 'rank-medal rank-medal--3';
  return 'rank-medal';
}

function pricingTagClass(model: string): string {
  if (model === 'Open source') return 'tag tag--emerald';
  if (model === 'Flat tahunan') return 'tag tag--amber';
  if (model === 'Platform + user') return 'tag tag--blue';
  return 'tag';
}

function makeEmptyDraft(nextIndex: number, extraCriteria: Criterion[]): DraftForm {
  const extraScores: Record<number, string> = {};
  extraCriteria.forEach((c) => {
    extraScores[c.id] = '0';
  });
  return {
    code: `A${nextIndex}`,
    name: '',
    pricePerUser: '0',
    platformFeeMonthly: '0',
    fixedFeeYearly: '0',
    implMinMonths: '1',
    implMaxMonths: '3',
    companySizeIndex: '2',
    easeOfUse: '4.0',
    customerService: '4.0',
    reviewCount: '50',
    notes: '',
    capterraUrl: '',
    pricingUrl: '',
    extraScores,
  };
}

function makeEditDraft(alt: Alternative, extraCriteria: Criterion[]): DraftForm {
  const extraScores: Record<number, string> = {};
  extraCriteria.forEach((c) => {
    extraScores[c.id] = String(alt.extraScores?.[c.id] ?? 0);
  });
  return {
    id: alt.id,
    code: alt.code,
    name: alt.name,
    pricePerUser: String(alt.pricePerUser),
    platformFeeMonthly: String(alt.platformFeeMonthly),
    fixedFeeYearly: String(alt.fixedFeeYearly),
    implMinMonths: String(alt.implMinMonths),
    implMaxMonths: String(alt.implMaxMonths),
    companySizeIndex: String(alt.companySizeIndex),
    easeOfUse: String(alt.easeOfUse),
    customerService: String(alt.customerService),
    reviewCount: String(alt.reviewCount),
    notes: alt.notes,
    capterraUrl: alt.capterraUrl,
    pricingUrl: alt.pricingUrl,
    extraScores,
  };
}

export function AlternativesClient({ smart, canWrite }: AlternativesClientProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [sortCol, setSortCol] = useState<SortCol>('rank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const extraCriteria = useMemo(
    () => smart.criteria.filter((c) => !c.isCore),
    [smart.criteria],
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [draft, setDraft] = useState<DraftForm>(() =>
    makeEmptyDraft(smart.rows.length + 1, extraCriteria),
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Alternative | null>(null);
  const [deleting, setDeleting] = useState(false);

  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (drawerOpen) {
      firstInputRef.current?.focus();
    }
  }, [drawerOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function handleSelectSort(col: SortCol) {
    setSortCol(col);
    setSortDir(col === 'eou' || col === 'score' ? 'desc' : 'asc');
  }

  function handleHeaderSort(col: SortCol) {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'eou' || col === 'score' ? 'desc' : 'asc');
    }
  }

  const hasActiveFilter =
    Boolean(search.trim()) || modelFilter !== 'all' || reviewFilter !== 'all';

  const filtered = useMemo(() => {
    let list = [...smart.sorted];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.alternative.name.toLowerCase().includes(q) ||
          r.alternative.code.toLowerCase().includes(q) ||
          r.alternative.notes.toLowerCase().includes(q),
      );
    }
    if (modelFilter !== 'all') {
      list = list.filter((r) => r.pricingModel === modelFilter);
    }
    if (reviewFilter === 'yes') {
      list = list.filter((r) => r.meetsMinReviews);
    } else if (reviewFilter === 'no') {
      list = list.filter((r) => !r.meetsMinReviews);
    }

    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sortCol === 'cost') return ((a.values[0] ?? 0) - (b.values[0] ?? 0)) * dir;
      if (sortCol === 'dur') return ((a.values[1] ?? 0) - (b.values[1] ?? 0)) * dir;
      if (sortCol === 'eou') return (a.alternative.easeOfUse - b.alternative.easeOfUse) * dir;
      if (sortCol === 'score') return (a.score - b.score) * dir;
      return (a.rank - b.rank) * dir;
    });
    return list;
  }, [smart.sorted, search, modelFilter, reviewFilter, sortCol, sortDir]);

  const previewC1 = computeAnnualCostMillions(
    {
      pricePerUser: Number(draft.pricePerUser) || 0,
      platformFeeMonthly: Number(draft.platformFeeMonthly) || 0,
      fixedFeeYearly: Number(draft.fixedFeeYearly) || 0,
    },
    smart.assumptions.users,
    smart.assumptions.kurs,
  );

  const previewC2 =
    ((Number(draft.implMinMonths) || 0) + (Number(draft.implMaxMonths) || 0)) / 2;

  function openCreate() {
    setFormError('');
    setDrawerMode('create');
    setDraft(makeEmptyDraft(smart.rows.length + 1, extraCriteria));
    setDrawerOpen(true);
  }

  function openEdit(alt: Alternative) {
    setFormError('');
    setDrawerMode('edit');
    setDraft(makeEditDraft(alt, extraCriteria));
    setDrawerOpen(true);
  }

  async function submitDrawer(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        code: draft.code,
        name: draft.name,
        pricePerUser: Number(draft.pricePerUser),
        platformFeeMonthly: Number(draft.platformFeeMonthly),
        fixedFeeYearly: Number(draft.fixedFeeYearly),
        implMinMonths: Number(draft.implMinMonths),
        implMaxMonths: Number(draft.implMaxMonths),
        companySizeIndex: Number(draft.companySizeIndex),
        easeOfUse: Number(draft.easeOfUse),
        customerService: Number(draft.customerService),
        reviewCount: Number(draft.reviewCount),
        notes: draft.notes,
        capterraUrl: draft.capterraUrl,
        pricingUrl: draft.pricingUrl,
        extraScores: Object.fromEntries(
          Object.entries(draft.extraScores).map(([k, v]) => [Number(k), Number(v) || 0]),
        ),
      };

      const url =
        drawerMode === 'edit' && draft.id
          ? `/api/alternatives/${draft.id}`
          : '/api/alternatives';
      const method = drawerMode === 'edit' ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Gagal menyimpan alternatif.');
        return;
      }
      setDrawerOpen(false);
      notify(
        drawerMode === 'edit'
          ? `Alternatif ${draft.code} berhasil diperbarui.`
          : `Alternatif ${draft.code} berhasil ditambahkan.`,
        'success',
      );
      router.refresh();
    } catch {
      setFormError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/alternatives/${deleteTarget.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Gagal menghapus alternatif.', 'danger');
        return;
      }
      notify(`Alternatif ${deleteTarget.code} (${deleteTarget.name}) telah dihapus.`, 'success');
      setDeleteTarget(null);
      router.refresh();
    } catch {
      notify('Gagal terhubung ke server.', 'danger');
    } finally {
      setDeleting(false);
    }
  }

  const ariaSort = (col: SortCol): 'ascending' | 'descending' | 'none' =>
    sortCol === col ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Daftar {smart.rows.length} Alternatif Sistem ERP</h1>
          <p className="text-sm text-muted">
            Basis data kandidat langkah 4 SMART dengan batas kelayakan minimal{' '}
            <strong className="text-ink-2 num font-medium">{smart.assumptions.minReviews} ulasan</strong>{' '}
            Capterra dan konversi biaya kurs{' '}
            <strong className="text-ink-2 num font-medium">Rp {formatIdInt(smart.assumptions.kurs)}</strong> untuk{' '}
            {smart.assumptions.users} pengguna.
          </p>
        </div>
        {canWrite ? (
          <button type="button" onClick={openCreate} className="btn btn--primary">
            <Plus className="w-4 h-4" aria-hidden="true" /> Tambah alternatif
          </button>
        ) : (
          <span className="tag tag--blue">Mode baca (Peran User)</span>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="pane-slate p-md stack-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label htmlFor="alt-search-input" className="field-label">
              Cari nama, kode, atau catatan ERP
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
                id="alt-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Contoh: ERPNext, Odoo, SAP..."
                className="inp"
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="alt-model-filter" className="field-label">
              Model lisensi harga
            </label>
            <select
              id="alt-model-filter"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="inp"
            >
              <option value="all">Semua model harga</option>
              <option value="Per user">Per user</option>
              <option value="Platform + user">Platform + user</option>
              <option value="Flat tahunan">Flat tahunan</option>
              <option value="Open source">Open source</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="alt-rev-filter" className="field-label">
              Status ulasan
            </label>
            <select
              id="alt-rev-filter"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value as 'all' | 'yes' | 'no')}
              className="inp"
            >
              <option value="all">Semua</option>
              <option value="yes">Memenuhi</option>
              <option value="no">Di bawah batas</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="alt-sort-select" className="field-label">
              Urutkan berdasarkan
            </label>
            <select
              id="alt-sort-select"
              value={sortCol}
              onChange={(e) => handleSelectSort(e.target.value as SortCol)}
              className="inp"
            >
              <option value="rank">Peringkat SMART</option>
              <option value="score">Skor u(ai) tertinggi</option>
              <option value="cost">Biaya C1 terendah</option>
              <option value="dur">Implementasi tercepat</option>
              <option value="eou">Ease of Use tertinggi</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted">
          <span>
            Menampilkan <strong className="text-ink num">{filtered.length}</strong> dari{' '}
            <span className="num">{smart.rows.length}</span> sistem ERP
          </span>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setModelFilter('all');
                setReviewFilter('all');
              }}
              className="btn btn--ghost btn--sm text-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset filter
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="pane-glass p-lg stack-sm">
          <h2>Tidak ada alternatif yang cocok</h2>
          <p className="text-sm text-muted">
            Ubah kata kunci pencarian atau kembalikan filter untuk melihat seluruh alternatif ERP.
          </p>
          <div>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setModelFilter('all');
                setReviewFilter('all');
              }}
              className="btn btn--quiet"
            >
              Reset filter daftar
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((r) => (
              <article key={r.alternative.id} className="pane-slate p-md stack-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={rankMedalClass(r.rank)}>{r.rank}</span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="code-badge">{r.alternative.code}</span>
                        <span className={pricingTagClass(r.pricingModel)}>{r.pricingModel}</span>
                      </div>
                      <h2 className="mt-1">{r.alternative.name}</h2>
                    </div>
                  </div>
                  <strong className="num text-sm font-medium text-accent">
                    {formatIdNumber(r.score, 6)}
                  </strong>
                </div>

                <div className="pane-subtle p-sm grid grid-cols-3 gap-2 text-xs text-center">
                  <div>
                    <span className="block text-muted">Biaya C1</span>
                    <strong className="num">Rp {formatIdNumber(r.values[0] ?? 0, 1)} jt</strong>
                  </div>
                  <div>
                    <span className="block text-muted">Durasi C2</span>
                    <strong className="num">{formatIdNumber(r.values[1] ?? 0, 1)} bln</strong>
                  </div>
                  <div>
                    <span className="block text-muted">Ease / CS</span>
                    <strong className="num">
                      {formatIdNumber(r.alternative.easeOfUse, 1)} /{' '}
                      {formatIdNumber(r.alternative.customerService, 1)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/alternatif/${r.alternative.id}`}
                    className="btn btn--quiet btn--touch flex-1"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" /> Profil
                  </Link>
                  {canWrite ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(r.alternative)}
                        className="btn btn--primary btn--touch"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" /> Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r.alternative)}
                        className="btn btn--danger btn--touch"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" /> Hapus
                      </button>
                    </>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          {/* Desktop/Tablet Sortable Table (>= md) */}
          <div className="hidden md:block pane-glass overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th aria-sort={ariaSort('rank')}>
                    <button
                      type="button"
                      className="sort-th-btn"
                      aria-pressed={sortCol === 'rank'}
                      onClick={() => handleHeaderSort('rank')}
                    >
                      Rank <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th>Sistem ERP</th>
                  <th>Model harga</th>
                  <th className="text-right" aria-sort={ariaSort('cost')}>
                    <button
                      type="button"
                      className="sort-th-btn"
                      aria-pressed={sortCol === 'cost'}
                      onClick={() => handleHeaderSort('cost')}
                    >
                      Biaya C1 (Jt Rp) <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="text-right" aria-sort={ariaSort('dur')}>
                    <button
                      type="button"
                      className="sort-th-btn"
                      aria-pressed={sortCol === 'dur'}
                      onClick={() => handleHeaderSort('dur')}
                    >
                      Durasi C2 <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="text-right" aria-sort={ariaSort('eou')}>
                    <button
                      type="button"
                      className="sort-th-btn"
                      aria-pressed={sortCol === 'eou'}
                      onClick={() => handleHeaderSort('eou')}
                    >
                      Ease / CS <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="text-right" aria-sort={ariaSort('score')}>
                    <button
                      type="button"
                      className="sort-th-btn"
                      aria-pressed={sortCol === 'score'}
                      onClick={() => handleHeaderSort('score')}
                    >
                      Skor u(ai) <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.alternative.id}
                    className={r.rank === 1 ? 'is-highlight' : undefined}
                  >
                    <td>
                      <span className={rankMedalClass(r.rank)}>{r.rank}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="code-badge">{r.alternative.code}</span>
                        <Link
                          href={`/alternatif/${r.alternative.id}`}
                          className="row-title-btn"
                        >
                          {r.alternative.name}
                        </Link>
                      </div>
                      <div className="text-xs text-muted mt-0.5">
                        {r.alternative.notes},{' '}
                        <span
                          className={
                            r.meetsMinReviews ? 'text-emerald font-medium' : 'text-error font-medium'
                          }
                        >
                          {formatIdInt(r.alternative.reviewCount)} ulasan
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={pricingTagClass(r.pricingModel)}>{r.pricingModel}</span>
                    </td>
                    <td className="num text-right font-medium">
                      {formatIdNumber(r.values[0] ?? 0, 2)}
                    </td>
                    <td className="num text-right text-ink-2">
                      {formatIdNumber(r.values[1] ?? 0, 1)} bln
                    </td>
                    <td className="num text-right">
                      <span className="inline-flex items-center gap-1 tag">
                        <Star className="w-3 h-3 text-amber" aria-hidden="true" />
                        {formatIdNumber(r.alternative.easeOfUse, 1)} /{' '}
                        {formatIdNumber(r.alternative.customerService, 1)}
                      </span>
                    </td>
                    <td className="num text-right">
                      <div className="inline-flex flex-col items-end gap-1">
                        <span className="font-medium text-accent">
                          {formatIdNumber(r.score, 6)}
                        </span>
                        <span
                          style={{
                            width: 72,
                            height: 4,
                            borderRadius: 99,
                            background: 'var(--color-rule)',
                            overflow: 'hidden',
                            display: 'block',
                          }}
                        >
                          <span
                            style={{
                              width: `${Math.min(100, Math.round(r.score * 100))}%`,
                              height: '100%',
                              background:
                                r.rank === 1 ? 'var(--color-accent-2)' : 'var(--color-accent)',
                              display: 'block',
                            }}
                          />
                        </span>
                      </div>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/alternatif/${r.alternative.id}`}
                          className="btn btn--quiet btn--sm"
                        >
                          Profil
                        </Link>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(r.alternative)}
                              className="btn btn--ghost btn--sm text-accent"
                              aria-label={`Ubah ${r.alternative.code}`}
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r.alternative)}
                              className="btn btn--ghost btn--sm text-error"
                              aria-label={`Hapus ${r.alternative.code}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Hapus
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create / Edit Slide-Over Drawer */}
      {drawerOpen ? (
        <div
          className="scrim scrim--drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="alt-drawer-title"
        >
          <form className="drawer-panel" onSubmit={submitDrawer} noValidate>
            <div
              className="p-lg hairline-b flex items-center justify-between gap-3"
              style={{ background: 'var(--color-surface-subtle)' }}
            >
              <div>
                <h2 id="alt-drawer-title">
                  {drawerMode === 'edit'
                    ? `Ubah Alternatif ${draft.code}`
                    : 'Tambah Alternatif ERP'}
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  {drawerMode === 'edit' ? 'Pembaruan kandidat' : 'Kandidat ERP baru'}, biaya tahunan dihitung otomatis ({smart.assumptions.users} user × kurs Rp{' '}
                  {formatIdInt(smart.assumptions.kurs)}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup panel formulir"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-lg stack-md flex-1">
              {formError ? (
                <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
                  {formError}
                </div>
              ) : null}

              {/* Seksi 1: Identitas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="d-code" className="field-label">
                    Kode
                  </label>
                  <input
                    ref={firstInputRef}
                    id="d-code"
                    value={draft.code}
                    onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                    required
                    className="inp num font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="d-name" className="field-label">
                    Nama sistem ERP
                  </label>
                  <input
                    id="d-name"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Contoh: Katana Cloud Inventory"
                    required
                    className="inp"
                  />
                </div>
              </div>

              {/* Seksi 2: Struktur Biaya USD + Pratinjau Live */}
              <div className="pane-subtle p-md stack-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                    <Calculator className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    Komponen Lisensi (USD)
                  </span>
                  <span className="tag tag--amber num">
                    C1 = Rp {formatIdNumber(previewC1, 2)} jt/thn, C2 ={' '}
                    {formatIdNumber(previewC2, 1)} bln
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="d-p" className="field-label">
                      USD / user / bln
                    </label>
                    <input
                      id="d-p"
                      type="number"
                      step="0.1"
                      min="0"
                      value={draft.pricePerUser}
                      onChange={(e) => setDraft({ ...draft, pricePerUser: e.target.value })}
                      className="inp num"
                    />
                  </div>
                  <div>
                    <label htmlFor="d-plat" className="field-label">
                      Platform / bln (USD)
                    </label>
                    <input
                      id="d-plat"
                      type="number"
                      min="0"
                      value={draft.platformFeeMonthly}
                      onChange={(e) =>
                        setDraft({ ...draft, platformFeeMonthly: e.target.value })
                      }
                      className="inp num"
                    />
                  </div>
                  <div>
                    <label htmlFor="d-fixed" className="field-label">
                      Tetap / thn (USD)
                    </label>
                    <input
                      id="d-fixed"
                      type="number"
                      min="0"
                      value={draft.fixedFeeYearly}
                      onChange={(e) => setDraft({ ...draft, fixedFeeYearly: e.target.value })}
                      className="inp num"
                    />
                  </div>
                </div>
              </div>

              {/* Seksi 3 & 4: Implementasi, Skalabilitas, & Rating Capterra */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="d-imin" className="field-label">
                    Impl. min (bln)
                  </label>
                  <input
                    id="d-imin"
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={draft.implMinMonths}
                    onChange={(e) => setDraft({ ...draft, implMinMonths: e.target.value })}
                    className="inp num"
                  />
                </div>
                <div>
                  <label htmlFor="d-imax" className="field-label">
                    Impl. maks (bln)
                  </label>
                  <input
                    id="d-imax"
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={draft.implMaxMonths}
                    onChange={(e) => setDraft({ ...draft, implMaxMonths: e.target.value })}
                    className="inp num"
                  />
                </div>
                <div>
                  <label htmlFor="d-size" className="field-label">
                    Skalabilitas (1 sampai 5)
                  </label>
                  <input
                    id="d-size"
                    type="number"
                    min="1"
                    max="5"
                    value={draft.companySizeIndex}
                    onChange={(e) => setDraft({ ...draft, companySizeIndex: e.target.value })}
                    className="inp num"
                  />
                </div>
                <div>
                  <label htmlFor="d-eou" className="field-label">
                    Ease of Use (1 sampai 5)
                  </label>
                  <input
                    id="d-eou"
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={draft.easeOfUse}
                    onChange={(e) => setDraft({ ...draft, easeOfUse: e.target.value })}
                    className="inp num"
                  />
                </div>
                <div>
                  <label htmlFor="d-cs" className="field-label">
                    Support (1 sampai 5)
                  </label>
                  <input
                    id="d-cs"
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={draft.customerService}
                    onChange={(e) => setDraft({ ...draft, customerService: e.target.value })}
                    className="inp num"
                  />
                </div>
                <div>
                  <label htmlFor="d-rev" className="field-label">
                    Ulasan Capterra
                  </label>
                  <input
                    id="d-rev"
                    type="number"
                    min="0"
                    value={draft.reviewCount}
                    onChange={(e) => setDraft({ ...draft, reviewCount: e.target.value })}
                    className="inp num"
                  />
                </div>
              </div>

              {extraCriteria.length > 0 ? (
                <div className="pane-subtle p-md stack-sm">
                  <span className="text-xs font-semibold text-ink">
                    Nilai kriteria tambahan (C6+)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {extraCriteria.map((c) => (
                      <div key={c.id}>
                        <label htmlFor={`extra-${c.id}`} className="field-label">
                          {c.code} {c.name}
                        </label>
                        <input
                          id={`extra-${c.id}`}
                          type="number"
                          step="0.01"
                          value={draft.extraScores[c.id] ?? '0'}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              extraScores: { ...draft.extraScores, [c.id]: e.target.value },
                            })
                          }
                          className="inp num"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Seksi 5: Catatan & Sumber */}
              <div>
                <label htmlFor="d-notes" className="field-label">
                  Catatan ringkas
                </label>
                <input
                  id="d-notes"
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Model lisensi atau fokus industri"
                  className="inp"
                />
              </div>
              <div>
                <label htmlFor="d-cap" className="field-label">
                  URL sumber Capterra (https://)
                </label>
                <input
                  id="d-cap"
                  value={draft.capterraUrl}
                  onChange={(e) => setDraft({ ...draft, capterraUrl: e.target.value })}
                  placeholder="https://www.capterra.com/..."
                  className="inp"
                />
              </div>
              <div>
                <label htmlFor="d-prc" className="field-label">
                  URL sumber harga vendor (https://)
                </label>
                <input
                  id="d-prc"
                  value={draft.pricingUrl}
                  onChange={(e) => setDraft({ ...draft, pricingUrl: e.target.value })}
                  placeholder="https://www.erpresearch.com/..."
                  className="inp"
                />
              </div>
            </div>

            <div
              className="p-md hairline-t flex gap-2"
              style={{ background: 'var(--color-surface-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="btn btn--quiet flex-1"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                aria-busy={saving}
                className="btn btn--primary flex-1"
              >
                {saving ? 'Menyimpan...' : 'Simpan alternatif'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-alt-title"
        >
          <div className="modal-panel stack-md">
            <h2 id="delete-alt-title" className="text-error">
              Hapus alternatif {deleteTarget.code}?
            </h2>
            <p className="text-sm text-ink-2">
              Konfirmasi penghapusan: alternatif <strong>{deleteTarget.name}</strong> akan dihapus permanen dari basis data MySQL dan seluruh peringkat SMART akan dihitung ulang otomatis.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn btn--quiet"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="btn btn--danger"
              >
                {deleting ? 'Menghapus...' : `Hapus ${deleteTarget.code}`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
