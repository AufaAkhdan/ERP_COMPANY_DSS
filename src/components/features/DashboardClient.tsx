'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import type { EvaluationPeriod, SensitivityReport, SmartResult } from '@/lib/types';
import { formatIdInt, formatIdNumber } from '@/lib/smart-engine';

const CRIT_VARS = [
  'var(--viz-c1)',
  'var(--viz-c2)',
  'var(--viz-c3)',
  'var(--viz-c4)',
  'var(--viz-c5)',
];

function getCritVar(index: number): string {
  return CRIT_VARS[index % CRIT_VARS.length];
}

function rankMedalClass(rank: number): string {
  if (rank === 1) return 'rank-medal rank-medal--1';
  if (rank === 2) return 'rank-medal rank-medal--2';
  if (rank === 3) return 'rank-medal rank-medal--3';
  return 'rank-medal';
}

function ScoreWithMutedDecimals({ value }: { value: number }) {
  const formatted = formatIdNumber(value, 6);
  const parts = formatted.split(',');
  if (parts.length !== 2) return <>{formatted}</>;
  return (
    <>
      {parts[0]},{parts[1].slice(0, 3)}
      <span className="dec">{parts[1].slice(3)}</span>
    </>
  );
}

interface DashboardClientProps {
  period: EvaluationPeriod;
  smart: SmartResult;
  sensitivity: SensitivityReport;
  canWrite: boolean;
}

export function DashboardClient({ period, smart, sensitivity, canWrite }: DashboardClientProps) {
  const top = smart.sorted[0];
  const second = smart.sorted[1];
  const [selectedId, setSelectedId] = useState<number>(top?.alternative.id ?? 0);
  const [showAllBars, setShowAllBars] = useState(false);
  const [radarVisible, setRadarVisible] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const [radarAsTable, setRadarAsTable] = useState(false);

  if (!top) {
    return (
      <div className="stack-lg">
        <h1>Ringkasan keputusan sistem ERP</h1>
        <section className="pane-glass p-lg stack-md" style={{ maxWidth: 560 }}>
          <h2>Belum ada alternatif sistem ERP</h2>
          <p className="text-sm text-ink-2">
            Perhitungan metode SMART membutuhkan minimal dua alternatif ERP agar nilai minimum dan maksimum kriteria dapat dinormalisasi.
          </p>
          {canWrite ? (
            <div>
              <Link href="/alternatif" className="btn btn--primary">
                <Plus className="w-4 h-4" aria-hidden="true" /> Tambah alternatif
              </Link>
            </div>
          ) : null}
        </section>
      </div>
    );
  }

  const selected = smart.rows.find((r) => r.alternative.id === selectedId) || top;
  const list = showAllBars ? smart.sorted : smart.sorted.slice(0, 8);
  const gap = second ? top.score - second.score : 0;
  const top3 = smart.sorted.slice(0, 3);
  const odooRow = smart.rows.find((r) => r.alternative.code === 'A1');
  const maxScoreScale = Math.max(top.score, 0.85);

  const seriesSpec = [
    { stroke: 'var(--color-accent)', dash: '', fillOp: 0.2, shape: 'circle', label: 'Garis utuh' },
    { stroke: 'var(--color-accent-2)', dash: '6 3', fillOp: 0.14, shape: 'diamond', label: 'Garis putus' },
    { stroke: 'var(--viz-c3)', dash: '2 3', fillOp: 0.12, shape: 'square', label: 'Garis titik' },
  ] as const;

  const radarCriteria = smart.criteria.slice(0, 5);
  const cx = 165;
  const cy = 150;
  const R = 98;
  const angles = radarCriteria.map(
    (_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(3, radarCriteria.length),
  );
  const pt = (r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

  function toggleSeries(idx: 0 | 1 | 2) {
    setRadarVisible((prev) => {
      const next: [boolean, boolean, boolean] = [...prev];
      next[idx] = !next[idx];
      if (!next.some(Boolean)) next[idx] = true;
      return next;
    });
  }

  return (
    <div className="stack-lg">
      {/* Page Header */}
      <div className="page-header">
        <div className="stack-xs">
          <div className="flex flex-wrap items-center gap-2">
            <h1>Ringkasan Keputusan Sistem ERP</h1>
            <span
              className={`tag num ${
                period.status === 'active'
                  ? 'tag--emerald'
                  : period.status === 'closed'
                    ? 'tag--amber'
                    : ''
              }`}
            >
              {period.code} ·{' '}
              {period.status === 'active'
                ? 'Aktif'
                : period.status === 'closed'
                  ? 'Selesai'
                  : 'Draf'}
            </span>
          </div>
          <p className="text-sm text-muted">
            Periode <strong className="text-ink-2 font-medium">{period.name}</strong>: evaluasi multi-kriteria metode SMART atas {smart.rows.length} sistem ERP manufaktur dengan acuan{' '}
            <strong className="text-ink-2 num font-medium">{smart.assumptions.users} pengguna</strong> dan kurs{' '}
            <strong className="text-ink-2 num font-medium">Rp {formatIdInt(smart.assumptions.kurs)}</strong> / USD.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export?format=xlsx" className="btn btn--quiet">
            <FileSpreadsheet className="w-4 h-4 text-accent" aria-hidden="true" /> Unduh Excel
          </a>
          <Link href="/perhitungan" className="btn btn--primary">
            <span>Lihat perhitungan</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Signature: Label Keputusan di atas Tray Plastik */}
      <section className="plastic p-md" aria-label="Label keputusan peringkat teratas">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="pharmacy-label">
            <div className="flex items-start justify-between gap-3">
              <div className="stack-2xs min-w-0">
                <div className="flex items-center gap-2">
                  <span className="code-badge">{top.alternative.code}</span>
                  <span className="text-xs text-muted">{top.pricingModel}</span>
                </div>
                <h2 style={{ fontSize: 'var(--text-xl)' }}>{top.alternative.name}</h2>
              </div>
              <span className="stamp">Peringkat 1</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span className="text-sm text-muted">Skor akhir u(aᵢ)</span>
              <strong className="stat-score stat-score--xl text-accent">
                <ScoreWithMutedDecimals value={top.score} />
              </strong>
            </div>
            <div className="pharmacy-stub">
              <span>Biaya C1: Rp {formatIdNumber(top.values[0] ?? 0, 2)} jt/thn</span>
              <span>{formatIdInt(top.alternative.reviewCount)} ulasan</span>
            </div>
          </article>

          {second ? (
            <article className="pharmacy-label">
              <div className="flex items-start justify-between gap-3">
                <div className="stack-2xs min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="code-badge">{second.alternative.code}</span>
                    <span className="text-xs text-muted">{second.pricingModel}</span>
                  </div>
                  <h2 style={{ fontSize: 'var(--text-xl)' }}>{second.alternative.name}</h2>
                </div>
                <span className="stamp stamp--muted">Peringkat 2</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1">
                <span className="text-sm text-muted">Selisih dari #1</span>
                <strong className="stat-score text-ink">
                  -{formatIdNumber(gap, 6)}
                </strong>
              </div>
              <div className="pharmacy-stub">
                <span>Skor: {formatIdNumber(second.score, 6)}</span>
                <span>Biaya C1: Rp {formatIdNumber(second.values[0] ?? 0, 2)} jt/thn</span>
              </div>
            </article>
          ) : null}
        </div>
      </section>

      {/* Ruled Tally Strip (non-duplicate domain parameters & sensitivity status) */}
      <section className="tally-strip tally-strip--3" aria-label="Parameter dan sensitivitas SMART">
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Asumsi biaya & kurs</span>
          </div>
          <strong className="tally-val">Rp {formatIdInt(smart.assumptions.kurs)}</strong>
          <span className="tally-sub num">
            {smart.assumptions.users} user, konversi USD ke IDR
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Kelayakan sampel Capterra</span>
          </div>
          <strong className="tally-val">
            {smart.qualifiedCount} dari {smart.rows.length} sistem
          </strong>
          <span className="tally-sub num">
            Ambang minimal {smart.assumptions.minReviews} ulasan
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Uji sensitivitas ({sensitivity.targetCode})</span>
          </div>
          <strong className="tally-val">
            {sensitivity.isDownStable ? 'Stabil' : `Geser di w'=${sensitivity.weightDown}`}
          </strong>
          <span className="tally-sub">
            {sensitivity.downWinner
              ? `Puncak saat turun: ${sensitivity.downWinner.name}`
              : 'Belum ada skenario'}
          </span>
        </div>
      </section>

      {/* Master-Detail SMART Decision Ledger */}
      <section className="pane-glass overflow-hidden" aria-label="Buku besar peringkat SMART">
        <div
          className="p-md sm:px-6 hairline-b flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--color-surface-subtle)' }}
        >
          <div className="stack-3xs">
            <h2>Peringkat & Kontribusi Kriteria Terbobot</h2>
            <p className="text-xs text-muted">
              Klik baris alternatif ERP untuk menginspeksi rincian utilitas dan pembentuk skor akhir di panel kanan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
              {smart.criteria.map((c, j) => (
                <span key={c.id} className="tag">
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 99,
                      background: getCritVar(j),
                      display: 'inline-block',
                    }}
                  />
                  <span className="num">{c.code}</span>
                </span>
              ))}
            </div>
            {smart.sorted.length > 8 ? (
              <button
                type="button"
                onClick={() => setShowAllBars((v) => !v)}
                className="btn btn--quiet btn--sm"
              >
                {showAllBars ? 'Tampilkan Top 8' : `Lihat semua ${smart.sorted.length} ERP`}
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 cols: Ranked Interactive Ledger */}
          <div
            className="lg:col-span-7 hairline-r"
            role="region"
            aria-label="Daftar peringkat sistem ERP"
          >
            {list.map((item) => {
              const isSel = item.alternative.id === selected.alternative.id;
              return (
                <button
                  key={item.alternative.id}
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => setSelectedId(item.alternative.id)}
                  className={`ledger-row ${isSel ? 'is-selected' : ''}`}
                >
                  <span className={rankMedalClass(item.rank)}>{item.rank}</span>

                  <span className="min-w-0">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-medium text-ink truncate">
                        {item.alternative.name}
                      </span>
                      <span className="code-badge">{item.alternative.code}</span>
                    </span>
                    <span className="block text-xs text-muted truncate mt-0.5">
                      {item.pricingModel}, {formatIdInt(item.alternative.reviewCount)} ulasan
                    </span>
                  </span>

                  <span className="ledger-bar-col">
                    <span
                      className="flex w-full overflow-hidden"
                      style={{
                        height: 12,
                        borderRadius: 99,
                        background: 'var(--color-paper-3)',
                        gap: 'var(--space-3xs)',
                        padding: 'var(--space-3xs)',
                      }}
                    >
                      {item.weighted.map((v, j) =>
                        v > 0 ? (
                          <span
                            key={smart.criteria[j]?.id ?? j}
                            style={{
                              width: `${((v / maxScoreScale) * 100).toFixed(1)}%`,
                              background: getCritVar(j),
                              borderRadius: 99,
                            }}
                            title={`${smart.criteria[j]?.code}: ${formatIdNumber(v, 4)}`}
                          />
                        ) : null,
                      )}
                    </span>
                  </span>

                  <span className="num text-sm font-medium text-right text-ink">
                    <ScoreWithMutedDecimals value={item.score} />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right 5 cols: Live Inspector Pane */}
          <aside
            className="lg:col-span-5 p-lg stack-md"
            style={{ background: 'var(--color-surface-subtle)' }}
            aria-live="polite"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="stack-xs min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`tag ${selected.rank === 1 ? 'tag--emerald' : ''}`}>
                    Peringkat #{selected.rank}
                  </span>
                  <span className="code-badge">{selected.alternative.code}</span>
                  <span
                    className={`tag ${selected.meetsMinReviews ? 'tag--emerald' : 'tag--danger'}`}
                  >
                    {selected.meetsMinReviews ? 'Ulasan Memenuhi' : '< Batas Ulasan'}
                  </span>
                </div>
                <h3>{selected.alternative.name}</h3>
                <p className="text-xs text-muted">{selected.alternative.notes}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="block text-sm font-medium text-muted">
                  Skor u(aᵢ)
                </span>
                <strong className="num stat-score text-accent">
                  <ScoreWithMutedDecimals value={selected.score} />
                </strong>
              </div>
            </div>

            {/* Quick 3-tile snapshot */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="pane-slate p-2.5 text-center">
                <span className="block text-[11px] text-muted">Biaya C1</span>
                <strong className="num text-ink">
                  Rp {formatIdNumber(selected.values[0] ?? 0, 1)} jt
                </strong>
              </div>
              <div className="pane-slate p-2.5 text-center">
                <span className="block text-[11px] text-muted">Durasi C2</span>
                <strong className="num text-ink">
                  {formatIdNumber(selected.values[1] ?? 0, 1)} bln
                </strong>
              </div>
              <div className="pane-slate p-2.5 text-center">
                <span className="block text-[11px] text-muted">EoU / CS</span>
                <strong className="num text-ink">
                  {formatIdNumber(selected.alternative.easeOfUse, 1)} /{' '}
                  {formatIdNumber(selected.alternative.customerService, 1)}
                </strong>
              </div>
            </div>

            {selected.topContributors.length >= 2 ? (
              <div className="pane-info p-3 text-xs text-ink-2">
                Penyumbang skor terbesar:{' '}
                <strong className="text-ink font-medium">{selected.topContributors[0].code}</strong> (
                <span className="num font-medium">
                  +{formatIdNumber(selected.topContributors[0].contribution, 4)}
                </span>
                ) dan <strong className="text-ink font-medium">{selected.topContributors[1].code}</strong> (
                <span className="num font-medium">
                  +{formatIdNumber(selected.topContributors[1].contribution, 4)}
                </span>
                ).
              </div>
            ) : null}

            <div className="stack-sm">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-2">Rincian Utilitas & Bobot Kriteria</span>
                <span className="text-muted">Nilai (wⱼ × uᵢⱼ)</span>
              </div>
              {smart.criteria.map((c, j) => {
                const pct = Math.round((selected.utilities[j] ?? 0) * 100);
                const val = selected.values[j] ?? 0;
                const rawStr =
                  c.code === 'C1'
                    ? `Rp ${formatIdNumber(val, 2)} jt`
                    : c.code === 'C2'
                      ? `${formatIdNumber(val, 1)} bln`
                      : formatIdNumber(val, c.code === 'C5' ? 0 : 1);
                return (
                  <div key={c.id} className="stack-3xs">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="inline-flex items-center gap-2 text-ink-2 min-w-0 truncate">
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: 99,
                            background: getCritVar(j),
                            display: 'inline-block',
                          }}
                        />
                        <span className="font-medium text-ink">{c.code}</span>
                        <span className="truncate text-muted">({c.type})</span>
                      </span>
                      <span className="num text-ink font-medium whitespace-nowrap">
                        {rawStr}{' '}
                        <span className="text-accent font-medium">
                          +{formatIdNumber(selected.weighted[j] ?? 0, 4)}
                        </span>
                      </span>
                    </div>
                    <div
                      style={{
                        height: 7,
                        borderRadius: 99,
                        background: 'var(--color-rule)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          background: getCritVar(j),
                          borderRadius: 99,
                          transform: `scaleX(${(pct / 100).toFixed(3)})`,
                          transformOrigin: 'left',
                          transition: 'transform var(--dur-short) var(--ease-out)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hairline-t pt-4 flex flex-wrap gap-2">
              <Link
                href={`/alternatif/${selected.alternative.id}`}
                className="btn btn--primary flex-1"
              >
                <span>Profil & Bandingkan {selected.alternative.code}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              {selected.alternative.id !== top.alternative.id ? (
                <Link href={`/alternatif/${top.alternative.id}`} className="btn btn--quiet">
                  Lihat #1 {top.alternative.name}
                </Link>
              ) : null}
            </div>
          </aside>
        </div>
      </section>

      {/* Lower Analytical Split: Top 3 Radar + Workbook Verification Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 pane-slate p-lg stack-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="stack-3xs">
              <h2>Profil Utilitas 3 Peringkat Teratas</h2>
              <p className="text-xs text-muted">
                Dibedakan melalui warna, pola garis, dan bentuk titik agar tetap aksesibel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRadarAsTable((v) => !v)}
              className="btn btn--quiet btn--sm"
            >
              {radarAsTable ? 'Mode grafik radar' : 'Mode tabel angka'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Aktifkan atau sembunyikan seri radar">
            {top3.map((item, idx) => {
              const i = idx as 0 | 1 | 2;
              return (
                <button
                  key={item.alternative.id}
                  type="button"
                  aria-pressed={radarVisible[i]}
                  onClick={() => toggleSeries(i)}
                  className={`series-pill ${radarVisible[i] ? 'is-active' : ''}`}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 99,
                      background: seriesSpec[i].stroke,
                      display: 'inline-block',
                      marginRight: 7,
                    }}
                  />
                  <span>
                    #{item.rank} {item.alternative.name} ({seriesSpec[i].label})
                  </span>
                </button>
              );
            })}
          </div>

          {radarAsTable ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sistem ERP</th>
                    {radarCriteria.map((c) => (
                      <th key={c.id} className="text-right">
                        {c.code}
                      </th>
                    ))}
                    <th className="text-right">Skor akhir</th>
                  </tr>
                </thead>
                <tbody>
                  {top3.map((item) => (
                    <tr key={item.alternative.id}>
                      <td className="font-medium">{item.alternative.name}</td>
                      {radarCriteria.map((c, j) => (
                        <td key={c.id} className="num text-right">
                          {formatIdNumber(item.utilities[j] ?? 0, 4)}
                        </td>
                      ))}
                      <td className="num text-right font-medium text-accent">
                        {formatIdNumber(item.score, 6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-7">
                <svg
                  viewBox="0 0 330 300"
                  className="w-full"
                  style={{ maxWidth: 336, marginInline: 'auto' }}
                  role="img"
                  aria-label="Grafik radar perbandingan utilitas kriteria untuk tiga peringkat ERP teratas"
                >
                  {[0.25, 0.5, 0.75, 1].map((f) => (
                    <polygon
                      key={f}
                      points={angles
                        .map((a) =>
                          pt(R * f, a)
                            .map((n) => n.toFixed(1))
                            .join(','),
                        )
                        .join(' ')}
                      fill={f === 1 ? 'var(--color-surface-subtle)' : 'none'}
                      fillOpacity={f === 1 ? 0.45 : undefined}
                      stroke="var(--color-rule-strong)"
                      strokeDasharray={f < 1 ? '3 3' : undefined}
                      strokeWidth="1"
                    />
                  ))}
                  {angles.map((a, i) => {
                    const [x2, y2] = pt(R, a);
                    const [lx, ly] = pt(R + 22, a);
                    const anchor = Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end';
                    return (
                      <g key={radarCriteria[i]?.id ?? i}>
                        <line
                          x1={cx}
                          y1={cy}
                          x2={x2}
                          y2={y2}
                          stroke="var(--color-rule-strong)"
                          strokeWidth="1"
                        />
                        <text
                          x={lx}
                          y={ly + 4}
                          textAnchor={anchor}
                          fill="var(--color-ink)"
                          fontSize="12"
                          fontWeight="500"
                        >
                          {radarCriteria[i]?.code}
                        </text>
                      </g>
                    );
                  })}
                  {top3.map((item, idx) => {
                    if (!radarVisible[idx]) return null;
                    const spec = seriesSpec[idx];
                    const coords = radarCriteria.map((_, j) =>
                      pt(R * Math.max(item.utilities[j] ?? 0, 0.05), angles[j]),
                    );
                    const polyStr = coords
                      .map((c) => c.map((n) => n.toFixed(1)).join(','))
                      .join(' ');
                    return (
                      <g key={item.alternative.id}>
                        <polygon
                          points={polyStr}
                          fill={spec.stroke}
                          fillOpacity={spec.fillOp}
                          stroke={spec.stroke}
                          strokeWidth="2.2"
                          strokeDasharray={spec.dash || undefined}
                        />
                        {coords.map(([x, y], j) =>
                          spec.shape === 'circle' ? (
                            <circle
                              key={j}
                              cx={x}
                              cy={y}
                              r="4.2"
                              fill={spec.stroke}
                              stroke="var(--color-paper-2)"
                              strokeWidth="1.5"
                            />
                          ) : spec.shape === 'diamond' ? (
                            <polygon
                              key={j}
                              points={`${x},${y - 4.8} ${x + 4.8},${y} ${x},${y + 4.8} ${x - 4.8},${y}`}
                              fill={spec.stroke}
                              stroke="var(--color-paper-2)"
                              strokeWidth="1.3"
                            />
                          ) : (
                            <rect
                              key={j}
                              x={x - 3.6}
                              y={y - 3.6}
                              width="7.2"
                              height="7.2"
                              fill={spec.stroke}
                              stroke="var(--color-paper-2)"
                              strokeWidth="1.3"
                            />
                          ),
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
              <div className="md:col-span-5 stack-2xs">
                {top3.map((item) => (
                  <Link
                    key={item.alternative.id}
                    href={`/alternatif/${item.alternative.id}`}
                    className="top3-row"
                  >
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-2 text-sm font-medium text-ink">
                        <span className={rankMedalClass(item.rank)} style={{ width: 22, height: 22, fontSize: 11 }}>
                          {item.rank}
                        </span>
                        {item.alternative.name}
                      </span>
                      <span className="num text-xs font-medium text-accent">
                        {formatIdNumber(item.score, 6)}
                      </span>
                    </span>
                    <span className="text-xs text-muted num pl-7">
                      C1 Rp {formatIdNumber(item.values[0] ?? 0, 1)} jt, EoU{' '}
                      {formatIdNumber(item.alternative.easeOfUse, 1)}, CS{' '}
                      {formatIdNumber(item.alternative.customerService, 1)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Harmonious Workbook Verification & Export Card */}
        <section className="lg:col-span-5 pane-well" aria-label="Ringkasan dokumen perhitungan Excel">
          <div className="pane-well-card stack-md">
            <div
              className="flex items-start justify-between gap-2 pb-3"
              style={{ borderBottom: '1px solid var(--color-well-rule)' }}
            >
              <div>
                <span className="tag tag--emerald mb-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Sinkron 1:1 Workbook
                </span>
                <h2>Laporan Buku Kerja Excel</h2>
                <p className="text-xs pane-well-muted mt-0.5">
                  Berisi rumus aktif normalisasi bobot, utilitas, dan perankingan.
                </p>
              </div>
              <span className="tag tag--blue num">
                {smart.qualifiedCount}/{smart.rows.length} valid
              </span>
            </div>

            <dl className="stack-sm text-xs" style={{ margin: 0 }}>
              <div
                className="flex justify-between gap-3 pb-2.5"
                style={{ borderBottom: '1px solid var(--color-well-rule)' }}
              >
                <dt className="pane-well-muted">Rekomendasi teratas</dt>
                <dd className="font-medium num text-right" style={{ margin: 0 }}>
                  {top.alternative.code} {top.alternative.name} ({formatIdNumber(top.score, 6)})
                </dd>
              </div>
              <div
                className="flex justify-between gap-3 pb-2.5"
                style={{ borderBottom: '1px solid var(--color-well-rule)' }}
              >
                <dt className="pane-well-muted">Biaya tahunan #{top.rank}</dt>
                <dd className="font-medium num text-right" style={{ margin: 0 }}>
                  Rp {formatIdNumber(top.values[0] ?? 0, 2)} juta ({top.pricingModel})
                </dd>
              </div>
              {odooRow ? (
                <div
                  className="flex justify-between gap-3 pb-2.5"
                  style={{ borderBottom: '1px solid var(--color-well-rule)' }}
                >
                  <dt className="pane-well-muted">Acuan biaya Odoo (A1)</dt>
                  <dd className="font-medium num text-right" style={{ margin: 0 }}>
                    Rp {formatIdNumber(odooRow.values[0] ?? 0, 2)} juta
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3">
                <dt className="pane-well-muted">Ambang ulasan Capterra</dt>
                <dd className="font-medium num text-right" style={{ margin: 0 }}>
                  Minimal {smart.assumptions.minReviews} ulasan
                </dd>
              </div>
            </dl>

            <div className="pharmacy-stub">
              <span>Stempel verifikasi</span>
              <span>{smart.qualifiedCount}/{smart.rows.length} lolos</span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <a href="/api/export?format=xlsx" className="btn btn--well-ink flex-1">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" /> Unduh Excel (.xlsx)
              </a>
              <a href="/api/export?format=csv" className="btn btn--quiet">
                <Download className="w-4 h-4" aria-hidden="true" /> CSV
              </a>
            </div>
          </div>
          <p className="text-xs pane-well-muted mt-3 px-1">
            Diekspor langsung dari data MySQL terbaru sehingga selalu konsisten dengan tampilan aplikasi.
          </p>
        </section>
      </div>
    </div>
  );
}
