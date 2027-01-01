import { parseFilingDate, parseFinancialYear } from './dates';
import type {
  KnownFilingForm,
  RawCompanyDataset,
  RawFiling,
  SchemaValidationIssue,
  SchemaValidationResult,
} from './types';
import { isFinancialUnit } from './units';

const KNOWN_FORMS: ReadonlySet<KnownFilingForm> = new Set([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director left',
  'Director joined',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Parses (if given a JSON string) and validates the company filings payload
 * without mutating the original records.
 */
export function validateCompanyDataset(input: unknown): SchemaValidationResult {
  let parsed: unknown = input;
  const issues: SchemaValidationIssue[] = [];

  if (typeof input === 'string') {
    if (input.trim().length === 0) {
      return {
        valid: false,
        issues: [
          {
            path: '$',
            code: 'EMPTY_JSON',
            message: 'Input JSON string is empty.',
            severity: 'error',
          },
        ],
        data: null,
      };
    }
    try {
      parsed = JSON.parse(input) as unknown;
    } catch (err) {
      return {
        valid: false,
        issues: [
          {
            path: '$',
            code: 'INVALID_JSON',
            message: err instanceof Error ? `Malformed JSON: ${err.message}` : 'Malformed JSON input.',
            severity: 'error',
          },
        ],
        data: null,
      };
    }
  }

  if (!isPlainObject(parsed)) {
    return {
      valid: false,
      issues: [
        {
          path: '$',
          code: 'INVALID_ROOT',
          message: 'Root JSON value must be an object with "company" and "filings".',
          severity: 'error',
        },
      ],
      data: null,
    };
  }

  if (Object.keys(parsed).length === 0) {
    return {
      valid: false,
      issues: [
        {
          path: '$',
          code: 'EMPTY_OBJECT',
          message: 'JSON object is empty; expected "company" and "filings".',
          severity: 'error',
        },
      ],
      data: null,
    };
  }

  if (!isNonEmptyString(parsed.company)) {
    issues.push({
      path: '$.company',
      code: 'INVALID_COMPANY',
      message: '"company" must be a non-empty string.',
      severity: 'error',
    });
  }

  if (parsed.note !== undefined && typeof parsed.note !== 'string') {
    issues.push({
      path: '$.note',
      code: 'INVALID_NOTE',
      message: '"note" must be a string when present.',
      severity: 'error',
    });
  }

  if (!Array.isArray(parsed.filings)) {
    issues.push({
      path: '$.filings',
      code: 'INVALID_FILINGS',
      message: '"filings" must be an array.',
      severity: 'error',
    });
  } else if (parsed.filings.length === 0) {
    issues.push({
      path: '$.filings',
      code: 'EMPTY_FILINGS',
      message: '"filings" array is empty; at least one filing is required.',
      severity: 'error',
    });
  } else {
    parsed.filings.forEach((item, index) => {
      validateFilingItem(item, index, issues);
    });
  }

  const hasErrors = issues.some((issue) => issue.severity === 'error');
  return {
    valid: !hasErrors,
    issues,
    data: hasErrors ? null : (parsed as unknown as RawCompanyDataset),
  };
}

function validateFilingItem(
  item: unknown,
  index: number,
  issues: SchemaValidationIssue[]
): void {
  const basePath = `$.filings[${index}]`;
  if (!isPlainObject(item)) {
    issues.push({
      path: basePath,
      code: 'INVALID_FILING_OBJECT',
      message: 'Each filing must be a JSON object.',
      severity: 'error',
    });
    return;
  }

  if (!isNonEmptyString(item.id)) {
    issues.push({
      path: `${basePath}.id`,
      code: 'INVALID_FILING_ID',
      message: 'Filing "id" must be a non-empty string.',
      severity: 'error',
    });
  }

  if (!isNonEmptyString(item.form) || !KNOWN_FORMS.has(item.form as KnownFilingForm)) {
    issues.push({
      path: `${basePath}.form`,
      code: 'INVALID_FILING_FORM',
      message: `Filing "form" must be one of: ${Array.from(KNOWN_FORMS).join(', ')}.`,
      severity: 'error',
    });
  }

  if (!isNonEmptyString(item.filed) || parseFilingDate(item.filed) === null) {
    issues.push({
      path: `${basePath}.filed`,
      code: 'INVALID_FILED_DATE',
      message: 'Filing "filed" must be a valid YYYY-MM-DD or DD/MM/YYYY calendar date.',
      severity: 'error',
    });
  }

  if (item.note !== undefined && typeof item.note !== 'string') {
    issues.push({
      path: `${basePath}.note`,
      code: 'INVALID_FILING_NOTE',
      message: 'Filing "note" must be a string when provided.',
      severity: 'error',
    });
  }

  const form = item.form as RawFiling['form'];
  if (form === 'Accounts' || form === 'Annual return') {
    if (!isNonEmptyString(item.financial_year) || parseFinancialYear(item.financial_year) === null) {
      issues.push({
        path: `${basePath}.financial_year`,
        code: 'INVALID_FINANCIAL_YEAR',
        message: `${form} filing requires a valid "financial_year" in YYYY-YY format.`,
        severity: 'error',
      });
    }
  } else if (item.financial_year !== null && item.financial_year !== undefined) {
    if (!isNonEmptyString(item.financial_year) || parseFinancialYear(item.financial_year) === null) {
      issues.push({
        path: `${basePath}.financial_year`,
        code: 'INVALID_FINANCIAL_YEAR',
        message: '"financial_year" must be null or a valid YYYY-YY string.',
        severity: 'error',
      });
    }
  }

  switch (form) {
    case 'Incorporation': {
      if (
        !Array.isArray(item.directors) ||
        item.directors.length === 0 ||
        !item.directors.every(isNonEmptyString)
      ) {
        issues.push({
          path: `${basePath}.directors`,
          code: 'INVALID_DIRECTORS',
          message: 'Incorporation filing requires a non-empty array of director names.',
          severity: 'error',
        });
      }
      if (!isFiniteNumber(item.capital_inr) || item.capital_inr < 0) {
        issues.push({
          path: `${basePath}.capital_inr`,
          code: 'INVALID_CAPITAL',
          message: 'Incorporation "capital_inr" must be a non-negative finite number.',
          severity: 'error',
        });
      }
      break;
    }

    case 'Accounts': {
      if (!isFinancialUnit(item.unit)) {
        issues.push({
          path: `${basePath}.unit`,
          code: 'INVALID_UNIT',
          message: 'Accounts "unit" must be "rupees", "lakhs", or "crores".',
          severity: 'error',
        });
      }
      if (!isFiniteNumber(item.revenue)) {
        issues.push({
          path: `${basePath}.revenue`,
          code: 'INVALID_REVENUE',
          message: 'Accounts "revenue" must be a finite number.',
          severity: 'error',
        });
      } else if (item.revenue < 0) {
        issues.push({
          path: `${basePath}.revenue`,
          code: 'NEGATIVE_REVENUE',
          message: 'Accounts "revenue" is negative; preserved for downstream anomaly inspection.',
          severity: 'warning',
        });
      }
      if (!isFiniteNumber(item.profit)) {
        issues.push({
          path: `${basePath}.profit`,
          code: 'INVALID_PROFIT',
          message: 'Accounts "profit" must be a finite number.',
          severity: 'error',
        });
      }
      break;
    }

    case 'Annual return': {
      if (!isFiniteNumber(item.shareholders) || !Number.isInteger(item.shareholders) || item.shareholders < 0) {
        issues.push({
          path: `${basePath}.shareholders`,
          code: 'INVALID_SHAREHOLDERS',
          message: 'Annual return "shareholders" must be a non-negative integer.',
          severity: 'error',
        });
      }
      break;
    }

    case 'Share allotment': {
      if (!isFiniteNumber(item.shares) || !Number.isInteger(item.shares) || item.shares < 0) {
        issues.push({
          path: `${basePath}.shares`,
          code: 'INVALID_SHARES',
          message: 'Share allotment "shares" must be a non-negative integer.',
          severity: 'error',
        });
      }
      if (!isFiniteNumber(item.raised_inr) || item.raised_inr < 0) {
        issues.push({
          path: `${basePath}.raised_inr`,
          code: 'INVALID_RAISED_INR',
          message: 'Share allotment "raised_inr" must be a non-negative finite number.',
          severity: 'error',
        });
      }
      break;
    }

    case 'Loan registered':
    case 'Loan repaid': {
      if (!isNonEmptyString(item.lender)) {
        issues.push({
          path: `${basePath}.lender`,
          code: 'INVALID_LENDER',
          message: `${form} "lender" must be a non-empty string.`,
          severity: 'error',
        });
      }
      if (!isFiniteNumber(item.amount_inr) || item.amount_inr < 0) {
        issues.push({
          path: `${basePath}.amount_inr`,
          code: 'INVALID_LOAN_AMOUNT',
          message: `${form} "amount_inr" must be a non-negative finite number.`,
          severity: 'error',
        });
      }
      break;
    }

    case 'Director left':
    case 'Director joined': {
      if (!isNonEmptyString(item.name)) {
        issues.push({
          path: `${basePath}.name`,
          code: 'INVALID_DIRECTOR_NAME',
          message: `${form} "name" must be a non-empty string.`,
          severity: 'error',
        });
      }
      break;
    }
  }
}
