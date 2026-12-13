'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Coins,
  ExternalLink,
  Link2,
  Star,
} from 'lucide-react';
import { formatIdInt, formatIdNumber } from '@/lib/smart-engine';
import type { SmartResult, SmartRow } from '@/lib/types';

interface AlternativeDetailClientProps {
  smart: SmartResult;
  primary: SmartRow;
  comparator: SmartRow | null;
}

function rankMedalClass(rank: number): string {
  if (rank === 1) return 'rank-medal rank-medal--1';
  if (rank === 2) return 'rank-medal rank-medal--2';
  if (rank === 3) return 'rank-medal rank-medal--3';
  return 'rank-medal';
}

export function AlternativeDetailClient({
  smart,
  primary,
  comparator,
}: AlternativeDetailClientProps) {
  const router = useRouter();
  const a = primary;
  const b = comparator;
  const scoreDiff = b ? a.score - b.score : 0;

  function formatCriterionVal(code: string, val: number): string {
    if (code === 'C1') return `Rp ${formatIdNumber(val, 2)} jt`;
    if (code === 'C2') return `${formatIdNumber(val, 1)} bln`;
    if (code === 'C5') return formatIdNumber(val, 0);
    return formatIdNumber(val, 1);
  }

  return (
    <div className="stack-lg">
      {/* Top Profile Banner */}
      <section className="pane-glass p-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="stack-xs">
            <nav aria-label="Breadcrumb" className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Link href="/alternatif" className="link-inline inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Daftar Alternatif
              </Link>
              <span>/</span>
              <span className="code-badge">{a.alternative.code}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-3 mt-1">
              <span className={rankMedalClass(a.rank)} style={{ width: 34, height: 34, fontSize: 13 }}>
                #{a.rank}
              </span>
              <h1>{a.alternative.name}</h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="tag tag--blue">{a.pricingModel}</span>
              <span className={`tag ${a.meetsMinReviews ? 'tag--emerald' : 'tag--danger'}`}>
                {formatIdInt(a.alternative.reviewCount)} ulasan Capterra (
                {a.meetsMinReviews ? 'Memenuhi' : 'Di bawah batas'})
              </span>
            </div>

            <p className="text-sm text-muted pt-1">{a.alternative.notes}</p>
          </div>

          <div className="pharmacy-label text-right shrink-0" style={{ minWidth: 210 }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted">
                Peringkat #{a.rank} dari {smart.rows.length}
              </span>
              {a.rank === 1 ? (
                <span className="stamp">Peringkat 1</span>
              ) : a.rank <= 3 ? (
                <span className="stamp stamp--muted">Peringkat {a.rank}</span>
              ) : null}
            </div>
            <strong className="num stat-score stat-score--xl text-accent mt-1 block">
              {formatIdNumber(a.score, 6)}
            </strong>
            <div className="pharmacy-stub">
              <span>Skor akhir u(aᵢ)</span>
              <span>{a.alternative.code}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Ruled Audit Tally Strip */}
      <section className="tally-strip" aria-label="Ringkasan audit alternatif">
        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Biaya tahunan (C1)</span>
            <Coins className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">Rp {formatIdNumber(a.values[0] ?? 0, 2)} jt</strong>
          <span className="tally-sub num">
            {smart.assumptions.users} user, kurs Rp {formatIdInt(smart.assumptions.kurs)}
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Durasi implementasi (C2)</span>
            <Clock className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <strong className="tally-val num">
            {formatIdNumber(a.alternative.implMinMonths, 0)} sampai{' '}
            {formatIdNumber(a.alternative.implMaxMonths, 0)} bln
          </strong>
          <span className="tally-sub num">
            Titik tengah {formatIdNumber(a.values[1] ?? 0, 1)} bulan
          </span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Rating Capterra (C3 & C4)</span>
            <Star className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <strong className="tally-val num">
            {formatIdNumber(a.alternative.easeOfUse, 1)} /{' '}
            {formatIdNumber(a.alternative.customerService, 1)}
          </strong>
          <span className="tally-sub">Ease of Use & Customer Service</span>
        </div>

        <div className="tally-cell">
          <div className="tally-head">
            <span className="tally-label">Referensi audit sumber</span>
            <Link2 className="w-4 h-4 text-muted" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {a.alternative.capterraUrl ? (
              <a
                href={a.alternative.capterraUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--quiet btn--sm"
              >
                Capterra <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ) : null}
            {a.alternative.pricingUrl ? (
              <a
                href={a.alternative.pricingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--quiet btn--sm"
              >
                Sumber harga <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>
          <span className="tally-sub num">Skalabilitas indeks {a.alternative.companySizeIndex}/5</span>
        </div>
      </section>

      {/* Head-to-Head Comparison (URL synced ?banding=) */}
      {b ? (
        <section className="pane-glass overflow-hidden">
          <div
            className="p-lg hairline-b flex flex-wrap items-end justify-between gap-4"
            style={{ background: 'var(--color-surface-subtle)' }}
          >
            <div className="stack-2xs">
              <h2>Perbandingan Langsung Antar Sistem ERP</h2>
              <p className="text-xs text-muted mt-0.5">
                Perbandingan head-to-head selisih skor akhir u(aᵢ) terhadap <strong>{b.alternative.name}</strong>:{' '}
                <span className={`tag num ${scoreDiff >= 0 ? 'tag--emerald' : 'tag--amber'}`}>
                  {scoreDiff >= 0 ? '+' : ''}
                  {formatIdNumber(scoreDiff, 6)}
                </span>
              </p>
            </div>
            <div style={{ minWidth: 268 }}>
              <label htmlFor="compare-select" className="field-label">
                Pilih sistem pembanding
              </label>
              <select
                id="compare-select"
                value={b.alternative.id}
                onChange={(e) =>
                  router.push(`/alternatif/${a.alternative.id}?banding=${e.target.value}`)
                }
                className="inp"
              >
                {smart.sorted
                  .filter((x) => x.alternative.id !== a.alternative.id)
                  .map((x) => (
                    <option key={x.alternative.id} value={x.alternative.id}>
                      #{x.rank} {x.alternative.name} ({formatIdNumber(x.score, 4)})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kriteria</th>
                  <th>Tipe</th>
                  <th className="text-right">{a.alternative.name}</th>
                  <th className="text-right">{b.alternative.name}</th>
                  <th>Perbandingan utilitas (0 sampai 1)</th>
                  <th className="text-right">Keunggulan</th>
                </tr>
              </thead>
              <tbody>
                {smart.criteria.map((c, j) => {
                  const uA = a.utilities[j] ?? 0;
                  const uB = b.utilities[j] ?? 0;
                  const deltaU = uA - uB;
                  const winTag =
                    Math.abs(deltaU) < 0.0001
                      ? { text: 'Imbang', cls: 'tag' }
                      : deltaU > 0
                        ? { text: `${a.alternative.code} unggul`, cls: 'tag tag--emerald' }
                        : { text: `${b.alternative.code} unggul`, cls: 'tag tag--amber' };
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="code-badge">{c.code}</span>
                          <span className="font-medium">{c.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`tag ${c.type === 'Cost' ? 'tag--rose' : 'tag--emerald'}`}>
                          {c.type}
                        </span>
                      </td>
                      <td className="num text-right font-medium">
                        {formatCriterionVal(c.code, a.values[j] ?? 0)}
                      </td>
                      <td className="num text-right text-ink-2">
                        {formatCriterionVal(c.code, b.values[j] ?? 0)}
                      </td>
                      <td style={{ minWidth: 210 }}>
                        <div className="stack-3xs text-xs num">
                          <div className="flex items-center gap-2">
                            <span className="w-8 font-medium text-accent">
                              {a.alternative.code}
                            </span>
                            <div
                              style={{
                                flex: 1,
                                height: 6,
                                borderRadius: 99,
                                background: 'var(--color-rule)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.round(uA * 100)}%`,
                                  height: '100%',
                                  background: 'var(--color-accent)',
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                            <span className="w-12 text-right font-medium">
                              {formatIdNumber(uA, 3)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-8 font-medium text-amber">
                              {b.alternative.code}
                            </span>
                            <div
                              style={{
                                flex: 1,
                                height: 6,
                                borderRadius: 99,
                                background: 'var(--color-rule)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.round(uB * 100)}%`,
                                  height: '100%',
                                  background: 'var(--color-accent-2)',
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                            <span className="w-12 text-right text-muted">
                              {formatIdNumber(uB, 3)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="text-right">
                        <span className={winTag.cls}>{winTag.text}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
