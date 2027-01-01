import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';

describe('Financial calculations with negative and zero values', () => {
  it('handles zero revenue, zero profit, negative profit, and negative revenue safely', () => {
    const result = processCompanyDataset({
      company: 'Edge Case Industries Pvt Ltd',
      filings: [
        {
          id: 'E1',
          form: 'Accounts',
          filed: '2020-10-15',
          financial_year: '2019-20',
          unit: 'lakhs',
          revenue: 0,
          profit: -5.5,
        },
        {
          id: 'E2',
          form: 'Accounts',
          filed: '2021-10-15',
          financial_year: '2020-21',
          unit: 'lakhs',
          revenue: 100,
          profit: 0,
        },
        {
          id: 'E3',
          form: 'Accounts',
          filed: '2022-10-15',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 150,
          profit: 15,
        },
        {
          id: 'E4',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: -10,
          profit: -12,
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [y19, y20, y21, y22] = result.dataset.financialSeries;

    // Zero revenue -> margin is null (avoid division by zero), loss is true
    expect(y19?.revenueInr).toBe(0);
    expect(y19?.profitInr).toBe(-550000);
    expect(y19?.profitMarginPct).toBeNull();
    expect(y19?.isLoss).toBe(true);

    // Prior revenue was 0 -> revenueYoYChangePct is null; profit is 0 -> margin 0%, isLoss false
    expect(y20?.revenueYoYChangePct).toBeNull();
    expect(y20?.profitMarginPct).toBe(0);
    expect(y20?.isLoss).toBe(false);

    // Prior revenue > 0 (100 -> 150 = +50%), prior profit was 0 so profitYoYChangePct is null
    expect(y21?.revenueYoYChangePct).toBe(50);
    expect(y21?.profitYoYChangePct).toBeNull();
    expect(y21?.profitMarginPct).toBe(10);

    // Negative revenue flagged by anomaly rules
    expect(y22?.revenueInr).toBe(-1000000);
    expect(
      result.dataset.issues.some((i) => i.ruleCode === 'NEGATIVE_REVENUE')
    ).toBe(true);
  });
});
