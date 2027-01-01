import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  FileSearch,
} from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  formatCompactIndianCurrency,
  formatIndianDate,
  formatInr,
  formatRawFinancialValue,
} from '../../domain/formatters';
import {
  buildIssuesBySourceIndexMap,
  sortTimelineRecords,
  type TimelineSortOrder,
} from '../../domain/queries';
import type { ProcessedCompanyDataset, ProcessedFilingRecord } from '../../domain/types';

export interface CompanyTimelineSectionProps {
  dataset: ProcessedCompanyDataset;
  onInspectFiling: (sourceIndex: number) => void;
}

function describeTimelineEvent(record: ProcessedFilingRecord): {
  headline: string;
  summary: string;
} {
  const raw = record.raw;
  switch (raw.form) {
    case 'Incorporation':
      return {
        headline: 'Company Incorporated',
        summary: `Incorporated with initial capital of ${formatInr(raw.capital_inr)} and founding directors ${raw.directors.join(' & ')}.`,
      };
    case 'Accounts': {
      const revInr = record.normalizedAccounts?.revenue.inr ?? 0;
      const profInr = record.normalizedAccounts?.profit.inr ?? 0;
      const isRevised = Boolean(record.supersedesIds?.length);
      const isSuperseded = Boolean(record.supersededById);
      const prefix = isRevised
        ? `Revised Accounts (supersedes ${record.supersedesIds!.join(', ')})`
        : isSuperseded
          ? `Original Accounts (superseded by ${record.supersededById})`
          : 'Annual Accounts Filed';
      return {
        headline: prefix,
        summary: `FY ${raw.financial_year}: Revenue ${formatRawFinancialValue(raw.revenue, raw.unit)} (${formatCompactIndianCurrency(revInr)}), Profit/Loss ${formatRawFinancialValue(raw.profit, raw.unit)} (${formatCompactIndianCurrency(profInr)}).`,
      };
    }
    case 'Annual return':
      return {
        headline: 'Annual Return Filed',
        summary: `FY ${raw.financial_year}: Reported ${raw.shareholders} shareholder${raw.shareholders === 1 ? '' : 's'}.`,
      };
    case 'Share allotment':
      return {
        headline: 'Share Allotment',
        summary: `Allotted ${raw.shares.toLocaleString('en-IN')} shares raising ${formatInr(raw.raised_inr)}.`,
      };
    case 'Loan registered':
      return {
        headline: `Loan Registered — ${raw.lender}`,
        summary: `Registered debt facility of ${formatInr(raw.amount_inr)} with ${raw.lender}.`,
      };
    case 'Loan repaid':
      return {
        headline: `Loan Repaid — ${raw.lender}`,
        summary: `Recorded loan repayment of ${formatInr(raw.amount_inr)} to ${raw.lender}.`,
      };
    case 'Director joined':
      return {
        headline: `Director Joined — ${raw.name}`,
        summary: `${raw.name} appointed to the board of directors.`,
      };
    case 'Director left':
      return {
        headline: `Director Left — ${raw.name}`,
        summary: `${raw.name} ceased serving as director.`,
      };
  }
}

const TIMELINE_PAGE_SIZE = 50;

export const CompanyTimelineSection = memo(function CompanyTimelineSection({
  dataset,
  onInspectFiling,
}: CompanyTimelineSectionProps) {
  const [sortOrder, setSortOrder] = useState<TimelineSortOrder>('filed_date');
  const [expandedIndices, setExpandedIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(TIMELINE_PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(TIMELINE_PAGE_SIZE);
    setExpandedIndices(new Set());
  }, [dataset, sortOrder]);

  const records = useMemo(
    () => sortTimelineRecords(dataset, sortOrder),
    [dataset, sortOrder]
  );
  const issuesBySourceIndex = useMemo(
    () => buildIssuesBySourceIndexMap(dataset),
    [dataset]
  );
  const visibleRecords = useMemo(
    () => (records.length > visibleLimit ? records.slice(0, visibleLimit) : records),
    [records, visibleLimit]
  );

  const fullMissingYears = dataset.missingFinancialYears
    .filter((g) => g.kind === 'full_year_missing')
    .map((g) => g.financialYear);

  const toggleExpand = (sourceIndex: number) => {
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(sourceIndex)) {
        next.delete(sourceIndex);
      } else {
        next.add(sourceIndex);
      }
      return next;
    });
  };

  return (
    <section className="story-section" aria-labelledby="company-timeline-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Corporate Chronology</span>
          <h2 id="company-timeline-heading" className="section-title">
            Company Story Timeline
          </h2>
          <p className="section-lead">
            All {records.length} corporate filings ordered by{' '}
            {sortOrder === 'filed_date'
              ? 'filed date (oldest to newest)'
              : 'filing ID sequence'}
            . Duplicate, superseded, and chronologically flagged records remain visible for full
            auditability.
          </p>
        </div>

        <div className="chart-toolbar">
          <div className="segmented-group" role="group" aria-label="Timeline sort order">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={sortOrder === 'filed_date'}
              onClick={() => setSortOrder('filed_date')}
            >
              <ArrowUpDown
                size={12}
                aria-hidden="true"
                style={{ display: 'inline', verticalAlign: '-1px', marginInlineEnd: '4px' }}
              />
              Filed Date (Oldest → Newest)
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={sortOrder === 'filing_id'}
              onClick={() => setSortOrder('filing_id')}
            >
              Filing ID Sequence
            </button>
          </div>
        </div>
      </div>

      {fullMissingYears.length > 0 ? (
        <div className="chart-callout chart-callout--warning">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <AlertTriangle size={14} aria-hidden="true" />
            Continuity Note — Missing FY {fullMissingYears.join(', ')}
          </strong>
          <span>
            No Accounts or Annual return filings appear for FY {fullMissingYears.join(', ')} between
            FY 2019-20 and FY 2021-22 in the supplied dataset.
          </span>
        </div>
      ) : null}

      <ol className="timeline-list">
        {visibleRecords.map((record) => {
          const { headline, summary } = describeTimelineEvent(record);
          const issues = issuesBySourceIndex.get(record.sourceIndex) ?? [];
          const hasInvestigation = issues.some((i) => i.requiresInvestigation);
          const isExpanded = expandedIndices.has(record.sourceIndex);
          const isRevised = Boolean(record.supersedesIds?.length);
          const isSuperseded = record.disposition === 'superseded';
          const isDuplicate = record.disposition === 'duplicate';

          const itemModifier = hasInvestigation
            ? 'timeline-item--anomaly'
            : isDuplicate
              ? 'timeline-item--duplicate'
              : isSuperseded
                ? 'timeline-item--superseded'
                : '';

          return (
            <li
              key={`${record.id}-${record.sourceIndex}`}
              className={`timeline-item ${itemModifier}`.trim()}
            >
              <div className="timeline-item-header">
                <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
                  <div className="timeline-meta-row">
                    <span className="timeline-date">
                      {formatIndianDate(record.filedDate.iso)}
                    </span>
                    <span className="provenance-chip">{record.id}</span>
                    <span className="badge badge-low">{record.form}</span>
                    {record.financialYear ? (
                      <span className="provenance-chip">FY {record.financialYear}</span>
                    ) : null}
                    {isRevised ? (
                      <span className="badge badge-info">Revised</span>
                    ) : null}
                    {isSuperseded ? (
                      <span className="badge badge-medium">
                        Superseded by {record.supersededById}
                      </span>
                    ) : null}
                    {isDuplicate ? (
                      <span className="badge badge-medium">Duplicate Copy</span>
                    ) : null}
                    {hasInvestigation ? (
                      <span className="badge badge-high">
                        <AlertTriangle size={12} aria-hidden="true" />
                        Flagged for Investigation
                      </span>
                    ) : null}
                  </div>

                  <h3 className="timeline-event-title">{headline}</h3>
                </div>

                <div className="timeline-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{
                      minBlockSize: '2rem',
                      padding: '0.25rem 0.65rem',
                      fontSize: 'var(--text-xs)',
                    }}
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(record.sourceIndex)}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp size={14} aria-hidden="true" />
                        Less
                      </>
                    ) : (
                      <>
                        <ChevronDown size={14} aria-hidden="true" />
                        Details
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn-primary"
                    style={{
                      minBlockSize: '2rem',
                      padding: '0.25rem 0.7rem',
                      fontSize: 'var(--text-xs)',
                    }}
                    onClick={() => onInspectFiling(record.sourceIndex)}
                  >
                    <FileSearch size={13} aria-hidden="true" />
                    Inspect {record.id}
                  </button>
                </div>
              </div>

              <p className="timeline-summary">{summary}</p>

              {isExpanded ? (
                <div className="timeline-expanded-box">
                  <div>
                    <strong>Source Provenance:</strong> Raw array index{' '}
                    <span className="mono">#{record.sourceIndex}</span> · Raw filed string{' '}
                    <span className="mono">&quot;{record.raw.filed}&quot;</span> (
                    {record.filedDate.format}) · Disposition:{' '}
                    <span className="mono">{record.disposition}</span>
                    {record.raw.note ? ` · Note: "${record.raw.note}"` : ''}
                  </div>

                  {record.normalizedAccounts ? (
                    <div>
                      <strong>Normalized Accounts:</strong> Revenue{' '}
                      <span className="mono">
                        {formatInr(record.normalizedAccounts.revenue.inr)}
                      </span>{' '}
                      · Profit/Loss{' '}
                      <span className="mono">
                        {formatInr(record.normalizedAccounts.profit.inr)}
                      </span>
                    </div>
                  ) : null}

                  {issues.length > 0 ? (
                    <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
                      <strong>Associated Data-Quality Findings:</strong>
                      {issues.map((issue) => (
                        <div
                          key={issue.id}
                          style={{
                            padding: 'var(--space-2)',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <span className="mono" style={{ fontWeight: 700 }}>
                            [{issue.severity.toUpperCase()}]
                          </span>{' '}
                          {issue.description}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {records.length > visibleRecords.length ? (
        <div className="pagination-bar">
          <span className="tabular-nums">
            Showing {visibleRecords.length} of {records.length} timeline events
          </span>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ minBlockSize: '2rem', padding: '0.25rem 0.75rem', fontSize: 'var(--text-xs)' }}
              onClick={() => setVisibleLimit((prev) => prev + TIMELINE_PAGE_SIZE)}
            >
              Show {Math.min(TIMELINE_PAGE_SIZE, records.length - visibleRecords.length)} more
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ minBlockSize: '2rem', padding: '0.25rem 0.75rem', fontSize: 'var(--text-xs)' }}
              onClick={() => setVisibleLimit(records.length)}
            >
              Show all ({records.length})
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
});
