import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  formatFinancialYearFromStart,
  parseFilingDate,
  parseFinancialYear,
} from '../src/domain/dates';

describe('parseFilingDate', () => {
  it('parses ISO YYYY-MM-DD dates', () => {
    const parsed = parseFilingDate('2019-10-29');
    expect(parsed).toEqual({
      raw: '2019-10-29',
      iso: '2019-10-29',
      format: 'YYYY-MM-DD',
      year: 2019,
      month: 10,
      day: 29,
      timestampUtc: Date.UTC(2019, 9, 29),
    });
  });

  it('parses DD/MM/YYYY dates into canonical ISO', () => {
    const parsed = parseFilingDate('29/10/2019');
    expect(parsed).toEqual({
      raw: '29/10/2019',
      iso: '2019-10-29',
      format: 'DD/MM/YYYY',
      year: 2019,
      month: 10,
      day: 29,
      timestampUtc: Date.UTC(2019, 9, 29),
    });
  });

  it('rejects impossible calendar dates and unsupported formats', () => {
    expect(parseFilingDate('2021-02-29')).toBeNull();
    expect(parseFilingDate('31/04/2020')).toBeNull();
    expect(parseFilingDate('2019/10/29')).toBeNull();
    expect(parseFilingDate('')).toBeNull();
  });

  it('computes exact days between dates', () => {
    const repaid = parseFilingDate('2019-06-30')!;
    const registered = parseFilingDate('2020-01-20')!;
    expect(daysBetween(repaid, registered)).toBe(204);
  });
});

describe('parseFinancialYear', () => {
  it('parses valid Indian financial years', () => {
    expect(parseFinancialYear('2020-21')).toEqual({
      raw: '2020-21',
      startYear: 2020,
      endYear: 2021,
      canonical: '2020-21',
    });
    expect(formatFinancialYearFromStart(1999)).toBe('1999-00');
  });

  it('rejects mismatched end years', () => {
    expect(parseFinancialYear('2020-22')).toBeNull();
    expect(parseFinancialYear('2020')).toBeNull();
  });
});
