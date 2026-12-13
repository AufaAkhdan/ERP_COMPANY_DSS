'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  Minus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trophy,
} from 'lucide-react';
import { computeSmart, formatIdNumber } from '@/lib/smart-engine';
import type {
  Alternative,
  Assumptions,
  Criterion,
  SensitivityReport,
  SmartResult,
} from '@/lib/types';

const CRIT_VARS = [
  'var(--viz-c1)',
  'var(--viz-c2)',
  'var(--viz-c3)',
  'var(--viz-c4)',
  'var(--viz-c5)',
];

function rankMedalClass(rank: number): string {
  if (rank === 1) return 'rank-medal rank-medal--1';
  if (rank === 2) return 'rank-medal rank-medal--2';
  if (rank === 3) return 'rank-medal rank-medal--3';
  return 'rank-medal';
}

interface SensitivityClientProps {
  alternatives: Alternative[];
  criteria: Criterion[];
  assumptions: Assumptions;
  baseSmart: SmartResult;
  report: SensitivityReport;
  canWrite: boolean;
}

export function SensitivityClient({
  alternatives,
  criteria,
  assumptions,
  baseSmart,
  report,
  canWrite,
}: SensitivityClientProps) {
  const defaultMap = useMemo(
    () => Object.fromEntries(criteria.map((c) => [c.code, c.weight])),
    [criteria],
  );
  const [weights, setWeights] = useState<Record<string, number>>(defaultMap);

  const sim = useMemo(
    () => computeSmart(alternatives, criteria, assumptions, weights),
    [alternatives, criteria, assumptions, weights],
  );

  const baseRankById = useMemo(
    () => new Map(baseSmart.sorted.map((r) => [r.alternative.id, r.rank])),
    [baseSmart.sorted],
  );

  const topChanged =
    sim.sorted[0] &&
    baseSmart.sorted[0] &&
    sim.sorted[0].alternative.id !== baseSmart.sorted[0].alternative.id;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Uji Sensitivitas & Simulator Bobot</h1>
          <p className="text-sm text-muted">
            Langkah 7 SMART untuk menguji ketahanan rekomendasi pada 3 skenario resmi ({report.targetCode}:{' '}
            <strong className="text-ink-2 num font-medium">
              {report.baseWeight} / {report.weightUp} / {report.weightDown}
            </strong>
            ) serta simulasi What-If interaktif tanpa mengubah basis data.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWeights({ ...defaultMap, [report.targetCode]: report.weightUp })}
            className="btn btn--quiet btn--sm"
          >
            Skenario naik ({report.targetCode}={report.weightUp})
          </button>
          <button
            type="button"
            onClick={() => setWeights({ ...defaultMap, [report.targetCode]: report.weightDown })}
            className="btn btn--apricot btn--sm"
          >
            Skenario turun ({report.targetCode}={report.weightDown})
          </button>
          <button
            type="button"
            onClick={() => setWeights({ ...defaultMap })}
            className="btn btn--quiet btn--sm"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset slider
          </button>
          {canWrite ? (
            <Link href="/kriteria" className="btn btn--quiet btn--sm">
              Ubah permanen
            </Link>
          ) : null}
        </div>
      </div>

      {/* Official 3-Scenario Summary Strip */}
      <section className="tally-strip" aria-label="Ringkasan 3 skenario sensitivitas resmi">
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">
              Skenario awal ({report.targetCode} = {report.baseWeight})
            </span>
            <Trophy className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val">{report.baseWinner?.name ?? '-'}</strong>
          <span className="tally-sub num">
            Skor {report.baseWinner ? formatIdNumber(report.baseWinner.score, 6) : '-'}
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">
              Bobot naik ({report.targetCode} = {report.weightUp})
            </span>
            {report.isUpStable ? (
              <ShieldCheck className="w-4 h-4 text-emerald" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-muted" aria-hidden="true" />
            )}
          </div>
          <strong className="tally-val">{report.upWinner?.name ?? '-'}</strong>
          <span className={`tally-sub num ${report.isUpStable ? 'text-emerald' : 'text-ink-2'}`}>
            {report.isUpStable ? 'Stabil' : 'Berubah'} (
            {report.upWinner ? formatIdNumber(report.upWinner.score, 6) : '-'})
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">
              Bobot turun ({report.targetCode} = {report.weightDown})
            </span>
            {report.isDownStable ? (
              <ShieldCheck className="w-4 h-4 text-emerald" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-muted" aria-hidden="true" />
            )}
          </div>
          <strong className="tally-val">{report.downWinner?.name ?? '-'}</strong>
          <span className={`tally-sub num ${report.isDownStable ? 'text-emerald' : 'text-ink-2'}`}>
            {report.isDownStable ? 'Stabil' : 'Peringkat #1 bergeser'} (
            {report.downWinner ? formatIdNumber(report.downWinner.score, 6) : '-'})
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Pemenang simulasi lokal</span>
            <Sliders className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <strong className="tally-val">{sim.sorted[0]?.alternative.name ?? '-'}</strong>
          <span className={`tally-sub num ${topChanged ? 'text-ink font-medium' : 'text-emerald'}`}>
            {topChanged ? 'Berbeda dari baseline' : 'Sama dengan baseline'} (
            {sim.sorted[0] ? formatIdNumber(sim.sorted[0].score, 6) : '-'})
          </span>
        </div>
      </section>

      {/* Interactive Local What-If Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 pane-slate p-lg stack-md">
          <div className="flex items-center justify-between gap-2 hairline-b pb-3">
            <div>
              <h2>Simulator Bobot What-If</h2>
              <p className="text-xs text-muted mt-0.5">
                Geser slider untuk menguji prioritas bobot secara real-time.
              </p>
            </div>
            <span className="tag tag--blue num">Σ w&apos; = {sim.weightSum}</span>
          </div>

          <div className="stack-sm">
            {criteria.map((c, i) => (
              <div key={c.id} className="pane-subtle p-sm stack-2xs">
                <div className="flex items-center justify-between text-xs gap-2">
                  <label htmlFor={`sl-${c.id}`} className="inline-flex items-center gap-2 font-medium text-ink">
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 99,
                        background: CRIT_VARS[i % CRIT_VARS.length],
                        display: 'inline-block',
                      }}
                    />
                    <span>{c.code}</span>
                    <span className={`tag ${c.type === 'Cost' ? 'tag--rose' : 'tag--emerald'}`}>
                      {c.type}
                    </span>
                  </label>
                  <span className="num text-ink-2">
                    w&apos; = <strong className="text-ink">{weights[c.code] ?? c.weight}</strong> (
                    <strong className="text-accent">
                      {formatIdNumber((sim.normalizedWeights[i] ?? 0) * 100, 1)}%
                    </strong>
                    )
                  </span>
                </div>
                <input
                  id={`sl-${c.id}`}
                  type="range"
                  min="10"
                  max="180"
                  step="5"
                  value={weights[c.code] ?? c.weight}
                  onChange={(e) => setWeights({ ...weights, [c.code]: Number(e.target.value) })}
                  className="dusk-range"
                />
              </div>
            ))}
          </div>

          <div className={topChanged ? 'pane-danger p-sm' : 'pane-info p-sm'}>
            <p className={`text-xs ${topChanged ? 'text-error font-medium' : 'text-ink-2'}`}>
              {topChanged && sim.sorted[0]
                ? `Pergeseran rekomendasi: ${sim.sorted[0].alternative.name} naik ke peringkat #1 dengan skor ${formatIdNumber(sim.sorted[0].score, 6)}.`
                : `Rekomendasi puncak tetap stabil pada ${sim.sorted[0]?.alternative.name ?? '-'} (${sim.sorted[0] ? formatIdNumber(sim.sorted[0].score, 6) : '-'}).`}
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 pane-glass overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank Simulasi</th>
                <th>Sistem ERP</th>
                <th className="text-right">Rank Awal</th>
                <th className="text-right">Pergeseran</th>
                <th className="text-right">Skor Simulasi</th>
              </tr>
            </thead>
            <tbody>
              {sim.sorted.map((r) => {
                const prev = baseRankById.get(r.alternative.id) ?? r.rank;
                const delta = prev - r.rank;
                return (
                  <tr
                    key={r.alternative.id}
                    className={r.rank === 1 && topChanged ? 'is-highlight' : undefined}
                  >
                    <td>
                      <span className={rankMedalClass(r.rank)}>{r.rank}</span>
                    </td>
                    <td>
                      <Link href={`/alternatif/${r.alternative.id}`} className="row-title-btn">
                        <span className="code-badge mr-2">{r.alternative.code}</span>
                        {r.alternative.name}
                      </Link>
                    </td>
                    <td className="num text-right text-muted">#{prev}</td>
                    <td className="text-right">
                      {delta > 0 ? (
                        <span className="tag tag--emerald num">
                          <ArrowUp className="w-3 h-3" aria-hidden="true" /> +{delta}
                        </span>
                      ) : delta < 0 ? (
                        <span className="tag tag--rose num">
                          <ArrowDown className="w-3 h-3" aria-hidden="true" /> {delta}
                        </span>
                      ) : (
                        <span className="tag num text-muted">
                          <Minus className="w-3 h-3" aria-hidden="true" /> Tetap
                        </span>
                      )}
                    </td>
                    <td className="num text-right font-medium text-accent">
                      {formatIdNumber(r.score, 6)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* Official 3-Scenario Comparison Table (Excel 1:1) */}
      <section className="pane-glass overflow-hidden">
        <div
          className="p-lg hairline-b flex flex-wrap items-center justify-between gap-2"
          style={{ background: 'var(--color-surface-subtle)' }}
        >
          <div>
            <h2>Tabel Resmi Uji Sensitivitas 3 Skenario ({report.targetCode})</h2>
            <p className="text-xs text-muted mt-0.5">
              Perbandingan 1:1 terhadap sheet Sensitivitas pada buku kerja Excel.
            </p>
          </div>
          <span className="tag tag--blue num">
            {report.baseWeight} ke {report.weightUp} / {report.weightDown}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="sticky-col">Alternatif</th>
                <th className="text-right">Rank Awal ({report.baseWeight})</th>
                <th className="text-right">Skor Awal</th>
                <th className="text-right">Rank Naik ({report.weightUp})</th>
                <th className="text-right">Δ Naik</th>
                <th className="text-right">Rank Turun ({report.weightDown})</th>
                <th className="text-right">Δ Turun</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => (
                <tr
                  key={r.alternativeId}
                  className={
                    r.downRank === 1 && !report.isDownStable ? 'is-highlight' : undefined
                  }
                >
                  <td className="sticky-col whitespace-nowrap font-medium">
                    <span className="code-badge mr-2">{r.code}</span>
                    {r.name}
                  </td>
                  <td className="num text-right">#{r.baseRank}</td>
                  <td className="num text-right text-ink-2">
                    {formatIdNumber(r.baseScore, 6)}
                  </td>
                  <td className="num text-right">#{r.upRank}</td>
                  <td className="text-right">
                    <span
                      className={`tag num ${
                        r.upDelta > 0
                          ? 'tag--emerald'
                          : r.upDelta < 0
                            ? 'tag--rose'
                            : 'text-muted'
                      }`}
                    >
                      {r.upDelta > 0 ? `+${r.upDelta}` : r.upDelta}
                    </span>
                  </td>
                  <td className="num text-right font-medium">#{r.downRank}</td>
                  <td className="text-right">
                    <span
                      className={`tag num ${
                        r.downDelta > 0
                          ? 'tag--emerald'
                          : r.downDelta < 0
                            ? 'tag--rose'
                            : 'text-muted'
                      }`}
                    >
                      {r.downDelta > 0 ? `+${r.downDelta}` : r.downDelta}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
