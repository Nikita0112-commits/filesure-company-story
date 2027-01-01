import { formatInr, formatRawFinancialValue } from './formatters';
import { getIssuesForRecord } from './queries';
import type { ProcessedCompanyDataset, ProcessedFilingRecord } from './types';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function summarizeDetailsForCsv(record: ProcessedFilingRecord): string {
  const raw = record.raw;
  switch (raw.form) {
    case 'Incorporation':
      return `Directors: ${raw.directors.join('; ')}`;
    case 'Accounts':
      return `Rev ${formatRawFinancialValue(raw.revenue, raw.unit)}, Profit ${formatRawFinancialValue(raw.profit, raw.unit)}`;
    case 'Annual return':
      return `${raw.shareholders} shareholders`;
    case 'Share allotment':
      return `${raw.shares} shares allotted`;
    case 'Loan registered':
    case 'Loan repaid':
      return `${raw.lender}: ${formatInr(raw.amount_inr)}`;
    case 'Director joined':
    case 'Director left':
      return raw.name;
  }
}

/**
 * Generates an RFC 4180 CSV export (with UTF-8 BOM for Excel compatibility)
 * preserving all raw and normalized values without discarding duplicate or
 * superseded records.
 */
export function generateFilingLedgerCsv(
  dataset: ProcessedCompanyDataset,
  records: ProcessedFilingRecord[] = dataset.processedFilings
): string {
  const headers = [
    'Row',
    'Source_Index',
    'Filing_ID',
    'Form',
    'Raw_Filed_Date',
    'Canonical_ISO_Date',
    'Date_Format',
    'Financial_Year',
    'Disposition',
    'Superseded_By',
    'Duplicate_Of_Source_Index',
    'Raw_Unit',
    'Raw_Revenue',
    'Raw_Profit',
    'Normalized_Revenue_INR',
    'Normalized_Profit_INR',
    'Capital_or_Raised_INR',
    'Loan_Amount_INR',
    'Lender',
    'Shareholders',
    'Summary',
    'Raw_Note',
    'Anomaly_Flag_Count',
    'Anomaly_Rules',
  ];

  const rows = records.map((record) => {
    const raw = record.raw;
    const issues = getIssuesForRecord(dataset, record);
    const acc = record.normalizedAccounts;

    const capitalOrRaised =
      raw.form === 'Incorporation'
        ? raw.capital_inr
        : raw.form === 'Share allotment'
          ? raw.raised_inr
          : '';
    const loanAmount =
      raw.form === 'Loan registered' || raw.form === 'Loan repaid' ? raw.amount_inr : '';
    const lender =
      raw.form === 'Loan registered' || raw.form === 'Loan repaid' ? raw.lender : '';
    const shareholders = raw.form === 'Annual return' ? raw.shareholders : '';

    const cells = [
      record.sourceIndex + 1,
      record.sourceIndex,
      record.id,
      record.form,
      raw.filed,
      record.filedDate.iso,
      record.filedDate.format,
      record.financialYear ?? '',
      record.disposition,
      record.supersededById ?? '',
      record.duplicateOfSourceIndex !== undefined ? record.duplicateOfSourceIndex : '',
      acc ? acc.reportedUnit : '',
      acc ? acc.revenue.rawValue : '',
      acc ? acc.profit.rawValue : '',
      acc ? acc.revenue.inr : '',
      acc ? acc.profit.inr : '',
      capitalOrRaised,
      loanAmount,
      lender,
      shareholders,
      summarizeDetailsForCsv(record),
      raw.note ?? '',
      issues.length,
      issues.map((i) => i.ruleCode).join('; '),
    ];

    return cells.map(escapeCsvCell).join(',');
  });

  return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

export function sanitizeDownloadFilename(companyName: string): string {
  const slug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'company-filings';
}
