import type {
  Alternative,
  Assumptions,
  Criterion,
  SensitivityReport,
  SmartResult,
  SmartRow,
} from './types';

export function computeAnnualCostMillions(
  alt: Pick<Alternative, 'pricePerUser' | 'platformFeeMonthly' | 'fixedFeeYearly'>,
  users: number,
  kurs: number,
): number {
  const annualUsd =
    alt.pricePerUser * users * 12 +
    alt.platformFeeMonthly * 12 +
    alt.fixedFeeYearly;
  return (annualUsd * kurs) / 1_000_000;
}

export function computeImplMidpoint(
  alt: Pick<Alternative, 'implMinMonths' | 'implMaxMonths'>,
): number {
  return (alt.implMinMonths + alt.implMaxMonths) / 2;
}

export function getPricingModel(
  alt: Pick<Alternative, 'pricePerUser' | 'platformFeeMonthly' | 'fixedFeeYearly'>,
): SmartRow['pricingModel'] {
  if (alt.pricePerUser === 0 && alt.platformFeeMonthly === 0 && alt.fixedFeeYearly === 0) {
    return 'Open source';
  }
  if (alt.fixedFeeYearly > 0 && alt.pricePerUser === 0) {
    return 'Flat tahunan';
  }
  if (alt.platformFeeMonthly > 0) {
    return 'Platform + user';
  }
  return 'Per user';
}

export function getCriterionValue(
  alt: Alternative,
  criterion: Criterion,
  assumptions: Assumptions,
): number {
  const code = criterion.code.toUpperCase();
  if (code === 'C1') return computeAnnualCostMillions(alt, assumptions.users, assumptions.kurs);
  if (code === 'C2') return computeImplMidpoint(alt);
  if (code === 'C3') return alt.easeOfUse;
  if (code === 'C4') return alt.customerService;
  if (code === 'C5') return alt.companySizeIndex;
  return alt.extraScores?.[criterion.id] ?? 0;
}

export function computeSmart(
  alternatives: Alternative[],
  criteria: Criterion[],
  assumptions: Assumptions,
  weightOverrides?: Record<string, number>,
): SmartResult {
  const orderedCriteria = [...criteria].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id - b.id,
  );
  const effectiveWeights = orderedCriteria.map((c) => {
    const override = weightOverrides?.[c.code];
    return typeof override === 'number' && Number.isFinite(override) && override >= 0
      ? override
      : c.weight;
  });

  const weightSum = effectiveWeights.reduce((acc, w) => acc + w, 0);
  const normalizedWeights =
    weightSum > 0
      ? effectiveWeights.map((w) => w / weightSum)
      : orderedCriteria.map(() => 0);

  if (alternatives.length === 0 || orderedCriteria.length === 0) {
    return {
      criteria: orderedCriteria,
      assumptions,
      weightSum,
      normalizedWeights,
      mins: orderedCriteria.map(() => 0),
      maxs: orderedCriteria.map(() => 0),
      rows: [],
      sorted: [],
      qualifiedCount: 0,
    };
  }

  const rawMatrix = alternatives.map((alt) => ({
    alt,
    values: orderedCriteria.map((c) => getCriterionValue(alt, c, assumptions)),
  }));

  const mins = orderedCriteria.map((_, j) =>
    Math.min(...rawMatrix.map((row) => row.values[j])),
  );
  const maxs = orderedCriteria.map((_, j) =>
    Math.max(...rawMatrix.map((row) => row.values[j])),
  );

  const computed: SmartRow[] = rawMatrix.map(({ alt, values }) => {
    const utilities = orderedCriteria.map((c, j) => {
      const span = maxs[j] - mins[j];
      if (span === 0) return 1;
      return c.type === 'Cost'
        ? (maxs[j] - values[j]) / span
        : (values[j] - mins[j]) / span;
    });
    const weighted = utilities.map((u, j) => u * normalizedWeights[j]);
    const rawTotal = weighted.reduce((acc, val) => acc + val, 0);
    const score = Math.round(rawTotal * 1_000_000) / 1_000_000;

    const topContributors = orderedCriteria
      .map((c, j) => ({
        code: c.code,
        name: c.name,
        contribution: weighted[j],
      }))
      .sort((a, b) => b.contribution - a.contribution)
      .slice(0, 2);

    return {
      alternative: alt,
      pricingModel: getPricingModel(alt),
      meetsMinReviews: alt.reviewCount >= assumptions.minReviews,
      values,
      utilities,
      weighted,
      score,
      rank: 1,
      order: 1,
      topContributors,
    };
  });

  // Tie-break deterministic: score desc, then code numeric/id asc (1:1 Excel)
  const sorted = [...computed].sort(
    (a, b) => b.score - a.score || a.alternative.id - b.alternative.id,
  );
  sorted.forEach((row, idx) => {
    const firstSame = sorted.findIndex((item) => item.score === row.score);
    row.rank = firstSame + 1;
    row.order = idx + 1;
  });

  const byId = new Map(sorted.map((r) => [r.alternative.id, r]));
  const rows = alternatives.map((alt) => byId.get(alt.id)!);
  const qualifiedCount = rows.filter((r) => r.meetsMinReviews).length;

  return {
    criteria: orderedCriteria,
    assumptions,
    weightSum,
    normalizedWeights,
    mins,
    maxs,
    rows,
    sorted,
    qualifiedCount,
  };
}

export function computeSensitivity(
  alternatives: Alternative[],
  criteria: Criterion[],
  assumptions: Assumptions,
): SensitivityReport {
  const target =
    criteria.find((c) => c.code.toUpperCase() === assumptions.sensTargetCode.toUpperCase()) ||
    criteria[0];

  const base = computeSmart(alternatives, criteria, assumptions);
  const targetCode = target ? target.code : assumptions.sensTargetCode;
  const targetName = target ? target.name : targetCode;
  const baseWeight = target ? target.weight : 90;

  const up = computeSmart(alternatives, criteria, assumptions, {
    [targetCode]: assumptions.sensWeightUp,
  });
  const down = computeSmart(alternatives, criteria, assumptions, {
    [targetCode]: assumptions.sensWeightDown,
  });

  const upById = new Map(up.sorted.map((r) => [r.alternative.id, r]));
  const downById = new Map(down.sorted.map((r) => [r.alternative.id, r]));

  const rows = base.sorted.map((r) => {
    const u = upById.get(r.alternative.id)!;
    const d = downById.get(r.alternative.id)!;
    return {
      alternativeId: r.alternative.id,
      code: r.alternative.code,
      name: r.alternative.name,
      baseRank: r.rank,
      baseScore: r.score,
      upRank: u.rank,
      upScore: u.score,
      upDelta: r.rank - u.rank,
      downRank: d.rank,
      downScore: d.score,
      downDelta: r.rank - d.rank,
    };
  });

  const pickWinner = (res: SmartResult) => {
    const w = res.sorted[0];
    return w
      ? { id: w.alternative.id, code: w.alternative.code, name: w.alternative.name, score: w.score }
      : null;
  };

  const baseWinner = pickWinner(base);
  const upWinner = pickWinner(up);
  const downWinner = pickWinner(down);

  return {
    targetCode,
    targetName,
    baseWeight,
    weightUp: assumptions.sensWeightUp,
    weightDown: assumptions.sensWeightDown,
    baseWinner,
    upWinner,
    downWinner,
    isUpStable: Boolean(baseWinner && upWinner && baseWinner.id === upWinner.id),
    isDownStable: Boolean(baseWinner && downWinner && baseWinner.id === downWinner.id),
    rows,
  };
}

export function formatIdNumber(val: number, decimals = 2): string {
  return Number(val).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatIdInt(val: number): string {
  return Number(val).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}
