import { describe, expect, it } from 'vitest';
import { normalizeAccountsValues, normalizeMonetaryValue, scaleDecimalByPowerOfTen } from '../src/domain/units';
import type { RawAccountsFiling } from '../src/domain/types';

describe('Financial unit conversions', () => {
  it('converts rupees, lakhs, and crores without floating-point drift', () => {
    const inRupees = normalizeMonetaryValue(1840000, 'rupees');
    expect(inRupees.inr).toBe(1840000);
    expect(inRupees.lakhs).toBe(18.4);
    expect(inRupees.crores).toBe(0.184);
    expect(inRupees.rawValue).toBe(1840000);
    expect(inRupees.rawDecimalPlaces).toBe(0);

    const inLakhs = normalizeMonetaryValue(8.91, 'lakhs');
    expect(inLakhs.inr).toBe(891000);
    expect(inLakhs.lakhs).toBe(8.91);
    expect(inLakhs.crores).toBe(0.0891);
    expect(inLakhs.rawDecimalPlaces).toBe(2);

    const inCrores = normalizeMonetaryValue(6.38, 'crores');
    expect(inCrores.inr).toBe(63800000);
    expect(inCrores.lakhs).toBe(638);
    expect(inCrores.crores).toBe(6.38);
    expect(inCrores.rawDecimalPlaces).toBe(2);
  });

  it('handles negative and zero financial values accurately', () => {
    const negRupees = normalizeMonetaryValue(-310000, 'rupees');
    expect(negRupees.inr).toBe(-310000);
    expect(negRupees.lakhs).toBe(-3.1);
    expect(negRupees.crores).toBe(-0.031);

    const negLakhs = normalizeMonetaryValue(-22.6, 'lakhs');
    expect(negLakhs.inr).toBe(-2260000);
    expect(negLakhs.lakhs).toBe(-22.6);

    const zeroLakhs = normalizeMonetaryValue(0, 'lakhs');
    expect(zeroLakhs.inr).toBe(0);
    expect(zeroLakhs.lakhs).toBe(0);
    expect(zeroLakhs.crores).toBe(0);

    const negZero = normalizeMonetaryValue(-0, 'crores');
    expect(Object.is(negZero.inr, 0)).toBe(true);
    expect(Object.is(negZero.rawValue, 0)).toBe(true);
  });

  it('preserves precision in scaleDecimalByPowerOfTen for tricky decimals', () => {
    expect(scaleDecimalByPowerOfTen(0.54, 7)).toBe(5400000);
    expect(scaleDecimalByPowerOfTen(0.77, 5)).toBe(77000);
    expect(scaleDecimalByPowerOfTen(1124.6, 5)).toBe(112460000);
  });

  it('supports optional unit override for hypothetical simulation without mutating raw filing', () => {
    const s1239: RawAccountsFiling = {
      id: 'S1239',
      form: 'Accounts',
      filed: '2024-10-30',
      financial_year: '2023-24',
      unit: 'lakhs',
      revenue: 8.91,
      profit: 0.77,
    };

    const defaultNorm = normalizeAccountsValues(s1239);
    expect(defaultNorm.revenue.inr).toBe(891000);
    expect(defaultNorm.revenue.epistemicKind).toBe('reported_fact');

    const simNorm = normalizeAccountsValues(s1239, 'crores', 'hypothetical_correction');
    expect(simNorm.revenue.inr).toBe(89100000);
    expect(simNorm.revenue.lakhs).toBe(891);
    expect(simNorm.profit.inr).toBe(7700000);
    expect(simNorm.revenue.epistemicKind).toBe('hypothetical_correction');
    expect(s1239.unit).toBe('lakhs');
  });
});
