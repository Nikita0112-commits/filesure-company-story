import { daysBetween } from './dates';
import { formatCrores, formatInr, formatLakhs } from './formatters';
import type {
  AnomalyCategory,
  AnomalySeverity,
  DataQualityIssue,
  DuplicateGroup,
  IssueSummary,
  MissingFinancialYearGap,
  ProcessedFilingRecord,
  RawLoanFiling,
  RevisionChain,
} from './types';
import { normalizeMonetaryValue } from './units';

export interface AnomalyDetectionInput {
  records: ProcessedFilingRecord[];
  duplicates: DuplicateGroup[];
  revisions: RevisionChain[];
  missingGaps: MissingFinancialYearGap[];
}

export interface AnomalyDetectionResult {
  issues: DataQualityIssue[];
  summary: IssueSummary;
}

/**
 * Evaluates transparent data-quality rules and anomalies without computing
 * an opaque health score or auto-rejecting chronological inconsistencies.
 */
export function detectDataQualityIssues(input: AnomalyDetectionInput): AnomalyDetectionResult {
  const issues: DataQualityIssue[] = [];

  // 1. Duplicate filing records
  for (const dup of input.duplicates) {
    const isExact = dup.matchBasis === 'exact_normalized_content';
    issues.push({
      id: `duplicate:${dup.filingId}`,
      ruleCode: 'DUPLICATE_FILING',
      category: 'duplicate',
      severity: isExact ? 'medium' : 'high',
      status: isExact ? 'confirmed_structural' : 'flagged_for_investigation',
      epistemicKind: isExact ? 'reported_fact' : 'suspected_anomaly',
      title: `Duplicate filing ID ${dup.filingId}`,
      description: dup.description,
      affectedFilingIds: [dup.filingId],
      affectedSourceIndices: dup.allSourceIndices,
      affectedFinancialYears: collectUniqueFYs(
        dup.allSourceIndices.map((idx) => input.records[idx]!)
      ),
      requiresInvestigation: !isExact,
      evidence: {
        matchBasis: dup.matchBasis,
        canonicalSourceIndex: dup.canonicalSourceIndex,
        duplicateSourceIndices: dup.duplicateSourceIndices,
        rawDateFormatsDiffer: dup.rawDateFormatsDiffer,
      },
    });
  }

  // 2. Date format inconsistency (DD/MM/YYYY mixed with YYYY-MM-DD)
  const slashDateRecords = input.records.filter((r) => r.filedDate.format === 'DD/MM/YYYY');
  if (slashDateRecords.length > 0) {
    issues.push({
      id: 'format:date_dd_mm_yyyy',
      ruleCode: 'DATE_FORMAT_INCONSISTENCY',
      category: 'format_inconsistency',
      severity: 'low',
      status: 'confirmed_structural',
      epistemicKind: 'reported_fact',
      title: 'Non-ISO filing date format (DD/MM/YYYY)',
      description: `${slashDateRecords.length} filing record(s) use DD/MM/YYYY instead of ISO YYYY-MM-DD: ${slashDateRecords.map((r) => `${r.id} ("${r.raw.filed}" -> ${r.filedDate.iso})`).join(', ')}.`,
      affectedFilingIds: Array.from(new Set(slashDateRecords.map((r) => r.id))),
      affectedSourceIndices: slashDateRecords.map((r) => r.sourceIndex),
      affectedFinancialYears: collectUniqueFYs(slashDateRecords),
      requiresInvestigation: false,
      evidence: {
        records: slashDateRecords.map((r) => ({
          sourceIndex: r.sourceIndex,
          id: r.id,
          rawFiled: r.raw.filed,
          normalizedIso: r.filedDate.iso,
        })),
      },
    });
  }

  // 3. Revised filings (informational traceability)
  for (const rev of input.revisions) {
    const revDeltaNote = rev.deltaSummary
      ? ` Revenue changed by ${formatLakhs(rev.deltaSummary.revenueDeltaLakhs)} and profit changed by ${formatLakhs(rev.deltaSummary.profitDeltaLakhs)}.`
      : '';
    issues.push({
      id: `revision:${rev.financialYear}:${rev.activeId}`,
      ruleCode: 'REVISED_FILING',
      category: 'revision',
      severity: 'info',
      status: 'informational',
      epistemicKind: 'reported_fact',
      title: `Revised Accounts for FY ${rev.financialYear} (${rev.activeId})`,
      description: `${rev.resolutionReason}.${revDeltaNote} Original filing(s) (${rev.supersededIds.join(', ')}) remain preserved as superseded.`,
      affectedFilingIds: [...rev.supersededIds, rev.activeId],
      affectedSourceIndices: [...rev.supersededSourceIndices, rev.activeSourceIndex],
      affectedFinancialYears: [rev.financialYear],
      requiresInvestigation: false,
      evidence: {
        activeId: rev.activeId,
        supersededIds: rev.supersededIds,
        deltaSummary: rev.deltaSummary,
      },
    });
  }

  // 4. Missing financial years & missing annual returns
  const fullMissingGaps = input.missingGaps.filter((g) => g.kind === 'full_year_missing');
  for (const gap of fullMissingGaps) {
    issues.push({
      id: `missing_fy:${gap.financialYear}`,
      ruleCode: 'MISSING_FINANCIAL_YEAR',
      category: 'missing_period',
      severity: 'high',
      status: 'flagged_for_investigation',
      epistemicKind: 'suspected_anomaly',
      title: `Missing all annual filings for FY ${gap.financialYear}`,
      description: `No Accounts or Annual return filings were reported for FY ${gap.financialYear}. Gap is preserved explicitly without interpolating missing figures.`,
      affectedFilingIds: [],
      affectedSourceIndices: [],
      affectedFinancialYears: [gap.financialYear],
      requiresInvestigation: true,
      evidence: {
        financialYear: gap.financialYear,
        missingForms: gap.missingForms,
      },
    });
  }

  const missingAccountsGaps = input.missingGaps.filter(
    (g) => g.kind === 'partial_filings_missing' && g.missingForms.includes('Accounts')
  );
  for (const gap of missingAccountsGaps) {
    issues.push({
      id: `missing_accounts:${gap.financialYear}`,
      ruleCode: 'MISSING_ACCOUNTS',
      category: 'missing_period',
      severity: 'high',
      status: 'flagged_for_investigation',
      epistemicKind: 'suspected_anomaly',
      title: `Missing Accounts for FY ${gap.financialYear}`,
      description: `Annual return was filed for FY ${gap.financialYear}, but no Accounts filing is present.`,
      affectedFilingIds: [],
      affectedSourceIndices: [],
      affectedFinancialYears: [gap.financialYear],
      requiresInvestigation: true,
      evidence: {
        financialYear: gap.financialYear,
        missingForms: gap.missingForms,
      },
    });
  }

  const missingAnnualReturnGaps = input.missingGaps.filter(
    (g) => g.kind === 'partial_filings_missing' && g.missingForms.includes('Annual return')
  );
  if (missingAnnualReturnGaps.length > 0) {
    const years = missingAnnualReturnGaps.map((g) => g.financialYear);
    issues.push({
      id: 'missing_annual_returns',
      ruleCode: 'MISSING_ANNUAL_RETURN',
      category: 'missing_period',
      severity: 'low',
      status: 'confirmed_structural',
      epistemicKind: 'reported_fact',
      title: `Annual return absent for ${years.length} financial year(s)`,
      description: `Accounts were filed without a corresponding Annual return in the dataset for FY ${years.join(', ')}.`,
      affectedFilingIds: [],
      affectedSourceIndices: [],
      affectedFinancialYears: years,
      requiresInvestigation: false,
      evidence: {
        missingAnnualReturnYears: years,
      },
    });
  }

  // 5. Loan chronology inconsistency (flag for investigation — do NOT classify as invalid)
  detectLoanChronologyIssues(input.records, issues);

  // 6. Suspected unit mismatch (e.g. S1239 8.91 lakhs vs crores trajectory) & negative revenue
  detectAccountsAnomalies(input.records, issues);

  return {
    issues,
    summary: summarizeIssues(issues),
  };
}

function detectLoanChronologyIssues(
  records: ProcessedFilingRecord[],
  issues: DataQualityIssue[]
): void {
  const loanRecords = records.filter(
    (r): r is ProcessedFilingRecord & { raw: RawLoanFiling } =>
      r.disposition !== 'duplicate' &&
      (r.form === 'Loan registered' || r.form === 'Loan repaid')
  );

  const byLender = new Map<string, Array<ProcessedFilingRecord & { raw: RawLoanFiling }>>();
  for (const record of loanRecords) {
    const key = record.raw.lender.trim().toLowerCase();
    const list = byLender.get(key);
    if (list) {
      list.push(record);
    } else {
      byLender.set(key, [record]);
    }
  }

  for (const lenderLoans of byLender.values()) {
    const registered = lenderLoans
      .filter((r) => r.form === 'Loan registered')
      .sort((a, b) => a.filedDate.timestampUtc - b.filedDate.timestampUtc);
    const repaid = lenderLoans
      .filter((r) => r.form === 'Loan repaid')
      .sort((a, b) => a.filedDate.timestampUtc - b.filedDate.timestampUtc);

    for (const rep of repaid) {
      const registeredOnOrBefore = registered
        .filter((reg) => reg.filedDate.timestampUtc <= rep.filedDate.timestampUtc)
        .reduce((sum, reg) => sum + reg.raw.amount_inr, 0);

      const laterRegistrations = registered.filter(
        (reg) => reg.filedDate.timestampUtc > rep.filedDate.timestampUtc
      );

      if (rep.raw.amount_inr > registeredOnOrBefore) {
        const matchingLater = laterRegistrations.find(
          (reg) => reg.raw.amount_inr === rep.raw.amount_inr
        );
        const daysBefore = matchingLater
          ? daysBetween(rep.filedDate, matchingLater.filedDate)
          : null;

        const affectedIds = matchingLater ? [matchingLater.id, rep.id] : [rep.id];
        const affectedIndices = matchingLater
          ? [matchingLater.sourceIndex, rep.sourceIndex]
          : [rep.sourceIndex];

        issues.push({
          id: `chronology:${rep.id}`,
          ruleCode: 'LOAN_CHRONOLOGY_INCONSISTENCY',
          category: 'chronology',
          severity: 'high',
          status: 'flagged_for_investigation',
          epistemicKind: 'suspected_anomaly',
          title: `Loan repayment ${rep.id} predates registration`,
          description: matchingLater
            ? `${rep.id} ("Loan repaid" to ${rep.raw.lender} for ${formatInr(rep.raw.amount_inr)}) has filed date ${rep.filedDate.iso}, which is ${daysBefore} days earlier than ${matchingLater.id} ("Loan registered" for ${formatInr(matchingLater.raw.amount_inr)} on ${matchingLater.filedDate.iso}), despite ${rep.id} carrying a later filing ID. Flagged for investigation rather than automatically classifying the repayment as invalid.`
            : `${rep.id} ("Loan repaid" to ${rep.raw.lender} for ${formatInr(rep.raw.amount_inr)}) on ${rep.filedDate.iso} has no preceding registered loan balance (${formatInr(registeredOnOrBefore)} registered on or before that date). Flagged for investigation rather than automatically classifying the repayment as invalid.`,
          affectedFilingIds: affectedIds,
          affectedSourceIndices: affectedIndices,
          affectedFinancialYears: [],
          requiresInvestigation: true,
          evidence: {
            repaymentId: rep.id,
            repaymentFiledIso: rep.filedDate.iso,
            repaymentAmountInr: rep.raw.amount_inr,
            lender: rep.raw.lender,
            registeredOnOrBeforeInr: registeredOnOrBefore,
            laterMatchingRegistrationId: matchingLater?.id ?? null,
            laterMatchingRegistrationFiledIso: matchingLater?.filedDate.iso ?? null,
            daysEarlierThanRegistration: daysBefore,
            autoClassifiedInvalid: false,
          },
        });
      }
    }
  }
}

function detectAccountsAnomalies(
  records: ProcessedFilingRecord[],
  issues: DataQualityIssue[]
): void {
  const activeAccounts = records
    .filter((r) => r.form === 'Accounts' && r.disposition === 'active' && r.parsedFinancialYear)
    .sort((a, b) => a.parsedFinancialYear!.startYear - b.parsedFinancialYear!.startYear);

  for (const record of activeAccounts) {
    const acc = record.normalizedAccounts;
    if (!acc) continue;
    if (acc.revenue.rawValue < 0) {
      issues.push({
        id: `negative_revenue:${record.id}`,
        ruleCode: 'NEGATIVE_REVENUE',
        category: 'unit_mismatch',
        severity: 'high',
        status: 'flagged_for_investigation',
        epistemicKind: 'suspected_anomaly',
        title: `Negative reported revenue in ${record.id} (FY ${record.financialYear})`,
        description: `Accounts filing ${record.id} reports negative revenue (${acc.revenue.rawValue} ${acc.reportedUnit}). Preserved as reported and flagged for investigation.`,
        affectedFilingIds: [record.id],
        affectedSourceIndices: [record.sourceIndex],
        affectedFinancialYears: record.financialYear ? [record.financialYear] : [],
        requiresInvestigation: true,
        evidence: {
          rawRevenue: acc.revenue.rawValue,
          rawUnit: acc.reportedUnit,
        },
      });
    }
  }

  for (let i = 0; i < activeAccounts.length; i += 1) {
    const current = activeAccounts[i]!;
    const acc = current.normalizedAccounts;
    if (!acc || acc.reportedUnit !== 'lakhs' || acc.revenue.rawValue <= 0) {
      continue;
    }

    const prev = i > 0 ? activeAccounts[i - 1]! : null;
    const next = i < activeAccounts.length - 1 ? activeAccounts[i + 1]! : null;
    const prevRevInr = prev?.normalizedAccounts?.revenue.inr ?? null;
    const nextRevInr = next?.normalizedAccounts?.revenue.inr ?? null;

    const sharpDropFromPrev =
      prevRevInr !== null && prevRevInr > 0 && acc.revenue.inr / prevRevInr <= 0.1;
    const sharpJumpToNext =
      nextRevInr !== null && nextRevInr > 0 && nextRevInr / acc.revenue.inr >= 10;

    if (!sharpDropFromPrev && !sharpJumpToNext) {
      continue;
    }

    // Check whether re-interpreting the raw value as `crores` (100x) aligns with adjacent FYs
    const simulatedRevenue = normalizeMonetaryValue(
      acc.revenue.rawValue,
      'crores',
      'hypothetical_correction'
    );
    const simulatedProfit = normalizeMonetaryValue(
      acc.profit.rawValue,
      'crores',
      'hypothetical_correction'
    );

    const fitsPrev =
      prevRevInr === null ||
      prevRevInr <= 0 ||
      (simulatedRevenue.inr / prevRevInr >= 0.25 && simulatedRevenue.inr / prevRevInr <= 4);
    const fitsNext =
      nextRevInr === null ||
      nextRevInr <= 0 ||
      (nextRevInr / simulatedRevenue.inr >= 0.25 && nextRevInr / simulatedRevenue.inr <= 4);

    if (fitsPrev && fitsNext && (prevRevInr !== null || nextRevInr !== null)) {
      const dropPct =
        prevRevInr && prevRevInr > 0
          ? Number((((acc.revenue.inr - prevRevInr) / prevRevInr) * 100).toFixed(2))
          : null;
      const nextMultiple =
        nextRevInr && acc.revenue.inr > 0
          ? Number((nextRevInr / acc.revenue.inr).toFixed(2))
          : null;

      issues.push({
        id: `unit_mismatch:${current.id}`,
        ruleCode: 'SUSPECTED_UNIT_MISMATCH',
        category: 'unit_mismatch',
        severity: 'high',
        status: 'flagged_for_investigation',
        epistemicKind: 'suspected_anomaly',
        title: `Suspected unit mismatch in ${current.id} (FY ${current.financialYear})`,
        description: `${current.id} reports revenue of ${formatLakhs(acc.revenue.rawValue)} and profit of ${formatLakhs(acc.profit.rawValue)} (unit: "lakhs"), representing a ${dropPct !== null ? `${Math.abs(dropPct)}% drop from FY ${prev!.financialYear}` : 'sharp outlier'}${nextMultiple !== null ? ` followed by a ${nextMultiple}x jump in FY ${next!.financialYear}` : ''}. If the figure was intended in crores (${formatCrores(acc.revenue.rawValue)} = ${formatLakhs(simulatedRevenue.lakhs)}), revenue would align with the surrounding trajectory. Kept as ${acc.revenue.rawValue} lakhs by default; crores interpretation is available only as an optional simulation.`,
        affectedFilingIds: [current.id],
        affectedSourceIndices: [current.sourceIndex],
        affectedFinancialYears: current.financialYear ? [current.financialYear] : [],
        requiresInvestigation: true,
        evidence: {
          reportedUnit: acc.reportedUnit,
          reportedRevenueRaw: acc.revenue.rawValue,
          reportedProfitRaw: acc.profit.rawValue,
          reportedRevenueInr: acc.revenue.inr,
          reportedProfitInr: acc.profit.inr,
          candidateUnit: 'crores',
          simulatedRevenueInr: simulatedRevenue.inr,
          simulatedRevenueLakhs: simulatedRevenue.lakhs,
          simulatedProfitInr: simulatedProfit.inr,
          simulatedProfitLakhs: simulatedProfit.lakhs,
          priorYearRevenueInr: prevRevInr,
          nextYearRevenueInr: nextRevInr,
          dropFromPriorPct: dropPct,
          multipleToNextYear: nextMultiple,
        },
      });
    }
  }
}

export function summarizeIssues(issues: DataQualityIssue[]): IssueSummary {
  const bySeverity: Record<AnomalySeverity, number> = {
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
  const byCategory: Record<AnomalyCategory, number> = {
    duplicate: 0,
    revision: 0,
    missing_period: 0,
    chronology: 0,
    unit_mismatch: 0,
    format_inconsistency: 0,
  };

  let requiresInvestigationCount = 0;

  for (const issue of issues) {
    bySeverity[issue.severity] += 1;
    byCategory[issue.category] += 1;
    if (issue.requiresInvestigation) {
      requiresInvestigationCount += 1;
    }
  }

  return {
    totalIssues: issues.length,
    bySeverity,
    byCategory,
    requiresInvestigationCount,
  };
}

function collectUniqueFYs(records: ProcessedFilingRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    if (r.financialYear) {
      set.add(r.financialYear);
    }
  }
  return Array.from(set);
}
