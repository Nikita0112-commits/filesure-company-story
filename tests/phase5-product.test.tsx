import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import filingsJson from '../filings.json';
import { App } from '../src/App';
import {
  generateFilingLedgerCsv,
  sanitizeDownloadFilename,
} from '../src/domain/exports';
import { processCompanyDataset } from '../src/domain/pipeline';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CUSTOM_COMPANY_JSON = JSON.stringify({
  company: 'Bharat Precision Components Pvt Ltd',
  filings: [
    {
      id: 'BP-01',
      form: 'Accounts',
      filed: '2022-10-20',
      financial_year: '2021-22',
      unit: 'crores',
      revenue: 12.5,
      profit: -1.25,
    },
    {
      id: 'BP-02',
      form: 'Accounts',
      filed: '2023-10-25',
      financial_year: '2022-23',
      unit: 'crores',
      revenue: 15.0,
      profit: 1.8,
    },
    {
      id: 'BP-03',
      form: 'Accounts',
      filed: '2023-11-15',
      financial_year: '2022-23',
      unit: 'crores',
      revenue: 15.4,
      profit: 1.9,
      note: 'Revised',
    },
    {
      id: 'BP-02',
      form: 'Accounts',
      filed: '25/10/2023',
      financial_year: '2022-23',
      unit: 'crores',
      revenue: 15.0,
      profit: 1.8,
    },
  ],
});

describe('Phase 5: CSV & Print Report Exports', () => {
  it('exports all preserved filings including duplicate S1081 and superseded S1166 to RFC 4180 CSV', () => {
    const res = processCompanyDataset(filingsJson);
    if (!res.ok) throw new Error('Expected valid dataset');

    const csv = generateFilingLedgerCsv(res.dataset);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    // Header + 19 raw rows
    expect(lines).toHaveLength(20);
    expect(csv).toContain('S1081');
    expect(csv).toContain('duplicate');
    expect(csv).toContain('superseded');
    expect(csv).toContain('LOAN_CHRONOLOGY_INCONSISTENCY');
    expect(csv).toContain('SUSPECTED_UNIT_MISMATCH');
    expect(sanitizeDownloadFilename('Tarangini Packaging Private Limited')).toBe(
      'tarangini-packaging-private-limited'
    );
  });

  it('triggers CSV download and opens Print/PDF-ready Company Report modal', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-csv');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      configurable: true,
    });
    const printSpy = vi.fn();
    Object.defineProperty(window, 'print', {
      value: printSpy,
      configurable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('status', { name: 'Application status announcements' })
    ).toHaveTextContent(/Exported 19 filing records as CSV/i);

    fireEvent.click(screen.getByRole('button', { name: /Company Report/i }));
    expect(
      await screen.findByText(/Company Financial Summary — Tarangini Packaging/)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Print \/ Save PDF/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 5: JSON Upload, Switching, Error Handling & Reset', () => {
  it('uploads a custom JSON file with different fields, handles repeated uploads, errors, and resets to sample', async () => {
    render(<App />);

    // Open Load Company Data modal
    fireEvent.click(screen.getByRole('button', { name: /Load Company Data/i }));
    const fileInput = await screen.findByLabelText(/Choose JSON File/i);

    const file1 = new File([CUSTOM_COMPANY_JSON], 'bharat.json', {
      type: 'application/json',
    });
    Object.defineProperty(file1, 'text', {
      value: async () => CUSTOM_COMPANY_JSON,
    });
    fireEvent.change(fileInput, { target: { files: [file1] } });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Bharat Precision Components Pvt Ltd' })
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('status', { name: 'Application status announcements' })
    ).toHaveTextContent(
      /Loaded Bharat Precision Components Pvt Ltd with 4 filing records/i
    );
    expect(screen.getByText('₹15.4 Cr')).toBeInTheDocument();

    // Upload malformed JSON -> graceful InvalidDataState + screen reader announcement
    fireEvent.click(screen.getByRole('button', { name: /Load Company Data/i }));
    const fileInput2 = await screen.findByLabelText(/Choose JSON File/i);
    const badFile = new File(['{ malformed json'], 'bad.json', {
      type: 'application/json',
    });
    Object.defineProperty(badFile, 'text', {
      value: async () => '{ malformed json',
    });
    fireEvent.change(fileInput2, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Invalid filing dataset' })
      ).toBeInTheDocument();
    });
    expect(screen.getByText('INVALID_JSON')).toBeInTheDocument();

    // Upload unknown unit & missing company -> graceful InvalidDataState
    fireEvent.click(screen.getByRole('button', { name: /Load another JSON file/i }));
    const fileInput3 = await screen.findByLabelText(/Choose JSON File/i);
    const unknownUnitPayload = JSON.stringify({
      company: '',
      filings: [
        {
          id: 'U1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'millions',
          revenue: 10,
          profit: 1,
        },
      ],
    });
    const badUnitFile = new File([unknownUnitPayload], 'unknown-unit.json', {
      type: 'application/json',
    });
    Object.defineProperty(badUnitFile, 'text', {
      value: async () => unknownUnitPayload,
    });
    fireEvent.change(fileInput3, { target: { files: [badUnitFile] } });

    await waitFor(() => {
      expect(screen.getByText('INVALID_COMPANY')).toBeInTheDocument();
      expect(screen.getByText('INVALID_UNIT')).toBeInTheDocument();
    });

    // Reset back to original sample dataset
    fireEvent.click(
      screen.getByRole('button', { name: /Restore default dataset/i })
    );
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Application status announcements' })
    ).toHaveTextContent(/Restored default sample dataset/i);
  });

  it('paginates very large filing lists reliably in Filing Ledger and Company Timeline', async () => {
    const manyFilings = Array.from({ length: 120 }, (_, i) => ({
      id: `L-${String(i + 1).padStart(3, '0')}`,
      form: 'Director joined',
      filed: `2020-01-${String((i % 28) + 1).padStart(2, '0')}`,
      financial_year: null,
      name: `Director ${i + 1}`,
    }));

    render(<App rawInput={{ company: 'Scale Test Co', filings: manyFilings }} />);

    fireEvent.click(screen.getByRole('button', { name: /Filing Inspector/i }));
    expect(await screen.findByText('Showing 120 of 120 records')).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 3 \(120 matching records\)/)).toBeInTheDocument();

    const table = screen.getByRole('table', {
      name: /Original Corporate Filing Records/i,
    });
    expect(within(table).getAllByRole('row')).toHaveLength(51); // 1 header + 50 rows

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(/Page 2 of 3/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Company Story/i }));
    expect(await screen.findByText('Showing 50 of 120 timeline events')).toBeInTheDocument();
  });
});
