import type {
  DataQualityIssue,
  FinancialSummaryMetrics,
  FinancialUnit,
  FinancialYearCoverage,
  FinancialYearSeriesPoint,
  ProcessedFilingRecord,
  RawAccountsFiling,
} from './types';
import { normalizeAccountsValues, scaleDecimalByPowerOfTen } from './units';

function roundToTwoDecimals(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export interface BuildFinancialSeriesOptions {
  coverage: FinancialYearCoverage[];
  records: ProcessedFilingRecord[];
  issues: DataQualityIssue[];
  simulateUnitMismatchAsCrores?: boolean;
}

/**
 * Builds the chronological financial-year series from active Accounts filings.
 * Keeps reported values by default; when `simulateUnitMismatchAsCrores` is true,
 * applies a clearly tagged hypothetical crores simulation to flagged unit-mismatch filings.
 */
export function buildFinancialSeries(
  options: BuildFinancialSeriesOptions
): FinancialYearSeriesPoint[] {
  const { coverage, records, issues, simulateUnitMismatchAsCrores = false } = options;

  const unitMismatchOverrideById = new Map<string, FinancialUnit>();
  if (simulateUnitMismatchAsCrores) {
    for (const issue of issues) {
      if (issue.ruleCode === 'SUSPECTED_UNIT_MISMATCH') {
        const candidateUnit = issue.evidence.candidateUnit;
        if (candidateUnit === 'crores' || candidateUnit === 'lakhs' || candidateUnit === 'rupees') {
          for (const id of issue.affectedFilingIds) {
            unitMismatchOverrideById.set(id, candidateUnit);
          }
        }
      }
    }
  }

  const rawPoints: FinancialYearSeriesPoint[] = coverage.map((fy) => {
    if (fy.activeAccountsSourceIndex === null) {
      return {
        financialYear: fy.financialYear,
        startYear: fy.startYear,
        status: 'missing',
        sourceFilingId: null,
        sourceIndex: null,
        rawUnit: null,
        rawRevenue: null,
        rawProfit: null,
        revenueInr: null,
        profitInr: null,
        revenueLakhs: null,
        profitLakhs: null,
        revenueCrores: null,
        profitCrores: null,
        profitMarginPct: null,
        isLoss: null,
        revenueYoYChangePct: null,
        profitYoYChangePct: null,
        isSimulated: false,
        epistemicKind: 'suspected_anomaly',
      };
    }

    const record = records[fy.activeAccountsSourceIndex]!;
    const rawAccounts = record.raw as RawAccountsFiling;
    const overrideUnit = unitMismatchOverrideById.get(record.id);
    const isSimulated = overrideUnit !== undefined && overrideUnit !== rawAccounts.unit;

    const normalized = isSimulated
      ? normalizeAccountsValues(rawAccounts, overrideUnit, 'hypothetical_correction')
      : record.normalizedAccounts ?? normalizeAccountsValues(rawAccounts);

    const revenueInr = normalized.revenue.inr;
    const profitInr = normalized.profit.inr;
    const profitMarginPct =
      revenueInr !== 0 ? roundToTwoDecimals((profitInr / revenueInr) * 100) : null;

    return {
      financialYear: fy.financialYear,
      startYear: fy.startYear,
      status: 'reported',
      sourceFilingId: record.id,
      sourceIndex: record.sourceIndex,
      rawUnit: rawAccounts.unit,
      rawRevenue: rawAccounts.revenue,
      rawProfit: rawAccounts.profit,
      revenueInr,
      profitInr,
      revenueLakhs: normalized.revenue.lakhs,
      profitLakhs: normalized.profit.lakhs,
      revenueCrores: normalized.revenue.crores,
      profitCrores: normalized.profit.crores,
      profitMarginPct,
      isLoss: profitInr < 0,
      revenueYoYChangePct: null,
      profitYoYChangePct: null,
      isSimulated,
      simulationNote: isSimulated
        ? `Hypothetical simulation: ${rawAccounts.revenue} ${rawAccounts.unit} re-interpreted as ${overrideUnit}.`
        : undefined,
      epistemicKind: isSimulated ? 'hypothetical_correction' : 'reported_fact',
    };
  });

  // Compute YoY change strictly against the immediately preceding calendar financial year
  // when that preceding year has reported positive base figures.
  for (let i = 1; i < rawPoints.length; i += 1) {
    const prev = rawPoints[i - 1]!;
    const curr = rawPoints[i]!;

    if (
      curr.status !== 'reported' ||
      prev.status !== 'reported' ||
      curr.startYear !== prev.startYear + 1
    ) {
      continue;
    }

    if (prev.revenueInr !== null && prev.revenueInr > 0 && curr.revenueInr !== null) {
      curr.revenueYoYChangePct = roundToTwoDecimals(
        ((curr.revenueInr - prev.revenueInr) / prev.revenueInr) * 100
      );
    }

    if (prev.profitInr !== null && prev.profitInr > 0 && curr.profitInr !== null) {
      curr.profitYoYChangePct = roundToTwoDecimals(
        ((curr.profitInr - prev.profitInr) / prev.profitInr) * 100
      );
    }
  }

  return rawPoints;
}

export function summarizeFinancials(
  series: FinancialYearSeriesPoint[],
  records: ProcessedFilingRecord[],
  mode: 'reported_default' | 'simulated_s1239_crores'
): FinancialSummaryMetrics {
  const reportedPoints = series.filter((p) => p.status === 'reported');
  const missingFinancialYears = series
    .filter((p) => p.status === 'missing')
    .map((p) => p.financialYear);

  let totalRevenueInr = 0;
  let totalProfitInr = 0;
  let peakRevenueInr: { financialYear: string; amountInr: number } | null = null;
  let lowestProfitInr: { financialYear: string; amountInr: number } | null = null;

  for (const point of reportedPoints) {
    const rev = point.revenueInr ?? 0;
    const prof = point.profitInr ?? 0;
    totalRevenueInr += rev;
    totalProfitInr += prof;

    if (!peakRevenueInr || rev > peakRevenueInr.amountInr) {
      peakRevenueInr = { financialYear: point.financialYear, amountInr: rev };
    }
    if (!lowestProfitInr || prof < lowestProfitInr.amountInr) {
      lowestProfitInr = { financialYear: point.financialYear, amountInr: prof };
    }
  }

  const latest = reportedPoints.length > 0 ? reportedPoints[reportedPoints.length - 1]! : null;

  let totalShareCapitalRaisedInr = 0;
  let totalLoanRegisteredInr = 0;
  let totalLoanRepaidInr = 0;

  for (const record of records) {
    if (record.disposition === 'duplicate') {
      continue;
    }
    if (record.raw.form === 'Incorporation') {
      totalShareCapitalRaisedInr += record.raw.capital_inr;
    } else if (record.raw.form === 'Share allotment') {
      totalShareCapitalRaisedInr += record.raw.raised_inr;
    } else if (record.raw.form === 'Loan registered') {
      totalLoanRegisteredInr += record.raw.amount_inr;
    } else if (record.raw.form === 'Loan repaid') {
      totalLoanRepaidInr += record.raw.amount_inr;
    }
  }

  return {
    epistemicKind:
      mode === 'simulated_s1239_crores' ? 'hypothetical_correction' : 'calculated_metric',
    mode,
    yearsWithAccounts: reportedPoints.length,
    missingFinancialYears,
    totalRevenueInr,
    totalProfitInr,
    totalRevenueLakhs: scaleDecimalByPowerOfTen(totalRevenueInr, -5),
    totalProfitLakhs: scaleDecimalByPowerOfTen(totalProfitInr, -5),
    latestFinancialYear: latest?.financialYear ?? null,
    latestRevenueInr: latest?.revenueInr ?? null,
    latestProfitInr: latest?.profitInr ?? null,
    peakRevenueInr,
    lowestProfitInr,
    overallProfitMarginPct:
      totalRevenueInr > 0
        ? roundToTwoDecimals((totalProfitInr / totalRevenueInr) * 100)
        : null,
    totalShareCapitalRaisedInr,
    totalLoanRegisteredInr,
    totalLoanRepaidInr,
  };
}
