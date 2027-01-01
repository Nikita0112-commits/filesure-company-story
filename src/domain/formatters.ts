import type { FinancialUnit } from './types';

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const indianNumberFormatterCache = new Map<string, Intl.NumberFormat>();

function getIndianFormatter(minimumFractionDigits: number, maximumFractionDigits: number): Intl.NumberFormat {
  const key = `${minimumFractionDigits}:${maximumFractionDigits}`;
  let fmt = indianNumberFormatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits,
      maximumFractionDigits,
    });
    indianNumberFormatterCache.set(key, fmt);
  }
  return fmt;
}

/**
 * Formats an amount in Indian Rupees using the Indian numbering system (12,00,000).
 * Preserves sign cleanly as `-₹1,84,000` for negative amounts.
 */
export function formatInr(
  amountInr: number,
  options: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {}
): string {
  if (!Number.isFinite(amountInr)) {
    return '—';
  }
  const minDigits = options.minimumFractionDigits ?? (Number.isInteger(amountInr) ? 0 : 2);
  const maxDigits = options.maximumFractionDigits ?? 2;
  const isNegative = amountInr < 0;
  const abs = Math.abs(amountInr);
  const formatted = getIndianFormatter(minDigits, Math.max(minDigits, maxDigits)).format(abs);
  return isNegative ? `-₹${formatted}` : `₹${formatted}`;
}

/**
 * Formats a value in lakhs (e.g. `₹214.70 L` or `₹214.7 L`), preserving negative sign.
 */
export function formatLakhs(
  amountLakhs: number,
  options: { maximumFractionDigits?: number; suffix?: string } = {}
): string {
  if (!Number.isFinite(amountLakhs)) {
    return '—';
  }
  const maxDigits = options.maximumFractionDigits ?? 2;
  const suffix = options.suffix ?? 'L';
  const isNegative = amountLakhs < 0;
  const abs = Math.abs(amountLakhs);
  const formatted = getIndianFormatter(0, maxDigits).format(abs);
  return isNegative ? `-₹${formatted} ${suffix}` : `₹${formatted} ${suffix}`;
}

/**
 * Formats a value in crores (e.g. `₹6.38 Cr`), preserving negative sign.
 */
export function formatCrores(
  amountCrores: number,
  options: { maximumFractionDigits?: number; suffix?: string } = {}
): string {
  if (!Number.isFinite(amountCrores)) {
    return '—';
  }
  const maxDigits = options.maximumFractionDigits ?? 2;
  const suffix = options.suffix ?? 'Cr';
  const isNegative = amountCrores < 0;
  const abs = Math.abs(amountCrores);
  const formatted = getIndianFormatter(0, maxDigits).format(abs);
  return isNegative ? `-₹${formatted} ${suffix}` : `₹${formatted} ${suffix}`;
}

/**
 * Formats a raw reported financial figure using its original unit and exact decimal precision.
 */
export function formatRawFinancialValue(
  rawValue: number,
  unit: FinancialUnit,
  rawDecimalPlaces?: number
): string {
  if (!Number.isFinite(rawValue)) {
    return '—';
  }
  const decimals = rawDecimalPlaces ?? countDecimalPlaces(rawValue);
  if (unit === 'rupees') {
    return formatInr(rawValue, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  const isNegative = rawValue < 0;
  const abs = Math.abs(rawValue);
  const formatted = getIndianFormatter(decimals, decimals).format(abs);
  const unitLabel = unit === 'lakhs' ? 'lakhs' : 'crores';
  return isNegative ? `-₹${formatted} ${unitLabel}` : `₹${formatted} ${unitLabel}`;
}

/**
 * Formats an INR value in a compact Indian scale (Cr / L / ₹) for display summaries.
 */
export function formatCompactIndianCurrency(amountInr: number): string {
  if (!Number.isFinite(amountInr)) {
    return '—';
  }
  const abs = Math.abs(amountInr);
  if (abs >= 10_000_000) {
    return formatCrores(amountInr / 10_000_000, { maximumFractionDigits: 2 });
  }
  if (abs >= 100_000) {
    return formatLakhs(amountInr / 100_000, { maximumFractionDigits: 2 });
  }
  return formatInr(amountInr, { maximumFractionDigits: 2 });
}

/**
 * Formats an ISO date string (`YYYY-MM-DD`) to Indian display format (`DD MMM YYYY`, e.g., `29 Oct 2019`)
 * or numeric `DD/MM/YYYY`.
 */
export function formatIndianDate(
  isoDate: string,
  style: 'medium' | 'numeric' = 'medium'
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return isoDate;
  }
  if (style === 'numeric') {
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  }
  const monthName = MONTH_ABBR[month - 1];
  return `${String(day).padStart(2, '0')} ${monthName} ${year}`;
}

export function countDecimalPlaces(value: number): number {
  if (!Number.isFinite(value) || Number.isInteger(value)) {
    return 0;
  }
  const str = String(value);
  const expIdx = str.indexOf('e-');
  if (expIdx !== -1) {
    const mantissa = str.slice(0, expIdx);
    const exp = Number(str.slice(expIdx + 2));
    const dotIdx = mantissa.indexOf('.');
    const mantissaDecimals = dotIdx === -1 ? 0 : mantissa.length - dotIdx - 1;
    return mantissaDecimals + exp;
  }
  const dotIdx = str.indexOf('.');
  return dotIdx === -1 ? 0 : str.length - dotIdx - 1;
}
