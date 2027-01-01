import { formatCrores, formatIndianDate, formatInr, formatLakhs, formatRawFinancialValue } from './formatters';
import type {
  AnomalyCategory,
  AnomalySeverity,
  DataQualityIssue,
  KnownFilingForm,
  NormalizedMonetaryValue,
  ProcessedCompanyDataset,
  ProcessedFilingRecord,
  RawAccountsFiling,
  RawFiling,
  RevisionChain,
} from './types';
import { normalizeAccountsValues, normalizeMonetaryValue } from './units';

export type TimelineSortOrder = 'filed_date' | 'filing_id';

export type HealthSeverityTier = 'critical' | AnomalySeverity;

export interface EnrichedDataQualityIssue {
  issue: DataQualityIssue;
  severityTier: HealthSeverityTier;
  confirmationLabel: 'Confirmed structural' | 'Suspected (flagged for investigation)' | 'Informational';
  originalValuesSummary: string;
  whyItMatters: string;
  suggestedInvestigation: string;
}

export interface LedgerFilterOptions {
  searchQuery: string;
  form: 'all' | KnownFilingForm;
  financialYear: 'all' | 'none' | string;
  disposition: 'all' | 'active' | 'duplicate' | 'superseded';
  anomalyStatus: 'all' | 'flagged_only' | 'clean_only';
}

export interface FilingInspectionDetail {
  record: ProcessedFilingRecord;
  rawJsonPretty: string;
  normalizedMonetaryFields: Array<{
    label: string;
    value: NormalizedMonetaryValue;
  }>;
  duplicatePartners: ProcessedFilingRecord[];
  revisionChain: RevisionChain | null;
  revisionCounterparts: ProcessedFilingRecord[];
  hypotheticalSimulation: {
    filingId: string;
    reportedSummary: string;
    simulatedSummary: string;
    revenue: NormalizedMonetaryValue;
    profit: NormalizedMonetaryValue;
  } | null;
  relatedIssues: EnrichedDataQualityIssue[];
}

export function sortTimelineRecords(
  dataset: ProcessedCompanyDataset,
  sortOrder: TimelineSortOrder = 'filed_date'
): ProcessedFilingRecord[] {
  if (sortOrder === 'filed_date') {
    return [...dataset.timelineFilings];
  }
  return [...dataset.processedFilings].sort((a, b) => {
    const idCmp = a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' });
    return idCmp !== 0 ? idCmp : a.sourceIndex - b.sourceIndex;
  });
}

export function getIssuesForRecord(
  dataset: ProcessedCompanyDataset,
  record: ProcessedFilingRecord
): DataQualityIssue[] {
  return dataset.issues.filter(
    (issue) =>
      issue.affectedSourceIndices.includes(record.sourceIndex) ||
      (issue.affectedSourceIndices.length === 0 &&
        issue.affectedFilingIds.includes(record.id))
  );
}

/**
 * Pre-indexes data-quality issues by `sourceIndex` for O(1) lookup per row
 * in large filing ledgers and timelines.
 */
export function buildIssuesBySourceIndexMap(
  dataset: ProcessedCompanyDataset
): Map<number, DataQualityIssue[]> {
  const map = new Map<number, DataQualityIssue[]>();
  const idToIndices = new Map<string, number[]>();

  for (const record of dataset.processedFilings) {
    const list = idToIndices.get(record.id);
    if (list) {
      list.push(record.sourceIndex);
    } else {
      idToIndices.set(record.id, [record.sourceIndex]);
    }
  }

  for (const issue of dataset.issues) {
    const targetIndices =
      issue.affectedSourceIndices.length > 0
        ? issue.affectedSourceIndices
        : issue.affectedFilingIds.flatMap((id) => idToIndices.get(id) ?? []);

    for (const idx of targetIndices) {
      const existing = map.get(idx);
      if (existing) {
        if (!existing.includes(issue)) {
          existing.push(issue);
        }
      } else {
        map.set(idx, [issue]);
      }
    }
  }

  return map;
}

export function filterLedgerRecords(
  dataset: ProcessedCompanyDataset,
  filters: LedgerFilterOptions
): ProcessedFilingRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return dataset.processedFilings.filter((record) => {
    if (filters.form !== 'all' && record.form !== filters.form) {
      return false;
    }
    if (filters.financialYear === 'none' && record.financialYear !== null) {
      return false;
    }
    if (
      filters.financialYear !== 'all' &&
      filters.financialYear !== 'none' &&
      record.financialYear !== filters.financialYear
    ) {
      return false;
    }
    if (filters.disposition !== 'all' && record.disposition !== filters.disposition) {
      return false;
    }

    const recordIssues = getIssuesForRecord(dataset, record);
    const hasFlag = recordIssues.length > 0;
    if (filters.anomalyStatus === 'flagged_only' && !hasFlag) {
      return false;
    }
    if (filters.anomalyStatus === 'clean_only' && hasFlag) {
      return false;
    }

    if (query.length > 0) {
      const searchable = buildSearchableRecordText(record.raw, record.filedDate.iso);
      if (!searchable.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

function buildSearchableRecordText(raw: RawFiling, isoDate: string): string {
  const parts: string[] = [
    raw.id,
    raw.form,
    raw.filed,
    isoDate,
    raw.financial_year ?? '',
    raw.note ?? '',
  ];
  switch (raw.form) {
    case 'Incorporation':
      parts.push(raw.directors.join(' '), String(raw.capital_inr));
      break;
    case 'Accounts':
      parts.push(raw.unit, String(raw.revenue), String(raw.profit));
      break;
    case 'Annual return':
      parts.push(String(raw.shareholders));
      break;
    case 'Share allotment':
      parts.push(String(raw.shares), String(raw.raised_inr));
      break;
    case 'Loan registered':
    case 'Loan repaid':
      parts.push(raw.lender, String(raw.amount_inr));
      break;
    case 'Director left':
    case 'Director joined':
      parts.push(raw.name);
      break;
  }
  return parts.join(' ').toLowerCase();
}

export function enrichDataQualityIssues(
  dataset: ProcessedCompanyDataset
): EnrichedDataQualityIssue[] {
  return dataset.issues.map((issue) => enrichSingleIssue(dataset, issue));
}

export function filterDataQualityIssues(
  issues: EnrichedDataQualityIssue[],
  filters: {
    severity: 'all' | HealthSeverityTier;
    category: 'all' | AnomalyCategory;
  }
): EnrichedDataQualityIssue[] {
  return issues.filter((item) => {
    if (filters.severity !== 'all' && item.severityTier !== filters.severity) {
      return false;
    }
    if (filters.category !== 'all' && item.issue.category !== filters.category) {
      return false;
    }
    return true;
  });
}

function enrichSingleIssue(
  dataset: ProcessedCompanyDataset,
  issue: DataQualityIssue
): EnrichedDataQualityIssue {
  const confirmationLabel: EnrichedDataQualityIssue['confirmationLabel'] =
    issue.status === 'flagged_for_investigation'
      ? 'Suspected (flagged for investigation)'
      : issue.status === 'confirmed_structural'
        ? 'Confirmed structural'
        : 'Informational';

  const affectedRecords = issue.affectedSourceIndices
    .map((idx) => dataset.processedFilings[idx])
    .filter((r): r is ProcessedFilingRecord => r !== undefined);

  let originalValuesSummary = 'No direct filing rows attached.';
  let whyItMatters = 'Impacts downstream interpretation or record completeness.';
  let suggestedInvestigation = 'Verify against source registry documents.';

  switch (issue.ruleCode) {
    case 'DUPLICATE_FILING': {
      originalValuesSummary = affectedRecords
        .map((r) => {
          const acc = r.raw.form === 'Accounts' ? ` (${r.raw.revenue} ${r.raw.unit} rev, ${r.raw.profit} ${r.raw.unit} profit)` : '';
          return `#${r.sourceIndex + 1}: ${r.id} filed "${r.raw.filed}"${acc}`;
        })
        .join(' | ');
      whyItMatters =
        'Counting duplicate filings twice would overstate multi-year revenue, profit, or transaction volume.';
      suggestedInvestigation =
        'Confirm whether both entries represent a single registry submission exported twice in different date formats.';
      break;
    }
    case 'DATE_FORMAT_INCONSISTENCY': {
      originalValuesSummary = affectedRecords
        .map((r) => `${r.id}: raw "${r.raw.filed}" (parsed ${formatIndianDate(r.filedDate.iso)})`)
        .join('; ');
      whyItMatters =
        'Mixed DD/MM/YYYY and ISO YYYY-MM-DD strings can cause chronological misordering if sorted lexicographically without date parsing.';
      suggestedInvestigation =
        'Standardize ingestion pipelines to parse DD/MM/YYYY explicitly while retaining original raw strings for audit.';
      break;
    }
    case 'REVISED_FILING': {
      const rev = dataset.revisions.find(
        (r) => r.activeId === issue.evidence.activeId
      );
      const supersededRecs = (rev?.supersededSourceIndices ?? [])
        .map((idx) => dataset.processedFilings[idx])
        .filter((r): r is ProcessedFilingRecord => r !== undefined);
      const activeRec = rev ? dataset.processedFilings[rev.activeSourceIndex] : undefined;
      if (activeRec && activeRec.raw.form === 'Accounts') {
        const prevParts = supersededRecs
          .filter((r) => r.raw.form === 'Accounts')
          .map((r) => {
            const rawAcc = r.raw as RawAccountsFiling;
            return `${r.id} (${formatIndianDate(r.filedDate.iso)}): ${formatRawFinancialValue(rawAcc.revenue, rawAcc.unit)} rev, ${formatRawFinancialValue(rawAcc.profit, rawAcc.unit)} profit`;
          });
        const actRaw = activeRec.raw;
        originalValuesSummary = `${prevParts.join(', ')} → ${activeRec.id} (${formatIndianDate(activeRec.filedDate.iso)}): ${formatRawFinancialValue(actRaw.revenue, actRaw.unit)} rev, ${formatRawFinancialValue(actRaw.profit, actRaw.unit)} profit`;
      }
      whyItMatters =
        'Financial series must use the revised filing while keeping the superseded filing accessible so historical restatements remain auditable.';
      suggestedInvestigation =
        'Review management or auditor revision notes accompanying the later filing to understand restatement drivers.';
      break;
    }
    case 'MISSING_FINANCIAL_YEAR': {
      originalValuesSummary = `FY ${issue.affectedFinancialYears.join(', ')}: 0 Accounts, 0 Annual return records in supplied JSON.`;
      whyItMatters =
        'Leaves an unverified gap in revenue, profitability, and shareholder continuity; interpolating values would fabricate performance.';
      suggestedInvestigation =
        'Check whether filings for this period were delayed, omitted from the supplied dataset export, or filed under a different period.';
      break;
    }
    case 'MISSING_ANNUAL_RETURN': {
      originalValuesSummary = `Accounts present without Annual return in dataset for FY ${issue.affectedFinancialYears.join(', ')}.`;
      whyItMatters =
        'Shareholder count transitions between FY 2017-18 (2 shareholders) and FY 2022-23 (5 shareholders) cannot be traced year-by-year from the supplied data alone. Missing from dataset does not establish regulatory non-compliance.';
      suggestedInvestigation =
        'Confirm if Annual return filings exist in the primary corporate registry for these financial years and were omitted from this export.';
      break;
    }
    case 'LOAN_CHRONOLOGY_INCONSISTENCY': {
      const repId = String(issue.evidence.repaymentId ?? '');
      const regId = String(issue.evidence.laterMatchingRegistrationId ?? '');
      const repDate = String(issue.evidence.repaymentFiledIso ?? '');
      const regDate = String(issue.evidence.laterMatchingRegistrationFiledIso ?? '');
      const amt = Number(issue.evidence.repaymentAmountInr ?? 0);
      originalValuesSummary = `${repId} (Loan repaid): ${formatIndianDate(repDate)}, ${formatInr(amt)} vs. ${regId} (Loan registered): ${formatIndianDate(regDate)}, ${formatInr(amt)}`;
      whyItMatters =
        'A loan repayment dated 204 days before the matching registration—despite a later filing ID—creates ambiguity around debt timing and whether a prior unregistered facility or date typo occurred.';
      suggestedInvestigation =
        'Inspect original charge registration/satisfaction instruments and bank statements rather than treating the repayment as automatically invalid.';
      break;
    }
    case 'SUSPECTED_UNIT_MISMATCH': {
      const revRaw = Number(issue.evidence.reportedRevenueRaw ?? 0);
      const profRaw = Number(issue.evidence.reportedProfitRaw ?? 0);
      const unit = String(issue.evidence.reportedUnit ?? 'lakhs');
      originalValuesSummary = `Reported: ${revRaw} ${unit} revenue, ${profRaw} ${unit} profit (prior FY: ${formatCrores(Number(issue.evidence.priorYearRevenueInr ?? 0) / 10_000_000)}).`;
      whyItMatters =
        'A ~98.6% single-year revenue drop followed by a 126x rebound may reflect a unit entry error (lakhs vs. crores), which drastically alters multi-year revenue totals if assumed vs. left as reported.';
      suggestedInvestigation =
        'Verify the signed FY 2023-24 financial statements to confirm whether ₹8.91 was reported in lakhs or crores before making any adjustment.';
      break;
    }
    case 'NEGATIVE_REVENUE': {
      originalValuesSummary = `Raw revenue: ${String(issue.evidence.rawRevenue ?? '')} ${String(issue.evidence.rawUnit ?? '')}`;
      whyItMatters = 'Negative gross revenue is atypical and distorts revenue-based ratios.';
      suggestedInvestigation = 'Verify credit notes, restatements, or sign-entry errors in source accounts.';
      break;
    }
  }

  return {
    issue,
    severityTier: issue.severity,
    confirmationLabel,
    originalValuesSummary,
    whyItMatters,
    suggestedInvestigation,
  };
}

export function buildFilingInspectionDetail(
  dataset: ProcessedCompanyDataset,
  sourceIndex: number
): FilingInspectionDetail | null {
  const record = dataset.processedFilings[sourceIndex];
  if (!record) {
    return null;
  }

  const normalizedMonetaryFields: FilingInspectionDetail['normalizedMonetaryFields'] = [];
  if (record.normalizedAccounts) {
    normalizedMonetaryFields.push(
      { label: 'Reported Revenue', value: record.normalizedAccounts.revenue },
      { label: 'Reported Profit / Loss', value: record.normalizedAccounts.profit }
    );
  } else if (record.raw.form === 'Incorporation') {
    normalizedMonetaryFields.push({
      label: 'Initial Capital',
      value: normalizeMonetaryValue(record.raw.capital_inr, 'rupees'),
    });
  } else if (record.raw.form === 'Share allotment') {
    normalizedMonetaryFields.push({
      label: 'Capital Raised',
      value: normalizeMonetaryValue(record.raw.raised_inr, 'rupees'),
    });
  } else if (record.raw.form === 'Loan registered' || record.raw.form === 'Loan repaid') {
    normalizedMonetaryFields.push({
      label: record.raw.form === 'Loan registered' ? 'Registered Loan Amount' : 'Repaid Loan Amount',
      value: normalizeMonetaryValue(record.raw.amount_inr, 'rupees'),
    });
  }

  const duplicatePartners = record.duplicateGroupId
    ? dataset.processedFilings.filter(
        (r) => r.duplicateGroupId === record.duplicateGroupId
      )
    : [];

  const revisionChain =
    dataset.revisions.find(
      (rev) =>
        rev.activeSourceIndex === record.sourceIndex ||
        rev.supersededSourceIndices.includes(record.sourceIndex)
    ) ?? null;

  const revisionCounterparts = revisionChain
    ? [
        dataset.processedFilings[revisionChain.activeSourceIndex],
        ...revisionChain.supersededSourceIndices.map(
          (idx) => dataset.processedFilings[idx]
        ),
      ].filter((r): r is ProcessedFilingRecord => r !== undefined)
    : [];

  const mismatchIssue = dataset.issues.find(
    (i) =>
      i.ruleCode === 'SUSPECTED_UNIT_MISMATCH' &&
      (i.affectedSourceIndices.includes(record.sourceIndex) ||
        i.affectedFilingIds.includes(record.id))
  );

  let hypotheticalSimulation: FilingInspectionDetail['hypotheticalSimulation'] = null;
  if (mismatchIssue && record.raw.form === 'Accounts') {
    const candidateUnit = mismatchIssue.evidence.candidateUnit;
    if (candidateUnit === 'crores' || candidateUnit === 'lakhs' || candidateUnit === 'rupees') {
      const simNorm = normalizeAccountsValues(
        record.raw,
        candidateUnit,
        'hypothetical_correction'
      );
      hypotheticalSimulation = {
        filingId: record.id,
        reportedSummary: `${formatRawFinancialValue(record.raw.revenue, record.raw.unit)} revenue (${formatInr(record.normalizedAccounts?.revenue.inr ?? 0)}) · ${formatRawFinancialValue(record.raw.profit, record.raw.unit)} profit (${formatInr(record.normalizedAccounts?.profit.inr ?? 0)})`,
        simulatedSummary: `${formatCrores(simNorm.revenue.crores)} revenue (${formatLakhs(simNorm.revenue.lakhs)}) · ${formatCrores(simNorm.profit.crores)} profit (${formatLakhs(simNorm.profit.lakhs)})`,
        revenue: simNorm.revenue,
        profit: simNorm.profit,
      };
    }
  }

  const enrichedAll = enrichDataQualityIssues(dataset);
  const relatedIssues = enrichedAll.filter(
    (item) =>
      item.issue.affectedSourceIndices.includes(record.sourceIndex) ||
      (item.issue.affectedSourceIndices.length === 0 &&
        item.issue.affectedFilingIds.includes(record.id))
  );

  return {
    record,
    rawJsonPretty: JSON.stringify(record.raw, null, 2),
    normalizedMonetaryFields,
    duplicatePartners,
    revisionChain,
    revisionCounterparts,
    hypotheticalSimulation,
    relatedIssues,
  };
}
