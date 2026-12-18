'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, FileClock, RotateCcw } from 'lucide-react';
import type { EvaluationPeriod } from '@/lib/types';

interface PeriodBannerProps {
  period: EvaluationPeriod;
  activePeriod: EvaluationPeriod;
}

export function PeriodBanner({ period, activePeriod }: PeriodBannerProps) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  if (period.status === 'active') return null;

  const isClosed = period.status === 'closed';

  async function backToActive() {
    setSwitching(true);
    try {
      await fetch('/api/periods/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodId: activePeriod.id }),
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div
      role="status"
      className={`archive-bar ${isClosed ? '' : 'archive-bar--draft'}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
        <span className={`tag ${isClosed ? 'tag--amber' : ''}`}>
          {isClosed ? (
            <Archive className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <FileClock className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isClosed ? 'Mode Arsip (Hanya Baca)' : 'Mode Draf'}
        </span>
        <span>
          {isClosed
            ? `Meninjau arsip ${period.code} (${period.name}). Perubahan data dikunci agar riwayat tetap utuh.`
            : `Meninjau draf ${period.code} (${period.name}). Belum menjadi periode aktif utama.`}
        </span>
      </div>
      <button
        type="button"
        disabled={switching}
        onClick={backToActive}
        className="btn btn--quiet btn--sm"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{switching ? 'Mengalihkan...' : `Kembali ke ${activePeriod.code}`}</span>
      </button>
    </div>
  );
}
