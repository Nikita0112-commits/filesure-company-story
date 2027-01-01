import { describe, expect, it } from 'vitest';
import {
  formatCompactIndianCurrency,
  formatCrores,
  formatIndianDate,
  formatInr,
  formatLakhs,
  formatRawFinancialValue,
} from '../src/domain/formatters';

describe('Indian currency and date formatters', () => {
  it('formats INR with Indian digit grouping and negative sign placement', () => {
    expect(formatInr(100000)).toBe('₹1,00,000');
    expect(formatInr(12000000)).toBe('₹1,20,00,000');
    expect(formatInr(-310000)).toBe('-₹3,10,000');
    expect(formatInr(0)).toBe('₹0');
  });

  it('formats lakhs, crores, and compact currency cleanly', () => {
    expect(formatLakhs(214.7)).toBe('₹214.7 L');
    expect(formatLakhs(-22.6)).toBe('-₹22.6 L');
    expect(formatCrores(6.38)).toBe('₹6.38 Cr');
    expect(formatCompactIndianCurrency(12000000)).toBe('₹1.2 Cr');
    expect(formatCompactIndianCurrency(891000)).toBe('₹8.91 L');
    expect(formatCompactIndianCurrency(-310000)).toBe('-₹3.1 L');
  });

  it('preserves raw financial precision when formatting raw values', () => {
    expect(formatRawFinancialValue(8.91, 'lakhs')).toBe('₹8.91 lakhs');
    expect(formatRawFinancialValue(6.38, 'crores')).toBe('₹6.38 crores');
    expect(formatRawFinancialValue(-310000, 'rupees')).toBe('-₹3,10,000');
    expect(formatRawFinancialValue(0, 'lakhs', 2)).toBe('₹0.00 lakhs');
  });

  it('formats ISO dates into Indian medium and numeric styles', () => {
    expect(formatIndianDate('2019-10-29', 'medium')).toBe('29 Oct 2019');
    expect(formatIndianDate('2019-10-29', 'numeric')).toBe('29/10/2019');
  });
});
