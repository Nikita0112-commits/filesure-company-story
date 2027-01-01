import { describe, expect, it } from 'vitest';
import { validateCompanyDataset } from '../src/domain/schema';

describe('JSON schema validation', () => {
  it('rejects empty string, whitespace, and malformed JSON', () => {
    const empty = validateCompanyDataset('');
    expect(empty.valid).toBe(false);
    expect(empty.issues[0]?.code).toBe('EMPTY_JSON');

    const whitespace = validateCompanyDataset('   \n  ');
    expect(whitespace.valid).toBe(false);
    expect(whitespace.issues[0]?.code).toBe('EMPTY_JSON');

    const malformed = validateCompanyDataset('{ "company": "Test", ');
    expect(malformed.valid).toBe(false);
    expect(malformed.issues[0]?.code).toBe('INVALID_JSON');
  });

  it('rejects empty object, non-object root, and empty filings array', () => {
    const emptyObj = validateCompanyDataset({});
    expect(emptyObj.valid).toBe(false);
    expect(emptyObj.issues[0]?.code).toBe('EMPTY_OBJECT');

    const arrayRoot = validateCompanyDataset([]);
    expect(arrayRoot.valid).toBe(false);
    expect(arrayRoot.issues[0]?.code).toBe('INVALID_ROOT');

    const emptyFilings = validateCompanyDataset({ company: 'Acme Pvt Ltd', filings: [] });
    expect(emptyFilings.valid).toBe(false);
    expect(emptyFilings.issues.some((i) => i.code === 'EMPTY_FILINGS')).toBe(true);
  });

  it('rejects invalid form, bad calendar dates, invalid financial year, and invalid unit', () => {
    const result = validateCompanyDataset({
      company: 'Acme Pvt Ltd',
      filings: [
        {
          id: 'F1',
          form: 'Accounts',
          filed: '2021-02-29',
          financial_year: '2020-25',
          unit: 'millions',
          revenue: '100',
          profit: null,
        },
      ],
    });

    expect(result.valid).toBe(false);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain('INVALID_FILED_DATE');
    expect(codes).toContain('INVALID_FINANCIAL_YEAR');
    expect(codes).toContain('INVALID_UNIT');
    expect(codes).toContain('INVALID_REVENUE');
    expect(codes).toContain('INVALID_PROFIT');
  });

  it('accepts zero and negative profit/revenue as valid numeric records (warning only on negative revenue)', () => {
    const result = validateCompanyDataset({
      company: 'Zero & Loss Co',
      filings: [
        {
          id: 'F1',
          form: 'Accounts',
          filed: '2020-10-15',
          financial_year: '2019-20',
          unit: 'lakhs',
          revenue: 0,
          profit: -12.5,
        },
        {
          id: 'F2',
          form: 'Accounts',
          filed: '2021-10-15',
          financial_year: '2020-21',
          unit: 'lakhs',
          revenue: -5,
          profit: 0,
        },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.issues.some((i) => i.code === 'NEGATIVE_REVENUE' && i.severity === 'warning')).toBe(true);
  });
});
