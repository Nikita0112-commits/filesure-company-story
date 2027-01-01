import { AlertTriangle, Download, FileSearch, RotateCcw } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  formatIndianDate,
  formatInr,
  formatRawFinancialValue,
} from '../../domain/formatters';
import {
  buildIssuesBySourceIndexMap,
  filterLedgerRecords,
  type LedgerFilterOptions,
} from '../../domain/queries';
import type {
  KnownFilingForm,
  ProcessedCompanyDataset,
  ProcessedFilingRecord,
} from '../../domain/types';

export interface FilingLedgerSectionProps {
  dataset: ProcessedCompanyDataset;
  selectedSourceIndex: number | null;
  onInspectFiling: (sourceIndex: number) => void;
  onExportCsv?: (filteredRecords: ProcessedFilingRecord[]) => void;
}

const DEFAULT_FILTERS: LedgerFilterOptions = {
  searchQuery: '',
  form: 'all',
  financialYear: 'all',
  disposition: 'all',
  anomalyStatus: 'all',
};

function summarizeLedgerFinancialInfo(record: ProcessedFilingRecord): string {
  const raw = record.raw;
  switch (raw.form) {
    case 'Incorporation':
      return `Capital: ${formatInr(raw.capital_inr)} · ${raw.directors.length} directors`;
    case 'Accounts':
      return `Rev: ${formatRawFinancialValue(raw.revenue, raw.unit)} · Profit: ${formatRawFinancialValue(raw.profit, raw.unit)}`;
    case 'Annual return':
      return `${raw.shareholders} shareholder${raw.shareholders === 1 ? '' : 's'}`;
    case 'Share allotment':
      return `${raw.shares.toLocaleString('en-IN')} shares · ${formatInr(raw.raised_inr)}`;
    case 'Loan registered':
    case 'Loan repaid':
      return `${formatInr(raw.amount_inr)} · ${raw.lender}`;
    case 'Director joined':
    case 'Director left':
      return raw.name;
  }
}

const LEDGER_PAGE_SIZE = 50;

export const FilingLedgerSection = memo(function FilingLedgerSection({
  dataset,
  selectedSourceIndex,
  onInspectFiling,
  onExportCsv,
}: FilingLedgerSectionProps) {
  const [filters, setFilters] = useState<LedgerFilterOptions>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);

  const formOptions = useMemo(
    () =>
      Array.from(new Set(dataset.processedFilings.map((r) => r.form))).sort(),
    [dataset]
  );

  const fyOptions = useMemo(
    () =>
      Array.from(
        new Set(
          dataset.processedFilings
            .map((r) => r.financialYear)
            .filter((fy): fy is string => fy !== null)
        )
      ).sort(),
    [dataset]
  );

  const issuesBySourceIndex = useMemo(
    () => buildIssuesBySourceIndexMap(dataset),
    [dataset]
  );

  const filteredRecords = useMemo(
    () => filterLedgerRecords(dataset, filters),
    [dataset, filters]
  );

  useEffect(() => {
    setPage(1);
  }, [dataset, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / LEDGER_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    if (filteredRecords.length <= LEDGER_PAGE_SIZE) {
      return filteredRecords;
    }
    const start = (safePage - 1) * LEDGER_PAGE_SIZE;
    return filteredRecords.slice(start, start + LEDGER_PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const hasActiveFilters =
    filters.searchQuery !== '' ||
    filters.form !== 'all' ||
    filters.financialYear !== 'all' ||
    filters.disposition !== 'all' ||
    filters.anomalyStatus !== 'all';

  return (
    <section className="story-section" aria-labelledby="filing-ledger-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Corporate Records Registry</span>
          <h2 id="filing-ledger-heading" className="section-title">
            Filing Ledger
          </h2>
          <p className="section-lead">
            Complete searchable ledger preserving all {dataset.rawRecords.length} original JSON
            filing records, including duplicate submissions and superseded revisions. Select any
            row to open the Filing Inspector.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)' }}>
          <span className="badge badge-fact tabular-nums">
            Showing {filteredRecords.length} of {dataset.rawRecords.length} records
          </span>
          {onExportCsv ? (
            <button
              type="button"
              className="btn-secondary"
              style={{ minBlockSize: '2rem', padding: '0.25rem 0.7rem', fontSize: 'var(--text-xs)' }}
              onClick={() => onExportCsv(filteredRecords)}
            >
              <Download size={13} aria-hidden="true" />
              Export Filtered CSV
            </button>
          ) : null}
        </div>
      </div>

      <div className="filter-bar" aria-label="Filter filing ledger">
        <div className="filter-field filter-field--search">
          <label htmlFor="ledger-search" className="filter-label">
            Search ID, Entity, Form, or Note
          </label>
          <input
            id="ledger-search"
            type="search"
            className="filter-input"
            placeholder="e.g. S1081, Sample Bank, Farah Khan, Revised…"
            value={filters.searchQuery}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
            }
          />
        </div>

        <div className="filter-field">
          <label htmlFor="ledger-form-filter" className="filter-label">
            Filing Type
          </label>
          <select
            id="ledger-form-filter"
            className="filter-select"
            value={filters.form}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                form: e.target.value as 'all' | KnownFilingForm,
              }))
            }
          >
            <option value="all">All Types</option>
            {formOptions.map((form) => (
              <option key={form} value={form}>
                {form}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="ledger-fy-filter" className="filter-label">
            Financial Year
          </label>
          <select
            id="ledger-fy-filter"
            className="filter-select"
            value={filters.financialYear}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, financialYear: e.target.value }))
            }
          >
            <option value="all">All Financial Years</option>
            <option value="none">Event Filings (No FY)</option>
            {fyOptions.map((fy) => (
              <option key={fy} value={fy}>
                FY {fy}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="ledger-status-filter" className="filter-label">
            Filing Status
          </label>
          <select
            id="ledger-status-filter"
            className="filter-select"
            value={filters.disposition}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                disposition: e.target.value as LedgerFilterOptions['disposition'],
              }))
            }
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="duplicate">Duplicate</option>
            <option value="superseded">Superseded</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="ledger-anomaly-filter" className="filter-label">
            Anomaly Status
          </label>
          <select
            id="ledger-anomaly-filter"
            className="filter-select"
            value={filters.anomalyStatus}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                anomalyStatus: e.target.value as LedgerFilterOptions['anomalyStatus'],
              }))
            }
          >
            <option value="all">All Records</option>
            <option value="flagged_only">With Findings</option>
            <option value="clean_only">No Findings</option>
          </select>
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            className="btn-secondary"
            style={{ minBlockSize: '2.375rem' }}
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset
          </button>
        ) : null}
      </div>

      {filteredRecords.length === 0 ? (
        <div className="chart-callout">
          <strong>No filing records match your filters.</strong>
          <span>Try clearing search keywords or resetting the ledger filters.</span>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <caption>Original Corporate Filing Records (Raw Order Preserved)</caption>
            <thead>
              <tr>
                <th scope="col">Filing ID</th>
                <th scope="col">Filing Type</th>
                <th scope="col">Filing Date</th>
                <th scope="col">Financial Year</th>
                <th scope="col">Status &amp; Flags</th>
                <th scope="col">Financial / Event Summary</th>
                <th scope="col">Inspector</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRecords.map((record) => {
                const issues = issuesBySourceIndex.get(record.sourceIndex) ?? [];
                const hasInvestigation = issues.some((i) => i.requiresInvestigation);
                const isSelected = selectedSourceIndex === record.sourceIndex;
                const isRevised = Boolean(record.supersedesIds?.length);

                return (
                  <tr
                    key={`${record.id}-${record.sourceIndex}`}
                    className={`ledger-row ${isSelected ? 'ledger-row--selected' : ''}`.trim()}
                  >
                    <th scope="row" className="mono">
                      {record.id}{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                        #{record.sourceIndex + 1}
                      </span>
                    </th>
                    <td>{record.form}</td>
                    <td>
                      <span>{formatIndianDate(record.filedDate.iso)}</span>
                      {record.filedDate.format === 'DD/MM/YYYY' ? (
                        <span
                          className="mono"
                          style={{
                            display: 'block',
                            color: 'var(--status-medium-fg)',
                            fontSize: '0.6875rem',
                          }}
                        >
                          raw: {record.raw.filed}
                        </span>
                      ) : null}
                    </td>
                    <td className="mono">
                      {record.financialYear ? `FY ${record.financialYear}` : '—'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                        {record.disposition === 'active' ? (
                          <span className="badge badge-fact">
                            {isRevised ? 'Active (Revised)' : 'Active'}
                          </span>
                        ) : record.disposition === 'duplicate' ? (
                          <span className="badge badge-medium">Duplicate</span>
                        ) : (
                          <span className="badge badge-medium">
                            Superseded ({record.supersededById})
                          </span>
                        )}

                        {hasInvestigation ? (
                          <span className="badge badge-high">
                            <AlertTriangle size={11} aria-hidden="true" />
                            Investigate
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      {summarizeLedgerFinancialInfo(record)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="filing-link-chip"
                        onClick={() => onInspectFiling(record.sourceIndex)}
                        aria-label={`Inspect ${record.id} record #${record.sourceIndex + 1}`}
                      >
                        <FileSearch size={12} aria-hidden="true" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filteredRecords.length > LEDGER_PAGE_SIZE ? (
        <div className="pagination-bar" aria-label="Filing ledger pagination">
          <span className="tabular-nums">
            Page {safePage} of {totalPages} ({filteredRecords.length} matching records)
          </span>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={safePage <= 1}
              style={{ minBlockSize: '2rem', padding: '0.25rem 0.7rem', fontSize: 'var(--text-xs)' }}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={safePage >= totalPages}
              style={{ minBlockSize: '2rem', padding: '0.25rem 0.7rem', fontSize: 'var(--text-xs)' }}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
});
