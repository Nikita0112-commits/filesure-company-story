import { describe, expect, it } from 'vitest';
import { processCompanyDataset } from '../src/domain/pipeline';
import filingsJson from '../filings.json';

describe('Duplicate detection (S1081)', () => {
  it('detects S1081 duplicate with differing date formats without discarding either raw record', () => {
    const result = processCompanyDataset(filingsJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { dataset } = result;
    expect(dataset.rawRecords).toHaveLength(19);
    expect(dataset.processedFilings).toHaveLength(19);

    expect(dataset.duplicates).toHaveLength(1);
    const s1081Dup = dataset.duplicates[0]!;
    expect(s1081Dup.filingId).toBe('S1081');
    expect(s1081Dup.matchBasis).toBe('exact_normalized_content');
    expect(s1081Dup.rawDateFormatsDiffer).toBe(true);
    expect(s1081Dup.allSourceIndices).toEqual([6, 7]);
    // Prefers ISO YYYY-MM-DD (index 7) as canonical and marks DD/MM/YYYY (index 6) as duplicate
    expect(s1081Dup.canonicalSourceIndex).toBe(7);
    expect(s1081Dup.duplicateSourceIndices).toEqual([6]);

    const idx6 = dataset.processedFilings[6]!;
    const idx7 = dataset.processedFilings[7]!;
    expect(idx6.raw.filed).toBe('29/10/2019');
    expect(idx6.filedDate.iso).toBe('2019-10-29');
    expect(idx6.disposition).toBe('duplicate');
    expect(idx6.duplicateOfSourceIndex).toBe(7);

    expect(idx7.raw.filed).toBe('2019-10-29');
    expect(idx7.disposition).toBe('active');
    expect(idx7.duplicateGroupId).toBe('dup:S1081');
  });
});
