import { detectDataQualityIssues } from './anomalies';
import { buildFinancialSeries, summarizeFinancials } from './calculations';
import { compareParsedDates, parseFilingDate, parseFinancialYear } from './dates';
import { detectDuplicateFilings } from './duplicates';
import { detectMissingFinancialYears } from './financialYears';
import { resolveRevisedFilings } from './revisions';
import { validateCompanyDataset } from './schema';
import type {
  ProcessedCompanyDataset,
  ProcessedFilingRecord,
  SchemaValidationResult,
} from './types';
import { normalizeAccountsValues } from './units';

export type ProcessDatasetResult =
  | { ok: true; dataset: ProcessedCompanyDataset; validation: SchemaValidationResult }
  | { ok: false; validation: SchemaValidationResult };

/**
 * Validates and transforms raw company filings JSON into a traceable processed dataset
 * while preserving every original record and distinguishing reported facts,
 * calculated metrics, suspected anomalies, and hypothetical corrections.
 */
export function processCompanyDataset(input: unknown): ProcessDatasetResult {
  const validation = validateCompanyDataset(input);
  if (!validation.valid || !validation.data) {
    return { ok: false, validation };
  }

  const rawDataset = validation.data;
  const rawRecords = rawDataset.filings;

  const initialRecords: ProcessedFilingRecord[] = rawRecords.map((raw, sourceIndex) => {
    const filedDate = parseFilingDate(raw.filed);
    if (!filedDate) {
      throw new Error(`Unexpected invalid date at index ${sourceIndex}: ${raw.filed}`);
    }
    const financialYear = raw.financial_year ?? null;
    const parsedFinancialYear = financialYear ? parseFinancialYear(financialYear) : null;

    return {
      sourceIndex,
      id: raw.id,
      form: raw.form,
      raw,
      filedDate,
      financialYear,
      parsedFinancialYear,
      epistemicKind: 'reported_fact',
      disposition: 'active',
      normalizedAccounts: raw.form === 'Accounts' ? normalizeAccountsValues(raw) : undefined,
    };
  });

  const duplicateResult = detectDuplicateFilings(initialRecords);
  const revisionResult = resolveRevisedFilings(duplicateResult.records);
  const processedFilings = revisionResult.records;

  const timelineFilings = [...processedFilings].sort((a, b) => {
    const dateCmp = compareParsedDates(a.filedDate, b.filedDate);
    return dateCmp !== 0 ? dateCmp : a.sourceIndex - b.sourceIndex;
  });

  const fyResult = detectMissingFinancialYears(processedFilings);
  const anomalyResult = detectDataQualityIssues({
    records: processedFilings,
    duplicates: duplicateResult.duplicates,
    revisions: revisionResult.revisions,
    missingGaps: fyResult.missingGaps,
  });

  const financialSeries = buildFinancialSeries({
    coverage: fyResult.coverage,
    records: processedFilings,
    issues: anomalyResult.issues,
    simulateUnitMismatchAsCrores: false,
  });

  const financialSummary = summarizeFinancials(
    financialSeries,
    processedFilings,
    'reported_default'
  );

  const simulatedS1239Series = buildFinancialSeries({
    coverage: fyResult.coverage,
    records: processedFilings,
    issues: anomalyResult.issues,
    simulateUnitMismatchAsCrores: true,
  });

  const simulatedS1239Summary = summarizeFinancials(
    simulatedS1239Series,
    processedFilings,
    'simulated_s1239_crores'
  );

  return {
    ok: true,
    validation,
    dataset: {
      company: rawDataset.company,
      note: rawDataset.note,
      rawDataset,
      rawRecords,
      processedFilings,
      timelineFilings,
      duplicates: duplicateResult.duplicates,
      revisions: revisionResult.revisions,
      financialYearCoverage: fyResult.coverage,
      missingFinancialYears: fyResult.missingGaps,
      issues: anomalyResult.issues,
      issueSummary: anomalyResult.summary,
      financialSeries,
      financialSummary,
      simulatedS1239Series,
      simulatedS1239Summary,
    },
  };
}
