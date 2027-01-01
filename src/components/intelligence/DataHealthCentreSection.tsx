import { Filter, ShieldAlert } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  enrichDataQualityIssues,
  filterDataQualityIssues,
  type HealthSeverityTier,
} from '../../domain/queries';
import type { AnomalyCategory, ProcessedCompanyDataset } from '../../domain/types';

export interface DataHealthCentreSectionProps {
  dataset: ProcessedCompanyDataset;
  onInspectFilingId: (filingId: string) => void;
}

const SEVERITY_TIERS: Array<{
  id: HealthSeverityTier;
  label: string;
  badgeClass: string;
}> = [
  { id: 'critical', label: 'Critical', badgeClass: 'badge-high' },
  { id: 'high', label: 'High', badgeClass: 'badge-high' },
  { id: 'medium', label: 'Medium', badgeClass: 'badge-medium' },
  { id: 'low', label: 'Low', badgeClass: 'badge-low' },
  { id: 'info', label: 'Informational', badgeClass: 'badge-info' },
];

const CATEGORY_LABELS: Record<AnomalyCategory, string> = {
  chronology: 'Chronology',
  unit_mismatch: 'Unit Mismatch',
  missing_period: 'Missing Period',
  duplicate: 'Duplicate Record',
  revision: 'Revised Filing',
  format_inconsistency: 'Date Format',
};

export const DataHealthCentreSection = memo(function DataHealthCentreSection({
  dataset,
  onInspectFilingId,
}: DataHealthCentreSectionProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | HealthSeverityTier>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AnomalyCategory>('all');

  useEffect(() => {
    setSeverityFilter('all');
    setCategoryFilter('all');
  }, [dataset]);

  const enrichedIssues = useMemo(() => enrichDataQualityIssues(dataset), [dataset]);
  const filteredIssues = useMemo(
    () =>
      filterDataQualityIssues(enrichedIssues, {
        severity: severityFilter,
        category: categoryFilter,
      }),
    [enrichedIssues, severityFilter, categoryFilter]
  );

  const severityCounts: Record<HealthSeverityTier, number> = {
    critical: 0,
    high: dataset.issueSummary.bySeverity.high,
    medium: dataset.issueSummary.bySeverity.medium,
    low: dataset.issueSummary.bySeverity.low,
    info: dataset.issueSummary.bySeverity.info,
  };

  return (
    <section className="story-section" aria-labelledby="data-health-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Data Intelligence</span>
          <h2 id="data-health-heading" className="section-title">
            Data Health Centre
          </h2>
          <p className="section-lead">
            Transparent audit findings surfaced directly from the supplied records. No composite
            health score is invented, missing records are not classified as legal non-compliance,
            and suspected unit errors are never silently rewritten.
          </p>
        </div>

        <span className="badge badge-anomaly">
          <ShieldAlert size={13} aria-hidden="true" />
          {dataset.issueSummary.totalIssues} Findings ·{' '}
          {dataset.issueSummary.requiresInvestigationCount} Requiring Investigation
        </span>
      </div>

      <div
        className="severity-overview-grid"
        role="group"
        aria-label="Filter findings by severity tier"
      >
        {SEVERITY_TIERS.map((tier) => {
          const isPressed = severityFilter === tier.id;
          return (
            <button
              key={tier.id}
              type="button"
              className="severity-tile"
              aria-pressed={isPressed}
              onClick={() =>
                setSeverityFilter((prev) => (prev === tier.id ? 'all' : tier.id))
              }
            >
              <span className={`badge ${tier.badgeClass}`} style={{ justifySelf: 'start' }}>
                {tier.label}
              </span>
              <span className="severity-tile-count tabular-nums">
                {severityCounts[tier.id]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="filter-bar" aria-label="Filter data-quality findings">
        <div className="filter-field">
          <label htmlFor="health-severity-filter" className="filter-label">
            Severity
          </label>
          <select
            id="health-severity-filter"
            className="filter-select"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as 'all' | HealthSeverityTier)
            }
          >
            <option value="all">All Severities ({dataset.issueSummary.totalIssues})</option>
            {SEVERITY_TIERS.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.label} ({severityCounts[tier.id]})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="health-category-filter" className="filter-label">
            Issue Category
          </label>
          <select
            id="health-category-filter"
            className="filter-select"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | AnomalyCategory)
            }
          >
            <option value="all">All Categories</option>
            {(Object.keys(CATEGORY_LABELS) as AnomalyCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]} ({dataset.issueSummary.byCategory[cat]})
              </option>
            ))}
          </select>
        </div>

        {severityFilter !== 'all' || categoryFilter !== 'all' ? (
          <button
            type="button"
            className="btn-secondary"
            style={{ minBlockSize: '2.375rem' }}
            onClick={() => {
              setSeverityFilter('all');
              setCategoryFilter('all');
            }}
          >
            <Filter size={14} aria-hidden="true" />
            Reset Filters
          </button>
        ) : null}
      </div>

      {filteredIssues.length === 0 ? (
        <div className="chart-callout">
          <strong>No findings match the selected filters.</strong>
          <span>Adjust severity or category filters to inspect all {dataset.issueSummary.totalIssues} findings.</span>
        </div>
      ) : (
        <div className="issue-card-list">
          {filteredIssues.map((item) => {
            const { issue } = item;
            const severityBadgeClass =
              issue.severity === 'high'
                ? 'badge-high'
                : issue.severity === 'medium'
                  ? 'badge-medium'
                  : issue.severity === 'low'
                    ? 'badge-low'
                    : 'badge-info';

            return (
              <article
                key={issue.id}
                className={`issue-card issue-card--${issue.severity}`}
              >
                <div className="timeline-item-header">
                  <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
                    <div className="timeline-meta-row">
                      <span className={`badge ${severityBadgeClass}`}>
                        {issue.severity === 'info'
                          ? 'Informational'
                          : issue.severity.charAt(0).toUpperCase() + issue.severity.slice(1)}
                      </span>
                      <span className="badge badge-low">
                        {CATEGORY_LABELS[issue.category]}
                      </span>
                      <span
                        className={`badge ${
                          issue.requiresInvestigation ? 'badge-anomaly' : 'badge-fact'
                        }`}
                      >
                        {item.confirmationLabel}
                      </span>
                    </div>

                    <h3
                      style={{
                        fontSize: 'var(--text-base)',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {issue.title}
                    </h3>
                  </div>

                  <div className="timeline-meta-row">
                    {issue.affectedFinancialYears.map((fy) => (
                      <span key={fy} className="provenance-chip">
                        FY {fy}
                      </span>
                    ))}
                    {issue.affectedFilingIds.map((filingId) => (
                      <button
                        key={filingId}
                        type="button"
                        className="filing-link-chip"
                        onClick={() => onInspectFilingId(filingId)}
                        aria-label={`Inspect filing ${filingId}`}
                      >
                        {filingId}
                      </button>
                    ))}
                  </div>
                </div>

                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-primary)', lineHeight: 1.55 }}>
                  {issue.description}
                </p>

                <div className="issue-detail-grid">
                  <div className="issue-detail-block">
                    <span className="issue-detail-label">Original Reported Values</span>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {item.originalValuesSummary}
                    </span>
                  </div>

                  <div className="issue-detail-block">
                    <span className="issue-detail-label">Why It Matters</span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {item.whyItMatters}
                    </span>
                  </div>

                  <div className="issue-detail-block">
                    <span className="issue-detail-label">Suggested Investigation</span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {item.suggestedInvestigation}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
});
