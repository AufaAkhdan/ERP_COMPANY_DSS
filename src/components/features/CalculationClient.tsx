'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileSpreadsheet, Grid3x3, Sigma, Table2 } from 'lucide-react';
import { formatIdNumber } from '@/lib/smart-engine';
import type { SmartResult } from '@/lib/types';

type CalcStage = 'matriks' | 'utility' | 'ranking';

interface CalculationClientProps {
  smart: SmartResult;
  stage: CalcStage;
}

function rankMedalClass(rank: number): string {
  if (rank === 1) return 'rank-medal rank-medal--1';
  if (rank === 2) return 'rank-medal rank-medal--2';
  if (rank === 3) return 'rank-medal rank-medal--3';
  return 'rank-medal';
}

const STAGES: Array<{
  key: CalcStage;
  label: string;
  formulaTitle: string;
  formula: string;
  icon: typeof Table2;
}> = [
  {
    key: 'matriks',
    label: '1. Matriks Keputusan X',
    formulaTitle: 'Langkah 4: Matriks Nilai Kriteria dan Batas Cmin / Cmax',
    formula:
      'Menampilkan nilai kuantitatif tiap alternatif pada kriteria C1 sampai C5+ beserta batas minimum (Cmin) dan maksimum (Cmax) per kolom. Angka hijau menandakan nilai paling optimal pada kriteria tersebut.',
    icon: Table2,
  },
  {
    key: 'utility',
    label: '2. Normalisasi Utilitas u(ai)',
    formulaTitle: 'Langkah 5: Fungsi Utilitas Linier Cost dan Benefit',
    formula:
      'Cost: uᵢⱼ = (Cmax - xᵢⱼ) / (Cmax - Cmin), Benefit: uᵢⱼ = (xᵢⱼ - Cmin) / (Cmax - Cmin). Seluruh nilai terpetakan ke skala seragam 0,0000 hingga 1,0000.',
    icon: Grid3x3,
  },
  {
    key: 'ranking',
    label: '3. Nilai Akhir & Peringkat',
    formulaTitle: 'Langkah 6 sampai 7: Agregasi Bobot Ternormalisasi u(ai) = Σ (wⱼ × uᵢⱼ)',
    formula:
      'Setiap utilitas dikalikan bobot ternormalisasi wⱼ (Σ wⱼ = 1), dijumlahkan hingga 6 desimal, lalu diurutkan dari skor tertinggi ke terendah.',
    icon: Sigma,
  },
];

export function CalculationClient({ smart, stage }: CalculationClientProps) {
  const router = useRouter();
  const currentMeta = STAGES.find((s) => s.key === stage) || STAGES[0];
  const displayRows = stage === 'ranking' ? smart.sorted : smart.rows;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Rincian Perhitungan Metode SMART</h1>
          <p className="text-sm text-muted">
            Audit matematis langkah 4 sampai 7: matriks keputusan, normalisasi utilitas Cost dan Benefit, hingga perkalian bobot ternormalisasi.
          </p>
        </div>
        <a href="/api/export?format=xlsx" className="btn btn--quiet">
          <FileSpreadsheet className="w-4 h-4 text-accent" aria-hidden="true" /> Unduh Excel berumus
        </a>
      </div>

      {/* Stage Switcher Tabs synced with URL ?tahap= */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ruled-tabs" role="tablist" aria-label="Tahap perhitungan SMART">
          {STAGES.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={stage === s.key}
                onClick={() => router.push(`/perhitungan?tahap=${s.key}`)}
                className="ruled-tab"
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Formula Explanation Banner */}
      <div className="pane-info p-md stack-3xs">
        <strong className="text-xs font-medium text-accent">{currentMeta.formulaTitle}</strong>
        <p className="text-xs text-ink-2 leading-relaxed">{currentMeta.formula}</p>
      </div>

      <section className="pane-glass overflow-x-auto" role="tabpanel">
        <table className="data-table">
          <thead>
            <tr>
              <th className="sticky-col">Alternatif</th>
              {smart.criteria.map((c, j) => (
                <th key={c.id} className="text-right">
                  <div className="inline-flex flex-col items-end gap-0.5">
                    <span>{c.code}</span>
                    <span className="text-[10px] font-medium normal-case text-muted">
                      {stage === 'ranking'
                        ? `w = ${formatIdNumber(smart.normalizedWeights[j] ?? 0, 3)}`
                        : c.type}
                    </span>
                  </div>
                </th>
              ))}
              {stage === 'ranking' ? (
                <>
                  <th className="text-right">Skor u(ai)</th>
                  <th className="text-center">Rank</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {stage === 'ranking' ? (
              <tr style={{ background: 'var(--color-surface-subtle)' }}>
                <td className="sticky-col text-xs font-medium text-accent">
                  Bobot ternormalisasi wⱼ
                </td>
                {smart.criteria.map((c, j) => (
                  <td key={c.id} className="num text-right text-xs font-medium text-accent">
                    {formatIdNumber(smart.normalizedWeights[j] ?? 0, 4)}
                  </td>
                ))}
                <td className="num text-right text-xs font-medium text-emerald">1,000000</td>
                <td />
              </tr>
            ) : null}

            {displayRows.map((r) => (
              <tr
                key={r.alternative.id}
                className={stage === 'ranking' && r.rank === 1 ? 'is-highlight' : undefined}
              >
                <td className="sticky-col whitespace-nowrap">
                  <Link href={`/alternatif/${r.alternative.id}`} className="row-title-btn">
                    <span className="code-badge mr-2">{r.alternative.code}</span>
                    {r.alternative.name}
                  </Link>
                </td>
                {smart.criteria.map((c, j) => {
                  if (stage === 'matriks') {
                    const raw = r.values[j] ?? 0;
                    const best =
                      c.type === 'Cost'
                        ? Math.abs(raw - (smart.mins[j] ?? 0)) < 1e-9
                        : Math.abs(raw - (smart.maxs[j] ?? 0)) < 1e-9;
                    const formatted = formatIdNumber(
                      raw,
                      c.code === 'C1' ? 2 : c.code === 'C5' ? 0 : 1,
                    );
                    return (
                      <td
                        key={c.id}
                        className={`num text-right ${best ? 'font-medium text-emerald' : ''}`}
                      >
                        {formatted}
                      </td>
                    );
                  }

                  if (stage === 'utility') {
                    const u = r.utilities[j] ?? 0;
                    const mixPct = Math.round((0.06 + u * 0.24) * 100);
                    return (
                      <td key={c.id} className="num text-right">
                        <span
                          className="inline-block rounded-md px-2 py-1 text-xs font-medium"
                          style={{
                            minWidth: 68,
                            background: `color-mix(in oklab, var(--color-accent) ${mixPct}%, transparent)`,
                            border:
                              u >= 0.999
                                ? '1px solid var(--color-accent-line)'
                                : '1px solid transparent',
                          }}
                        >
                          {formatIdNumber(u, 4)}
                        </span>
                      </td>
                    );
                  }

                  return (
                    <td key={c.id} className="num text-right text-ink-2">
                      {formatIdNumber(r.weighted[j] ?? 0, 4)}
                    </td>
                  );
                })}
                {stage === 'ranking' ? (
                  <>
                    <td className="num text-right font-medium text-accent">
                      {formatIdNumber(r.score, 6)}
                    </td>
                    <td className="text-center">
                      <span className={rankMedalClass(r.rank)}>{r.rank}</span>
                    </td>
                  </>
                ) : null}
              </tr>
            ))}

            {stage === 'matriks' && smart.rows.length > 0 ? (
              <>
                <tr style={{ background: 'var(--color-surface-subtle)' }}>
                  <td className="sticky-col font-medium text-accent">
                    Cmin <span className="text-xs font-normal text-muted">(=MIN kolom)</span>
                  </td>
                  {smart.mins.map((m, j) => {
                    const c = smart.criteria[j];
                    return (
                      <td key={c.id} className="num text-right font-medium text-accent">
                        {formatIdNumber(m, c.code === 'C1' ? 2 : c.code === 'C5' ? 0 : 1)}
                      </td>
                    );
                  })}
                </tr>
                <tr style={{ background: 'var(--color-surface-subtle)' }}>
                  <td className="sticky-col font-medium text-apricot">
                    Cmax <span className="text-xs font-normal text-muted">(=MAX kolom)</span>
                  </td>
                  {smart.maxs.map((m, j) => {
                    const c = smart.criteria[j];
                    return (
                      <td key={c.id} className="num text-right font-medium text-apricot">
                        {formatIdNumber(m, c.code === 'C1' ? 2 : c.code === 'C5' ? 0 : 1)}
                      </td>
                    );
                  })}
                </tr>
              </>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
