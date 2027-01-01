import {
  formatCompactIndianCurrency,
  formatCrores,
  formatIndianDate,
  formatInr,
  formatLakhs,
  formatRawFinancialValue,
} from '../../domain/formatters';
import type {
  FinancialYearSeriesPoint,
  ProcessedCompanyDataset,
  RawAccountsFiling,
  RawIncorporationFiling,
  RawShareAllotmentFiling,
} from '../../domain/types';

export interface ExecutiveStorySummary {
  companyName: string;
  incorporationDateLabel: string | null;
  incorporationYear: number | null;
  latestFinancialYear: string | null;
  latestPoint: FinancialYearSeriesPoint | null;
  totalEquityRaisedInr: number;
  initialCapitalInr: number | null;
  allotmentRaisedInr: number;
  allotmentSharesCount: number;
  reportedPeriodsCount: number;
  missingFullYears: string[];
  accountsOnlyYears: string[];
  narrativeBlocks: Array<{
    id: string;
    epistemicKind: 'reported_fact' | 'calculated_metric' | 'suspected_anomaly';
    label: string;
    text: string;
  }>;
}

export interface FinancialObservationItem {
  id: string;
  epistemicKind: 'reported_fact' | 'calculated_metric' | 'suspected_anomaly';
  title: string;
  metricValue: string;
  detail: string;
  provenanceIds: string[];
  financialYears: string[];
}

export function deriveExecutiveStory(
  dataset: ProcessedCompanyDataset
): ExecutiveStorySummary {
  const incorporation = dataset.processedFilings.find(
    (r) => r.form === 'Incorporation' && r.disposition === 'active'
  );
  const incRaw = incorporation?.raw as RawIncorporationFiling | undefined;

  const allotments = dataset.processedFilings.filter(
    (r) => r.form === 'Share allotment' && r.disposition === 'active'
  );
  let allotmentRaisedInr = 0;
  let allotmentSharesCount = 0;
  for (const record of allotments) {
    const raw = record.raw as RawShareAllotmentFiling;
    allotmentRaisedInr += raw.raised_inr;
    allotmentSharesCount += raw.shares;
  }

  const reportedPoints = dataset.financialSeries.filter(
    (p) => p.status === 'reported'
  );
  const earliestPoint = reportedPoints[0] ?? null;
  const latestPoint =
    reportedPoints.length > 0 ? reportedPoints[reportedPoints.length - 1]! : null;

  const missingFullYears = dataset.missingFinancialYears
    .filter((g) => g.kind === 'full_year_missing')
    .map((g) => g.financialYear);
  const accountsOnlyYears = dataset.missingFinancialYears
    .filter(
      (g) =>
        g.kind === 'partial_filings_missing' &&
        g.missingForms.includes('Annual return')
    )
    .map((g) => g.financialYear);

  const narrativeBlocks: ExecutiveStorySummary['narrativeBlocks'] = [];

  if (incorporation && incRaw) {
    const latestClause =
      latestPoint && latestPoint.revenueInr !== null && latestPoint.profitInr !== null
        ? ` In the latest reported financial year (FY ${latestPoint.financialYear}, filing ${latestPoint.sourceFilingId}), reported revenue is ${formatRawFinancialValue(latestPoint.rawRevenue!, latestPoint.rawUnit!)} (${formatCompactIndianCurrency(latestPoint.revenueInr)}) with net profit of ${formatRawFinancialValue(latestPoint.rawProfit!, latestPoint.rawUnit!)} (${formatCompactIndianCurrency(latestPoint.profitInr)}).`
        : '';
    narrativeBlocks.push({
      id: 'reported-baseline',
      epistemicKind: 'reported_fact',
      label: 'Reported Facts',
      text: `${dataset.company} was incorporated on ${formatIndianDate(incorporation.filedDate.iso)} with initial capital of ${formatInr(incRaw.capital_inr)}${allotmentRaisedInr > 0 ? `, followed by ${formatInr(allotmentRaisedInr)} raised via ${allotmentSharesCount.toLocaleString('en-IN')} allotted shares` : ''}.${latestClause}`,
    });
  } else if (latestPoint && latestPoint.revenueInr !== null && latestPoint.profitInr !== null) {
    narrativeBlocks.push({
      id: 'reported-baseline',
      epistemicKind: 'reported_fact',
      label: 'Reported Facts',
      text: `For ${dataset.company}, the latest reported financial year is FY ${latestPoint.financialYear} (filing ${latestPoint.sourceFilingId}), with revenue of ${formatRawFinancialValue(latestPoint.rawRevenue!, latestPoint.rawUnit!)} (${formatCompactIndianCurrency(latestPoint.revenueInr)}) and net profit of ${formatRawFinancialValue(latestPoint.rawProfit!, latestPoint.rawUnit!)} (${formatCompactIndianCurrency(latestPoint.profitInr)}).`,
    });
  }

  if (
    earliestPoint &&
    latestPoint &&
    earliestPoint.revenueInr !== null &&
    latestPoint.revenueInr !== null
  ) {
    const lossYears = reportedPoints.filter((p) => p.isLoss);
    const lossSummary =
      lossYears.length > 0
        ? ` Operating losses were recorded in ${lossYears.map((p) => `FY ${p.financialYear} (${formatCompactIndianCurrency(p.profitInr!)})`).join(' and ')}.`
        : '';
    const revisionSummary =
      dataset.revisions.length > 0
        ? ` ${dataset.revisions
            .map(
              (rev) =>
                `FY ${rev.financialYear} figures reflect revised filing ${rev.activeId} (revenue ${formatCompactIndianCurrency((latestRevisionRevenueLakhs(dataset, rev.activeId) ?? 0) * 100_000)}), while original filing ${rev.supersededIds.join(', ')} remains preserved.`
            )
            .join(' ')}`
        : '';

    narrativeBlocks.push({
      id: 'calculated-trajectory',
      epistemicKind: 'calculated_metric',
      label: 'Calculated Observations',
      text: `Across ${reportedPoints.length} reported financial year${reportedPoints.length === 1 ? '' : 's'} from FY ${earliestPoint.financialYear} (${formatCompactIndianCurrency(earliestPoint.revenueInr)}) to FY ${latestPoint.financialYear} (${formatCompactIndianCurrency(latestPoint.revenueInr)}), the company recorded a ${latestPoint.profitMarginPct !== null ? `${latestPoint.profitMarginPct}%` : 'N/A'} profit margin in FY ${latestPoint.financialYear}.${lossSummary}${revisionSummary}`,
    });
  }

  const anomalyParts: string[] = [];
  if (missingFullYears.length > 0) {
    anomalyParts.push(
      `no Accounts or Annual return records exist for FY ${missingFullYears.join(', ')}`
    );
  }
  const unitIssue = dataset.issues.find(
    (i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
  );
  if (unitIssue) {
    anomalyParts.push(
      `FY ${unitIssue.affectedFinancialYears.join(', ')} (${unitIssue.affectedFilingIds.join(', ')}) reports ${unitIssue.evidence.reportedRevenueRaw} ${unitIssue.evidence.reportedUnit}, flagged as a suspected unit mismatch (kept as reported by default)`
    );
  }
  const loanIssue = dataset.issues.find(
    (i) => i.ruleCode === 'LOAN_CHRONOLOGY_INCONSISTENCY'
  );
  if (loanIssue) {
    anomalyParts.push(
      `loan repayment ${loanIssue.evidence.repaymentId} (${formatIndianDate(String(loanIssue.evidence.repaymentFiledIso))}) precedes registration ${loanIssue.evidence.laterMatchingRegistrationId} (${formatIndianDate(String(loanIssue.evidence.laterMatchingRegistrationFiledIso))}) and is flagged for investigation`
    );
  }

  if (anomalyParts.length > 0) {
    narrativeBlocks.push({
      id: 'suspected-anomalies',
      epistemicKind: 'suspected_anomaly',
      label: 'Uncertainties & Anomalies',
      text: `Key caveats in the supplied records: ${anomalyParts.join('; ')}.`,
    });
  }

  return {
    companyName: dataset.company,
    incorporationDateLabel: incorporation
      ? formatIndianDate(incorporation.filedDate.iso)
      : null,
    incorporationYear: incorporation ? incorporation.filedDate.year : null,
    latestFinancialYear: dataset.financialSummary.latestFinancialYear,
    latestPoint,
    totalEquityRaisedInr: dataset.financialSummary.totalShareCapitalRaisedInr,
    initialCapitalInr: incRaw ? incRaw.capital_inr : null,
    allotmentRaisedInr,
    allotmentSharesCount,
    reportedPeriodsCount: reportedPoints.length,
    missingFullYears,
    accountsOnlyYears,
    narrativeBlocks,
  };
}

function latestRevisionRevenueLakhs(
  dataset: ProcessedCompanyDataset,
  filingId: string
): number | null {
  const rec = dataset.processedFilings.find(
    (r) => r.id === filingId && r.disposition === 'active'
  );
  return rec?.normalizedAccounts?.revenue.lakhs ?? null;
}

export function deriveKeyFinancialObservations(
  dataset: ProcessedCompanyDataset
): FinancialObservationItem[] {
  const observations: FinancialObservationItem[] = [];
  const reportedPoints = dataset.financialSeries.filter(
    (p) => p.status === 'reported'
  );

  // 1. Early operating loss (earliest loss year)
  const firstLoss = reportedPoints.find((p) => p.isLoss === true);
  if (firstLoss && firstLoss.profitLakhs !== null && firstLoss.revenueLakhs !== null) {
    observations.push({
      id: `obs-early-loss-${firstLoss.financialYear}`,
      epistemicKind: 'reported_fact',
      title: 'Early Operating Loss',
      metricValue: `${formatLakhs(firstLoss.profitLakhs)} (${firstLoss.profitMarginPct ?? 0}%)`,
      detail: `In FY ${firstLoss.financialYear}, the company reported revenue of ${formatLakhs(firstLoss.revenueLakhs)} and an operating loss of ${formatLakhs(firstLoss.profitLakhs)} on initial commercial operations.`,
      provenanceIds: firstLoss.sourceFilingId ? [firstLoss.sourceFilingId] : [],
      financialYears: [firstLoss.financialYear],
    });
  }

  // 2. Return to profitability after loss
  if (firstLoss) {
    const recovery = reportedPoints.find(
      (p) => p.startYear > firstLoss.startYear && p.profitInr !== null && p.profitInr > 0
    );
    if (recovery && recovery.profitLakhs !== null && recovery.revenueLakhs !== null) {
      observations.push({
        id: `obs-return-profit-${recovery.financialYear}`,
        epistemicKind: 'calculated_metric',
        title: 'Return to Profitability',
        metricValue: `${formatLakhs(recovery.profitLakhs)} (${recovery.profitMarginPct ?? 0}% margin)`,
        detail: `By FY ${recovery.financialYear}, revenue reached ${formatLakhs(recovery.revenueLakhs)} and profit turned positive at ${formatLakhs(recovery.profitLakhs)}${recovery.revenueYoYChangePct !== null ? ` (+${recovery.revenueYoYChangePct}% YoY revenue growth)` : ''}.`,
        provenanceIds: recovery.sourceFilingId ? [recovery.sourceFilingId] : [],
        financialYears: [recovery.financialYear],
      });
    }
  }

  // 3. Subsequent loss year (if any after first profitable year)
  const subsequentLoss = reportedPoints.find(
    (p) => firstLoss && p.startYear > firstLoss.startYear && p.isLoss === true
  );
  if (subsequentLoss && subsequentLoss.profitLakhs !== null && subsequentLoss.revenueLakhs !== null) {
    observations.push({
      id: `obs-subsequent-loss-${subsequentLoss.financialYear}`,
      epistemicKind: 'reported_fact',
      title: `FY ${subsequentLoss.financialYear} Loss Period`,
      metricValue: `${formatLakhs(subsequentLoss.profitLakhs)} (${subsequentLoss.profitMarginPct ?? 0}%)`,
      detail: `Reported revenue in FY ${subsequentLoss.financialYear} was ${formatLakhs(subsequentLoss.revenueLakhs)} with a reported loss of ${formatLakhs(subsequentLoss.profitLakhs)}. No external cause is inferred beyond the filed figures.`,
      provenanceIds: subsequentLoss.sourceFilingId ? [subsequentLoss.sourceFilingId] : [],
      financialYears: [subsequentLoss.financialYear],
    });
  }

  // 4. Multi-period revenue expansion (earliest vs latest reported)
  const unitMismatchFilingIds = new Set(
    dataset.issues
      .filter((i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH')
      .flatMap((i) => i.affectedFilingIds)
  );
  const earliest = reportedPoints[0];
  const latest = reportedPoints[reportedPoints.length - 1];
  if (
    earliest &&
    latest &&
    earliest.financialYear !== latest.financialYear &&
    earliest.revenueInr !== null &&
    earliest.revenueInr > 0 &&
    latest.revenueInr !== null
  ) {
    const multiple = (latest.revenueInr / earliest.revenueInr).toFixed(1);
    const consecutiveConstrainedGrowth = reportedPoints
      .filter(
        (p) =>
          p.revenueYoYChangePct !== null &&
          (!p.sourceFilingId || !unitMismatchFilingIds.has(p.sourceFilingId))
      )
      .map((p) => `FY ${p.financialYear}: ${p.revenueYoYChangePct! >= 0 ? '+' : ''}${p.revenueYoYChangePct}%`);

    const yoyClause =
      consecutiveConstrainedGrowth.length > 0
        ? ` Consecutive-year YoY changes${unitMismatchFilingIds.size > 0 ? ' (excluding suspected unit-mismatch period)' : ''}: ${consecutiveConstrainedGrowth.join(', ')}.`
        : '';

    observations.push({
      id: 'obs-revenue-growth',
      epistemicKind: 'calculated_metric',
      title: 'Multi-Period Revenue Scale',
      metricValue: `${multiple}x (${formatCompactIndianCurrency(earliest.revenueInr)} → ${formatCompactIndianCurrency(latest.revenueInr)})`,
      detail: `Reported revenue moved from ${formatCompactIndianCurrency(earliest.revenueInr)} (FY ${earliest.financialYear}) to ${formatCompactIndianCurrency(latest.revenueInr)} (FY ${latest.financialYear}).${yoyClause}`,
      provenanceIds: [
        earliest.sourceFilingId ?? '',
        latest.sourceFilingId ?? '',
      ].filter(Boolean),
      financialYears: [earliest.financialYear, latest.financialYear],
    });
  }

  // 5. Revised filing in FY 2021-22
  for (const rev of dataset.revisions) {
    const activeRec = dataset.processedFilings[rev.activeSourceIndex];
    const prevRec = dataset.processedFilings[rev.supersededSourceIndices[0] ?? -1];
    const activeRaw = activeRec?.raw as RawAccountsFiling | undefined;
    const prevRaw = prevRec?.raw as RawAccountsFiling | undefined;
    if (activeRaw && prevRaw && rev.deltaSummary) {
      observations.push({
        id: `obs-revision-${rev.financialYear}`,
        epistemicKind: 'reported_fact',
        title: `Revised Accounts for FY ${rev.financialYear}`,
        metricValue: `${formatLakhs(activeRaw.revenue)} rev · ${formatLakhs(activeRaw.profit)} profit`,
        detail: `${rev.activeId} (${formatIndianDate(activeRec!.filedDate.iso)}) revised ${rev.supersededIds.join(', ')} (${formatIndianDate(prevRec!.filedDate.iso)}), adjusting revenue by ${rev.deltaSummary.revenueDeltaLakhs >= 0 ? '+' : ''}${formatLakhs(rev.deltaSummary.revenueDeltaLakhs)} and profit by ${formatLakhs(rev.deltaSummary.profitDeltaLakhs)}.`,
        provenanceIds: [...rev.supersededIds, rev.activeId],
        financialYears: [rev.financialYear],
      });
    }
  }

  // 6. Missing FY 2020-21
  const fullMissing = dataset.missingFinancialYears.filter(
    (g) => g.kind === 'full_year_missing'
  );
  for (const gap of fullMissing) {
    observations.push({
      id: `obs-missing-${gap.financialYear}`,
      epistemicKind: 'suspected_anomaly',
      title: `Missing FY ${gap.financialYear} Records`,
      metricValue: 'No Accounts / Annual Return',
      detail: `No Accounts or Annual return records are present for FY ${gap.financialYear}. Charts preserve this period as an explicit data gap without interpolating estimates.`,
      provenanceIds: [],
      financialYears: [gap.financialYear],
    });
  }

  // 7. Suspected unit inconsistency in FY 2023-24 (S1239)
  const unitIssue = dataset.issues.find(
    (i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
  );
  if (unitIssue) {
    observations.push({
      id: `obs-unit-mismatch-${unitIssue.affectedFilingIds.join('-')}`,
      epistemicKind: 'suspected_anomaly',
      title: `Suspected Unit Mismatch (${unitIssue.affectedFilingIds.join(', ')})`,
      metricValue: `${formatLakhs(Number(unitIssue.evidence.reportedRevenueRaw))} reported`,
      detail: `FY ${unitIssue.affectedFinancialYears.join(', ')} reports ${unitIssue.evidence.reportedRevenueRaw} ${unitIssue.evidence.reportedUnit} revenue (${unitIssue.evidence.reportedProfitRaw} ${unitIssue.evidence.reportedUnit} profit), ~98.6% lower than FY 2022-23 (${formatCompactIndianCurrency(Number(unitIssue.evidence.priorYearRevenueInr))}). Retained at reported value by default; optional crores simulation (${formatCrores(Number(unitIssue.evidence.reportedRevenueRaw))}) is separated cleanly.`,
      provenanceIds: unitIssue.affectedFilingIds,
      financialYears: unitIssue.affectedFinancialYears,
    });
  }

  return observations;
}
