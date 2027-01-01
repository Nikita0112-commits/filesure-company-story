import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';
import filingsJson from '../filings.json';

describe('Data-quality and anomaly rules (S1190 & S1239)', () => {
  it('flags S1190 loan repayment chronological inconsistency for investigation without classifying it invalid', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const loanIssue = result.dataset.issues.find(
      (issue) => issue.ruleCode === 'LOAN_CHRONOLOGY_INCONSISTENCY'
    );
    expect(loanIssue).toBeDefined();
    expect(loanIssue?.severity).toBe('high');
    expect(loanIssue?.status).toBe('flagged_for_investigation');
    expect(loanIssue?.requiresInvestigation).toBe(true);
    expect(loanIssue?.epistemicKind).toBe('suspected_anomaly');
    expect(loanIssue?.affectedFilingIds).toEqual(['S1102', 'S1190']);
    expect(loanIssue?.evidence.autoClassifiedInvalid).toBe(false);
    expect(loanIssue?.evidence.daysEarlierThanRegistration).toBe(204);

    // S1190 remains active in processed filings and included in reported loan totals
    const s1190 = result.dataset.processedFilings.find((r) => r.id === 'S1190');
    expect(s1190?.disposition).toBe('active');
    expect(result.dataset.financialSummary.totalLoanRegisteredInr).toBe(12000000);
    expect(result.dataset.financialSummary.totalLoanRepaidInr).toBe(12000000);
  });

  it('flags S1239 suspected unit mismatch while keeping 8.91 lakhs by default', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const unitIssue = result.dataset.issues.find(
      (issue) => issue.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
    );
    expect(unitIssue).toBeDefined();
    expect(unitIssue?.severity).toBe('high');
    expect(unitIssue?.status).toBe('flagged_for_investigation');
    expect(unitIssue?.epistemicKind).toBe('suspected_anomaly');
    expect(unitIssue?.affectedFilingIds).toEqual(['S1239']);
    expect(unitIssue?.evidence.reportedRevenueRaw).toBe(8.91);
    expect(unitIssue?.evidence.reportedUnit).toBe('lakhs');
    expect(unitIssue?.evidence.candidateUnit).toBe('crores');
    expect(unitIssue?.evidence.simulatedRevenueInr).toBe(89100000);

    // Default series keeps S1239 as 8.91 lakhs
    const defaultFy2324 = result.dataset.financialSeries.find(
      (p) => p.financialYear === '2023-24'
    )!;
    expect(defaultFy2324.revenueLakhs).toBe(8.91);
    expect(defaultFy2324.revenueInr).toBe(891000);
    expect(defaultFy2324.profitInr).toBe(77000);
    expect(defaultFy2324.isSimulated).toBe(false);
    expect(defaultFy2324.epistemicKind).toBe('reported_fact');

    // Optional simulation series interprets S1239 as crores (891 lakhs)
    const simFy2324 = result.dataset.simulatedS1239Series.find(
      (p) => p.financialYear === '2023-24'
    )!;
    expect(simFy2324.revenueLakhs).toBe(891);
    expect(simFy2324.revenueInr).toBe(89100000);
    expect(simFy2324.profitInr).toBe(7700000);
    expect(simFy2324.isSimulated).toBe(true);
    expect(simFy2324.epistemicKind).toBe('hypothetical_correction');
  });

  it('provides transparent issue counts by severity and category with no invented health score', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { issueSummary } = result.dataset;
    expect(issueSummary.totalIssues).toBe(result.dataset.issues.length);
    expect(issueSummary.bySeverity.high).toBe(3); // missing FY 2020-21, S1190 chronology, S1239 unit mismatch
    expect(issueSummary.bySeverity.medium).toBe(1); // S1081 duplicate
    expect(issueSummary.bySeverity.low).toBe(2); // DD/MM/YYYY format + missing annual returns
    expect(issueSummary.bySeverity.info).toBe(1); // S1166 -> S1171 revision
    expect(issueSummary.requiresInvestigationCount).toBe(3);
    expect('healthScore' in issueSummary).toBe(false);
  });
});
