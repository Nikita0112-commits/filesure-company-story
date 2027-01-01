import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import filingsJson from '../filings.json';
import { CompanyTimelineSection } from '../src/components/intelligence/CompanyTimelineSection';
import { DataHealthCentreSection } from '../src/components/intelligence/DataHealthCentreSection';
import { FilingInspectorDrawer } from '../src/components/intelligence/FilingInspectorDrawer';
import { FilingLedgerSection } from '../src/components/intelligence/FilingLedgerSection';
import { processCompanyDataset } from '../src/domain/pipeline';
import {
  buildFilingInspectionDetail,
  filterLedgerRecords,
  sortTimelineRecords,
} from '../src/domain/queries';

afterEach(() => {
  cleanup();
});

function getDataset() {
  const res = processCompanyDataset(filingsJson);
  if (!res.ok) {
    throw new Error('Expected filings.json to validate');
  }
  return res.dataset;
}

describe('Phase 4 Domain Query Helpers', () => {
  it('orders timeline chronologically by filed date by default and optionally by filing ID', () => {
    const dataset = getDataset();

    const byDate = sortTimelineRecords(dataset, 'filed_date');
    const s1190DateIdx = byDate.findIndex((r) => r.id === 'S1190');
    const s1102DateIdx = byDate.findIndex((r) => r.id === 'S1102');
    expect(s1190DateIdx).toBeLessThan(s1102DateIdx);

    const byId = sortTimelineRecords(dataset, 'filing_id');
    const s1190IdIdx = byId.findIndex((r) => r.id === 'S1190');
    const s1102IdIdx = byId.findIndex((r) => r.id === 'S1102');
    expect(s1102IdIdx).toBeLessThan(s1190IdIdx);
  });

  it('filters ledger records by form, status, anomaly state, and search text without losing duplicates or revisions', () => {
    const dataset = getDataset();

    const all = filterLedgerRecords(dataset, {
      searchQuery: '',
      form: 'all',
      financialYear: 'all',
      disposition: 'all',
      anomalyStatus: 'all',
    });
    expect(all).toHaveLength(19);

    const duplicates = filterLedgerRecords(dataset, {
      searchQuery: '',
      form: 'all',
      financialYear: 'all',
      disposition: 'duplicate',
      anomalyStatus: 'all',
    });
    expect(duplicates.map((r) => r.id)).toEqual(['S1081']);

    const superseded = filterLedgerRecords(dataset, {
      searchQuery: '',
      form: 'all',
      financialYear: 'all',
      disposition: 'superseded',
      anomalyStatus: 'all',
    });
    expect(superseded.map((r) => r.id)).toEqual(['S1166']);

    const searchSampleBank = filterLedgerRecords(dataset, {
      searchQuery: 'Sample Bank',
      form: 'all',
      financialYear: 'all',
      disposition: 'all',
      anomalyStatus: 'all',
    });
    expect(searchSampleBank.map((r) => r.id)).toEqual(['S1102', 'S1190']);
  });

  it('builds complete inspection details for S1081, S1166/S1171, S1239, and S1190', () => {
    const dataset = getDataset();

    const s1081Detail = buildFilingInspectionDetail(dataset, 6)!;
    expect(s1081Detail.duplicatePartners).toHaveLength(2);
    expect(s1081Detail.duplicatePartners.map((r) => r.raw.filed)).toEqual([
      '29/10/2019',
      '2019-10-29',
    ]);

    const s1166Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1166');
    const s1166Detail = buildFilingInspectionDetail(dataset, s1166Idx)!;
    expect(s1166Detail.revisionChain?.activeId).toBe('S1171');
    expect(s1166Detail.revisionChain?.deltaSummary?.revenueDeltaInr).toBe(1000000);
    expect(s1166Detail.revisionChain?.deltaSummary?.profitDeltaInr).toBe(-170000);

    const s1239Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1239');
    const s1239Detail = buildFilingInspectionDetail(dataset, s1239Idx)!;
    expect(s1239Detail.hypotheticalSimulation?.reportedSummary).toContain('8.91 lakhs');
    expect(s1239Detail.hypotheticalSimulation?.simulatedSummary).toContain('8.91 Cr');

    const s1190Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1190');
    const s1190Detail = buildFilingInspectionDetail(dataset, s1190Idx)!;
    expect(
      s1190Detail.relatedIssues.some(
        (i) => i.issue.ruleCode === 'LOAN_CHRONOLOGY_INCONSISTENCY'
      )
    ).toBe(true);
  });
});

describe('Phase 4 UI Components', () => {
  it('renders Company Timeline with chronological default, ID sort toggle, and expandable details', () => {
    const dataset = getDataset();
    const onInspect = vi.fn();
    render(
      <CompanyTimelineSection dataset={dataset} onInspectFiling={onInspect} />
    );

    const list = screen.getByRole('list');
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(19);
    expect(items[0]).toHaveTextContent('S1001');
    expect(items[items.length - 1]).toHaveTextContent('S1266');

    // Expand S1190 details
    const s1190Item = items.find((el) => el.textContent?.includes('S1190'))!;
    expect(s1190Item).toHaveTextContent('Flagged for Investigation');
    fireEvent.click(within(s1190Item).getByRole('button', { name: 'Details' }));
    expect(s1190Item).toHaveTextContent(/204 days earlier than S1102/);

    // Switch to Filing ID order
    fireEvent.click(screen.getByRole('button', { name: 'Filing ID Sequence' }));
    const reordered = within(list).getAllByRole('listitem');
    const posS1102 = reordered.findIndex((el) => el.textContent?.includes('S1102'));
    const posS1190 = reordered.findIndex((el) => el.textContent?.includes('S1190'));
    expect(posS1102).toBeLessThan(posS1190);
  });

  it('renders Data Health Centre with 5 severity tiers and working severity/category filters', () => {
    const dataset = getDataset();
    const onInspectId = vi.fn();
    render(
      <DataHealthCentreSection dataset={dataset} onInspectFilingId={onInspectId} />
    );

    expect(
      screen.getByRole('button', { name: /Critical\s+0/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /High\s+3/i })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Issue Category'), {
      target: { value: 'chronology' },
    });
    expect(
      screen.getByText('Loan repayment S1190 predates registration')
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Duplicate filing ID S1081/)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Inspect filing S1190' }));
    expect(onInspectId).toHaveBeenCalledWith('S1190');
  });

  it('renders Filing Ledger with all 19 records and interactive filtering', () => {
    const dataset = getDataset();
    const onInspect = vi.fn();
    render(
      <FilingLedgerSection
        dataset={dataset}
        selectedSourceIndex={null}
        onInspectFiling={onInspect}
      />
    );

    expect(screen.getByText('Showing 19 of 19 records')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filing Status'), {
      target: { value: 'superseded' },
    });
    expect(screen.getByText('Showing 1 of 19 records')).toBeInTheDocument();
    expect(screen.getByText(/S1166/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Inspect S1166/ }));
    expect(onInspect).toHaveBeenCalledTimes(1);
  });

  it('renders Filing Inspector Drawer for S1081, S1171, S1239, and S1190', () => {
    const dataset = getDataset();
    const onSelect = vi.fn();
    const onClose = vi.fn();

    const s1239Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1239');
    const { rerender } = render(
      <FilingInspectorDrawer
        dataset={dataset}
        sourceIndex={s1239Idx}
        onSelectSourceIndex={onSelect}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/Filing Inspector — S1239/)).toBeInTheDocument();
    const simRegion = screen.getByRole('region', {
      name: 'Hypothetical unit simulation',
    });
    expect(within(simRegion).getByText(/8\.91 Cr/)).toBeInTheDocument();

    rerender(
      <FilingInspectorDrawer
        dataset={dataset}
        sourceIndex={6}
        onSelectSourceIndex={onSelect}
        onClose={onClose}
      />
    );
    const dupRegion = screen.getByRole('region', {
      name: 'Duplicate filing relationship',
    });
    expect(within(dupRegion).getByText(/Duplicate Filing Group \(2 Raw Records\)/)).toBeInTheDocument();
    expect(within(dupRegion).getByText(/"29\/10\/2019"/)).toBeInTheDocument();
    expect(within(dupRegion).getByText(/"2019-10-29"/)).toBeInTheDocument();

    const s1171Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1171');
    rerender(
      <FilingInspectorDrawer
        dataset={dataset}
        sourceIndex={s1171Idx}
        onSelectSourceIndex={onSelect}
        onClose={onClose}
      />
    );
    expect(screen.getByText(/Revision Chain — FY 2021-22/)).toBeInTheDocument();
    expect(screen.getByText(/\+₹10,00,000/)).toBeInTheDocument();

    const s1190Idx = dataset.processedFilings.findIndex((r) => r.id === 'S1190');
    rerender(
      <FilingInspectorDrawer
        dataset={dataset}
        sourceIndex={s1190Idx}
        onSelectSourceIndex={onSelect}
        onClose={onClose}
      />
    );
    expect(screen.getByText('Loan repayment S1190 predates registration')).toBeInTheDocument();
  });
});
