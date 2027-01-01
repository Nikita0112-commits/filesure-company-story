import { formatFinancialYearFromStart } from './dates';
import type {
  FinancialYearCoverage,
  FinancialYearStatus,
  MissingFinancialYearGap,
  ProcessedFilingRecord,
} from './types';

export interface FinancialYearCoverageResult {
  coverage: FinancialYearCoverage[];
  missingGaps: MissingFinancialYearGap[];
}

/**
 * Evaluates financial-year continuity between the earliest and latest reported
 * financial years, detecting missing full years (such as FY 2020-21) as well as
 * partial annual filing gaps without fabricating missing values.
 */
export function detectMissingFinancialYears(
  records: ProcessedFilingRecord[]
): FinancialYearCoverageResult {
  const fyStartYears: number[] = [];
  const activeAccountsByFy = new Map<string, ProcessedFilingRecord>();
  const annualReturnByFy = new Map<string, ProcessedFilingRecord>();

  for (const record of records) {
    if (record.disposition === 'duplicate') {
      continue;
    }
    if (record.parsedFinancialYear) {
      fyStartYears.push(record.parsedFinancialYear.startYear);
    }
    if (record.form === 'Accounts' && record.disposition === 'active' && record.financialYear) {
      activeAccountsByFy.set(record.financialYear, record);
    }
    if (record.form === 'Annual return' && record.financialYear) {
      annualReturnByFy.set(record.financialYear, record);
    }
  }

  if (fyStartYears.length === 0) {
    return { coverage: [], missingGaps: [] };
  }

  const minStart = Math.min(...fyStartYears);
  const maxStart = Math.max(...fyStartYears);

  const coverage: FinancialYearCoverage[] = [];
  const missingGaps: MissingFinancialYearGap[] = [];

  for (let startYear = minStart; startYear <= maxStart; startYear += 1) {
    const fy = formatFinancialYearFromStart(startYear);
    const acc = activeAccountsByFy.get(fy) ?? null;
    const ar = annualReturnByFy.get(fy) ?? null;

    const hasAccounts = acc !== null;
    const hasAnnualReturn = ar !== null;

    let status: FinancialYearStatus;
    if (hasAccounts && hasAnnualReturn) {
      status = 'complete';
    } else if (hasAccounts) {
      status = 'accounts_only';
    } else if (hasAnnualReturn) {
      status = 'annual_return_only';
    } else {
      status = 'missing_all_annual_filings';
    }

    coverage.push({
      financialYear: fy,
      startYear,
      endYear: startYear + 1,
      hasAccounts,
      hasAnnualReturn,
      status,
      activeAccountsSourceIndex: acc ? acc.sourceIndex : null,
      activeAccountsId: acc ? acc.id : null,
      annualReturnSourceIndex: ar ? ar.sourceIndex : null,
      annualReturnId: ar ? ar.id : null,
      epistemicKind:
        status === 'missing_all_annual_filings' || status === 'annual_return_only'
          ? 'suspected_anomaly'
          : 'reported_fact',
    });

    if (status === 'missing_all_annual_filings') {
      missingGaps.push({
        financialYear: fy,
        missingForms: ['Accounts', 'Annual return'],
        kind: 'full_year_missing',
        epistemicKind: 'suspected_anomaly',
      });
    } else if (status === 'accounts_only') {
      missingGaps.push({
        financialYear: fy,
        missingForms: ['Annual return'],
        kind: 'partial_filings_missing',
        epistemicKind: 'suspected_anomaly',
      });
    } else if (status === 'annual_return_only') {
      missingGaps.push({
        financialYear: fy,
        missingForms: ['Accounts'],
        kind: 'partial_filings_missing',
        epistemicKind: 'suspected_anomaly',
      });
    }
  }

  return { coverage, missingGaps };
}
