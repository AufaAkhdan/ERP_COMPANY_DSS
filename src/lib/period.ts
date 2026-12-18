import { cookies } from 'next/headers';
import { getSpkData, listPeriods } from './db';
import type { Alternative, Assumptions, Criterion, EvaluationPeriod } from './types';

export const PERIOD_COOKIE_NAME = 'spk_period_id';

export async function getSelectedPeriodIdFromCookies(): Promise<number | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PERIOD_COOKIE_NAME)?.value;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function resolvePeriodContext(requestedPeriodId?: number | null): Promise<{
  period: EvaluationPeriod;
  activePeriod: EvaluationPeriod;
  periods: EvaluationPeriod[];
  isReadOnly: boolean;
}> {
  const periods = await listPeriods();
  const activePeriod = periods.find((p) => p.status === 'active') || periods[0];
  if (!activePeriod) {
    throw new Error('Tidak ada periode evaluasi yang tersedia.');
  }

  const candidateId =
    requestedPeriodId && Number.isInteger(requestedPeriodId) && requestedPeriodId > 0
      ? requestedPeriodId
      : await getSelectedPeriodIdFromCookies();

  const period = (candidateId ? periods.find((p) => p.id === candidateId) : null) || activePeriod;

  return {
    period,
    activePeriod,
    periods,
    isReadOnly: period.status === 'closed',
  };
}

export async function getSelectedSpkContext(requestedPeriodId?: number | null): Promise<{
  period: EvaluationPeriod;
  activePeriod: EvaluationPeriod;
  periods: EvaluationPeriod[];
  isReadOnly: boolean;
  alternatives: Alternative[];
  criteria: Criterion[];
  assumptions: Assumptions;
}> {
  const ctx = await resolvePeriodContext(requestedPeriodId);
  const spk = await getSpkData(ctx.period.id);
  return {
    ...ctx,
    alternatives: spk.alternatives,
    criteria: spk.criteria,
    assumptions: spk.assumptions,
  };
}

export function formatPeriodRange(startDate: string, endDate: string): string {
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
