import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';
import filingsJson from '../filings.json';

describe('Missing financial-year detection (FY 2020-21)', () => {
  it('detects FY 2020-21 as completely missing without inventing figures', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { dataset } = result;
    const fy2020 = dataset.financialYearCoverage.find(
      (fy) => fy.financialYear === '2020-21'
    );
    expect(fy2020).toBeDefined();
    expect(fy2020?.hasAccounts).toBe(false);
    expect(fy2020?.hasAnnualReturn).toBe(false);
    expect(fy2020?.status).toBe('missing_all_annual_filings');
    expect(fy2020?.activeAccountsSourceIndex).toBeNull();

    const fullGap = dataset.missingFinancialYears.find(
      (g) => g.financialYear === '2020-21'
    );
    expect(fullGap).toEqual({
      financialYear: '2020-21',
      missingForms: ['Accounts', 'Annual return'],
      kind: 'full_year_missing',
      epistemicKind: 'suspected_anomaly',
    });

    const missingPoint = dataset.financialSeries.find(
      (p) => p.financialYear === '2020-21'
    );
    expect(missingPoint?.status).toBe('missing');
    expect(missingPoint?.revenueInr).toBeNull();
    expect(missingPoint?.profitInr).toBeNull();

    // FY 2021-22 immediately follows missing FY 2020-21, so YoY must be null rather than interpolated
    const fy2021 = dataset.financialSeries.find((p) => p.financialYear === '2021-22');
    expect(fy2021?.revenueYoYChangePct).toBeNull();
  });
});
