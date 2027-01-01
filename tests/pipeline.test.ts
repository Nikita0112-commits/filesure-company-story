import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';
import filingsJson from '../filings.json';

describe('Full pipeline integration with filings.json', () => {
  it('processes Tarangini Packaging Private Limited with full traceability and preserved raw values', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { dataset } = result;
    expect(dataset.company).toBe('Tarangini Packaging Private Limited');
    expect(dataset.rawRecords).toHaveLength(19);
    expect(dataset.processedFilings).toHaveLength(19);
    expect(dataset.timelineFilings).toHaveLength(19);

    // Chronological timeline begins with Incorporation (2016-07-11) and ends with S1266 (2025-10-30)
    expect(dataset.timelineFilings[0]?.id).toBe('S1001');
    expect(dataset.timelineFilings[dataset.timelineFilings.length - 1]?.id).toBe('S1266');

    // S1190 (2019-06-30) appears chronologically before S1102 (2020-01-20) on timeline
    const s1190Pos = dataset.timelineFilings.findIndex((r) => r.id === 'S1190');
    const s1102Pos = dataset.timelineFilings.findIndex((r) => r.id === 'S1102');
    expect(s1190Pos).toBeLessThan(s1102Pos);

    // Reported financial summary defaults S1239 to 8.91 lakhs
    expect(dataset.financialSummary.yearsWithAccounts).toBe(8);
    expect(dataset.financialSummary.missingFinancialYears).toEqual(['2020-21']);
    expect(dataset.financialSummary.latestFinancialYear).toBe('2024-25');
    expect(dataset.financialSummary.latestRevenueInr).toBe(112460000);
    expect(dataset.financialSummary.latestProfitInr).toBe(10230000);
    expect(dataset.financialSummary.totalShareCapitalRaisedInr).toBe(4600000);

    // Default vs simulated S1239 crores totals differ by exactly (891 - 8.91) lakhs = 882.09 lakhs
    const revenueDiffLakhs =
      dataset.simulatedS1239Summary.totalRevenueLakhs -
      dataset.financialSummary.totalRevenueLakhs;
    expect(revenueDiffLakhs).toBeCloseTo(882.09, 6);
  });
});
