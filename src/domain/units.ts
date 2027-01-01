import { countDecimalPlaces } from './formatters';
import type {
  FinancialUnit,
  NormalizedAccountsValues,
  NormalizedMonetaryValue,
  RawAccountsFiling,
} from './types';

const UNIT_POWER_OF_TEN: Record<FinancialUnit, number> = {
  rupees: 0,
  lakhs: 5,
  crores: 7,
};

export function isFinancialUnit(value: unknown): value is FinancialUnit {
  return value === 'rupees' || value === 'lakhs' || value === 'crores';
}

/**
 * Multiplies a finite decimal number by 10^powerOfTen using string digit shifting
 * so conversions between rupees, lakhs, and crores avoid IEEE-754 rounding drift.
 */
export function scaleDecimalByPowerOfTen(value: number, powerOfTen: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Cannot scale non-finite number: ${value}`);
  }
  if (value === 0) {
    return 0;
  }

  const isNegative = value < 0;
  const absStr = expandScientificNotation(String(Math.abs(value)));
  const dotIdx = absStr.indexOf('.');
  const intPart = dotIdx === -1 ? absStr : absStr.slice(0, dotIdx);
  const fracPart = dotIdx === -1 ? '' : absStr.slice(dotIdx + 1);

  const digits = (intPart + fracPart).replace(/^0+/, '') || '0';
  if (digits === '0') {
    return 0;
  }

  // Position of decimal point from the start of `intPart + fracPart`
  const rawDigits = intPart + fracPart;
  const newDecimalPos = intPart.length + powerOfTen;

  let resultStr: string;
  if (newDecimalPos <= 0) {
    resultStr = `0.${'0'.repeat(-newDecimalPos)}${rawDigits}`;
  } else if (newDecimalPos >= rawDigits.length) {
    resultStr = `${rawDigits}${'0'.repeat(newDecimalPos - rawDigits.length)}`;
  } else {
    resultStr = `${rawDigits.slice(0, newDecimalPos)}.${rawDigits.slice(newDecimalPos)}`;
  }

  const parsed = Number(isNegative ? `-${resultStr}` : resultStr);
  return Object.is(parsed, -0) ? 0 : parsed;
}

function expandScientificNotation(numStr: string): string {
  const match = /^(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(numStr);
  if (!match) {
    return numStr;
  }
  const intPart = match[1] ?? '0';
  const fracPart = match[2] ?? '';
  const exp = Number(match[3]);
  const digits = intPart + fracPart;
  const newPos = intPart.length + exp;

  if (newPos <= 0) {
    return `0.${'0'.repeat(-newPos)}${digits}`;
  }
  if (newPos >= digits.length) {
    return `${digits}${'0'.repeat(newPos - digits.length)}`;
  }
  return `${digits.slice(0, newPos)}.${digits.slice(newPos)}`;
}

/**
 * Normalizes a raw monetary figure into INR, lakhs, and crores while preserving
 * the original raw value, unit, and decimal precision.
 */
export function normalizeMonetaryValue(
  rawValue: number,
  rawUnit: FinancialUnit,
  epistemicKind: 'reported_fact' | 'hypothetical_correction' = 'reported_fact'
): NormalizedMonetaryValue {
  const power = UNIT_POWER_OF_TEN[rawUnit];
  const rawDecimalPlaces = countDecimalPlaces(rawValue);

  return {
    rawValue: Object.is(rawValue, -0) ? 0 : rawValue,
    rawUnit,
    rawDecimalPlaces,
    inr: scaleDecimalByPowerOfTen(rawValue, power),
    lakhs: scaleDecimalByPowerOfTen(rawValue, power - 5),
    crores: scaleDecimalByPowerOfTen(rawValue, power - 7),
    epistemicKind,
  };
}

export function normalizeAccountsValues(
  filing: RawAccountsFiling,
  unitOverride?: FinancialUnit,
  epistemicKind: 'reported_fact' | 'hypothetical_correction' = 'reported_fact'
): NormalizedAccountsValues {
  const effectiveUnit = unitOverride ?? filing.unit;
  return {
    reportedUnit: effectiveUnit,
    revenue: normalizeMonetaryValue(filing.revenue, effectiveUnit, epistemicKind),
    profit: normalizeMonetaryValue(filing.profit, effectiveUnit, epistemicKind),
  };
}
