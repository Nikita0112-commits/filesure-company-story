export type EpistemicKind =
  | 'reported_fact'
  | 'calculated_metric'
  | 'suspected_anomaly'
  | 'hypothetical_correction';

export type FinancialUnit = 'rupees' | 'lakhs' | 'crores';

export type KnownFilingForm =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director left'
  | 'Director joined';

export interface BaseRawFiling {
  id: string;
  form: KnownFilingForm;
  filed: string;
  financial_year: string | null;
  note?: string;
}

export interface RawIncorporationFiling extends BaseRawFiling {
  form: 'Incorporation';
  directors: string[];
  capital_inr: number;
}

export interface RawAccountsFiling extends BaseRawFiling {
  form: 'Accounts';
  financial_year: string;
  unit: FinancialUnit;
  revenue: number;
  profit: number;
}

export interface RawAnnualReturnFiling extends BaseRawFiling {
  form: 'Annual return';
  financial_year: string;
  shareholders: number;
}

export interface RawShareAllotmentFiling extends BaseRawFiling {
  form: 'Share allotment';
  shares: number;
  raised_inr: number;
}

export interface RawLoanFiling extends BaseRawFiling {
  form: 'Loan registered' | 'Loan repaid';
  lender: string;
  amount_inr: number;
}

export interface RawDirectorChangeFiling extends BaseRawFiling {
  form: 'Director left' | 'Director joined';
  name: string;
}

export type RawFiling =
  | RawIncorporationFiling
  | RawAccountsFiling
  | RawAnnualReturnFiling
  | RawShareAllotmentFiling
  | RawLoanFiling
  | RawDirectorChangeFiling;

export interface RawCompanyDataset {
  note?: string;
  company: string;
  filings: RawFiling[];
}

export type SchemaIssueSeverity = 'error' | 'warning';

export interface SchemaValidationIssue {
  path: string;
  code: string;
  message: string;
  severity: SchemaIssueSeverity;
}

export interface SchemaValidationResult {
  valid: boolean;
  issues: SchemaValidationIssue[];
  data: RawCompanyDataset | null;
}

export type DateInputFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY';

export interface ParsedDate {
  raw: string;
  iso: string;
  format: DateInputFormat;
  year: number;
  month: number;
  day: number;
  timestampUtc: number;
}

export interface ParsedFinancialYear {
  raw: string;
  startYear: number;
  endYear: number;
  canonical: string;
}

export interface NormalizedMonetaryValue {
  rawValue: number;
  rawUnit: FinancialUnit;
  rawDecimalPlaces: number;
  inr: number;
  lakhs: number;
  crores: number;
  epistemicKind: 'reported_fact' | 'hypothetical_correction';
}

export interface NormalizedAccountsValues {
  reportedUnit: FinancialUnit;
  revenue: NormalizedMonetaryValue;
  profit: NormalizedMonetaryValue;
}

export type FilingDisposition = 'active' | 'duplicate' | 'superseded';

export interface ProcessedFilingRecord {
  sourceIndex: number;
  id: string;
  form: KnownFilingForm;
  raw: RawFiling;
  filedDate: ParsedDate;
  financialYear: string | null;
  parsedFinancialYear: ParsedFinancialYear | null;
  epistemicKind: 'reported_fact';
  disposition: FilingDisposition;
  duplicateGroupId?: string;
  duplicateOfSourceIndex?: number;
  supersededBySourceIndex?: number;
  supersededById?: string;
  supersedesSourceIndices?: number[];
  supersedesIds?: string[];
  normalizedAccounts?: NormalizedAccountsValues;
}

export interface DuplicateGroup {
  groupId: string;
  filingId: string;
  canonicalSourceIndex: number;
  duplicateSourceIndices: number[];
  allSourceIndices: number[];
  matchBasis: 'exact_normalized_content' | 'same_id_different_content';
  rawDateFormatsDiffer: boolean;
  description: string;
}

export interface RevisionChain {
  financialYear: string;
  form: 'Accounts';
  activeSourceIndex: number;
  activeId: string;
  supersededSourceIndices: number[];
  supersededIds: string[];
  resolutionReason: string;
  deltaSummary: {
    revenueDeltaInr: number;
    profitDeltaInr: number;
    revenueDeltaLakhs: number;
    profitDeltaLakhs: number;
  } | null;
}

export type FinancialYearStatus =
  | 'complete'
  | 'accounts_only'
  | 'annual_return_only'
  | 'missing_all_annual_filings';

export interface FinancialYearCoverage {
  financialYear: string;
  startYear: number;
  endYear: number;
  hasAccounts: boolean;
  hasAnnualReturn: boolean;
  status: FinancialYearStatus;
  activeAccountsSourceIndex: number | null;
  activeAccountsId: string | null;
  annualReturnSourceIndex: number | null;
  annualReturnId: string | null;
  epistemicKind: 'reported_fact' | 'suspected_anomaly';
}

export interface MissingFinancialYearGap {
  financialYear: string;
  missingForms: Array<'Accounts' | 'Annual return'>;
  kind: 'full_year_missing' | 'partial_filings_missing';
  epistemicKind: 'suspected_anomaly';
}

export type AnomalySeverity = 'high' | 'medium' | 'low' | 'info';

export type AnomalyCategory =
  | 'duplicate'
  | 'revision'
  | 'missing_period'
  | 'chronology'
  | 'unit_mismatch'
  | 'format_inconsistency';

export type AnomalyStatus =
  | 'flagged_for_investigation'
  | 'confirmed_structural'
  | 'informational';

export interface DataQualityIssue {
  id: string;
  ruleCode: string;
  category: AnomalyCategory;
  severity: AnomalySeverity;
  status: AnomalyStatus;
  epistemicKind: 'suspected_anomaly' | 'reported_fact';
  title: string;
  description: string;
  affectedFilingIds: string[];
  affectedSourceIndices: number[];
  affectedFinancialYears: string[];
  requiresInvestigation: boolean;
  evidence: Record<string, unknown>;
}

export interface IssueSummary {
  totalIssues: number;
  bySeverity: Record<AnomalySeverity, number>;
  byCategory: Record<AnomalyCategory, number>;
  requiresInvestigationCount: number;
}

export interface FinancialYearSeriesPoint {
  financialYear: string;
  startYear: number;
  status: 'reported' | 'missing';
  sourceFilingId: string | null;
  sourceIndex: number | null;
  rawUnit: FinancialUnit | null;
  rawRevenue: number | null;
  rawProfit: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  revenueLakhs: number | null;
  profitLakhs: number | null;
  revenueCrores: number | null;
  profitCrores: number | null;
  profitMarginPct: number | null;
  isLoss: boolean | null;
  revenueYoYChangePct: number | null;
  profitYoYChangePct: number | null;
  isSimulated: boolean;
  simulationNote?: string;
  epistemicKind: 'reported_fact' | 'hypothetical_correction' | 'suspected_anomaly';
}

export interface FinancialSummaryMetrics {
  epistemicKind: 'calculated_metric' | 'hypothetical_correction';
  mode: 'reported_default' | 'simulated_s1239_crores';
  yearsWithAccounts: number;
  missingFinancialYears: string[];
  totalRevenueInr: number;
  totalProfitInr: number;
  totalRevenueLakhs: number;
  totalProfitLakhs: number;
  latestFinancialYear: string | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  peakRevenueInr: { financialYear: string; amountInr: number } | null;
  lowestProfitInr: { financialYear: string; amountInr: number } | null;
  overallProfitMarginPct: number | null;
  totalShareCapitalRaisedInr: number;
  totalLoanRegisteredInr: number;
  totalLoanRepaidInr: number;
}

export interface ProcessedCompanyDataset {
  company: string;
  note?: string;
  rawDataset: RawCompanyDataset;
  rawRecords: RawFiling[];
  processedFilings: ProcessedFilingRecord[];
  timelineFilings: ProcessedFilingRecord[];
  duplicates: DuplicateGroup[];
  revisions: RevisionChain[];
  financialYearCoverage: FinancialYearCoverage[];
  missingFinancialYears: MissingFinancialYearGap[];
  issues: DataQualityIssue[];
  issueSummary: IssueSummary;
  financialSeries: FinancialYearSeriesPoint[];
  financialSummary: FinancialSummaryMetrics;
  simulatedS1239Series: FinancialYearSeriesPoint[];
  simulatedS1239Summary: FinancialSummaryMetrics;
}
