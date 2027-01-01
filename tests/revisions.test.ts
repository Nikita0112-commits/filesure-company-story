import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';
import filingsJson from '../filings.json';

describe('Revised filing resolution (S1166 -> S1171)', () => {
  it('resolves S1171 as active and preserves S1166 as superseded with delta summary', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { dataset } = result;
    expect(dataset.revisions).toHaveLength(1);

    const rev = dataset.revisions[0]!;
    expect(rev.financialYear).toBe('2021-22');
    expect(rev.activeId).toBe('S1171');
    expect(rev.supersededIds).toEqual(['S1166']);
    expect(rev.deltaSummary).toEqual({
      revenueDeltaInr: 1000000,
      profitDeltaInr: -170000,
      revenueDeltaLakhs: 10,
      profitDeltaLakhs: -1.7,
    });

    const s1166 = dataset.processedFilings.find((r) => r.id === 'S1166')!;
    const s1171 = dataset.processedFilings.find((r) => r.id === 'S1171')!;

    expect(s1166.disposition).toBe('superseded');
    expect(s1166.supersededById).toBe('S1171');
    expect(s1166.normalizedAccounts?.revenue.lakhs).toBe(402.9);

    expect(s1171.disposition).toBe('active');
    expect(s1171.supersedesIds).toEqual(['S1166']);
    expect(s1171.normalizedAccounts?.revenue.lakhs).toBe(412.9);
  });
});
