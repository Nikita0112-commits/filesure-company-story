import type { DateInputFormat, ParsedDate, ParsedFinancialYear } from './types';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DD_MM_YYYY_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses either ISO (`YYYY-MM-DD`) or Indian slash (`DD/MM/YYYY`) filing dates
 * into a canonical UTC-normalized `ParsedDate`, rejecting invalid calendar dates.
 */
export function parseFilingDate(raw: string): ParsedDate | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  let year: number;
  let month: number;
  let day: number;
  let format: DateInputFormat;

  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
    format = 'YYYY-MM-DD';
  } else {
    const slashMatch = DD_MM_YYYY_RE.exec(trimmed);
    if (!slashMatch) {
      return null;
    }
    day = Number(slashMatch[1]);
    month = Number(slashMatch[2]);
    year = Number(slashMatch[3]);
    format = 'DD/MM/YYYY';
  }

  if (!isValidCalendarDate(year, month, day)) {
    return null;
  }

  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timestampUtc = Date.UTC(year, month - 1, day);

  return {
    raw,
    iso,
    format,
    year,
    month,
    day,
    timestampUtc,
  };
}

/**
 * Parses an Indian financial year string (`YYYY-YY`, e.g. `2021-22`).
 */
export function parseFinancialYear(raw: string): ParsedFinancialYear | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  const match = FY_RE.exec(trimmed);
  if (!match) {
    return null;
  }
  const startYear = Number(match[1]);
  const endTwoDigits = Number(match[2]);
  if ((startYear + 1) % 100 !== endTwoDigits) {
    return null;
  }
  const endYear = startYear + 1;
  return {
    raw,
    startYear,
    endYear,
    canonical: formatFinancialYearFromStart(startYear),
  };
}

export function formatFinancialYearFromStart(startYear: number): string {
  const endTwoDigits = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwoDigits}`;
}

export function compareParsedDates(a: ParsedDate, b: ParsedDate): number {
  return a.timestampUtc - b.timestampUtc;
}

export function daysBetween(earlier: ParsedDate, later: ParsedDate): number {
  return Math.round((later.timestampUtc - earlier.timestampUtc) / 86_400_000);
}
