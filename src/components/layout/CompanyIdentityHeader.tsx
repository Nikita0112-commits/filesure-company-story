import { Building2, Calendar, FileCheck2, Info, ShieldAlert } from 'lucide-react';
import { formatInr, formatIndianDate } from '../../domain/formatters';
import type { ProcessedCompanyDataset, RawIncorporationFiling } from '../../domain/types';

export interface CompanyIdentityHeaderProps {
  dataset: ProcessedCompanyDataset;
  onSelectSection?: (section: 'quality') => void;
}

export function CompanyIdentityHeader({
  dataset,
  onSelectSection,
}: CompanyIdentityHeaderProps) {
  const incorporation = dataset.processedFilings.find(
    (record) => record.form === 'Incorporation' && record.disposition === 'active'
  );
  const incorporationRaw = incorporation?.raw as RawIncorporationFiling | undefined;

  const firstFy = dataset.financialYearCoverage[0]?.financialYear;
  const lastFy =
    dataset.financialYearCoverage[dataset.financialYearCoverage.length - 1]?.financialYear;
  const fyRangeLabel = firstFy && lastFy ? `FY ${firstFy} to FY ${lastFy}` : 'No FY filings';

  const activeRecordsCount = dataset.processedFilings.filter(
    (record) => record.disposition === 'active'
  ).length;

  const { bySeverity, totalIssues, requiresInvestigationCount } = dataset.issueSummary;

  return (
    <section className="identity-header" aria-labelledby="company-name-heading">
      <div className="shell-container identity-inner">
        <div className="identity-top-row">
          <div className="identity-heading-block">
            <div className="identity-eyebrow-row">
              <span className="eyebrow-tag">
                <Building2 size={13} aria-hidden="true" />
                Corporate Filing Dossier
              </span>
              {dataset.note ? (
                <span className="sample-note-pill">
                  <Info size={13} aria-hidden="true" />
                  {dataset.note}
                </span>
              ) : null}
            </div>

            <h1 id="company-name-heading" className="company-title">
              {dataset.company}
            </h1>

            <dl className="identity-facts-row">
              {incorporation ? (
                <div className="identity-fact">
                  <dt className="identity-fact-label">
                    <Calendar size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: '4px' }} />
                    Incorporated:
                  </dt>
                  <dd className="identity-fact-value">
                    {formatIndianDate(incorporation.filedDate.iso)}
                  </dd>
                </div>
              ) : null}

              {incorporationRaw ? (
                <div className="identity-fact">
                  <dt className="identity-fact-label">Initial Capital:</dt>
                  <dd className="identity-fact-value tabular-nums">
                    {formatInr(incorporationRaw.capital_inr)}
                  </dd>
                </div>
              ) : null}

              <div className="identity-fact">
                <dt className="identity-fact-label">Total Equity Raised:</dt>
                <dd className="identity-fact-value tabular-nums">
                  {formatInr(dataset.financialSummary.totalShareCapitalRaisedInr)}
                </dd>
              </div>

              <div className="identity-fact">
                <dt className="identity-fact-label">Coverage:</dt>
                <dd className="identity-fact-value">{fyRangeLabel}</dd>
              </div>

              <div className="identity-fact">
                <dt className="identity-fact-label">
                  <FileCheck2 size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: '4px' }} />
                  Records:
                </dt>
                <dd className="identity-fact-value tabular-nums">
                  {dataset.rawRecords.length} raw ({activeRecordsCount} active)
                </dd>
              </div>
            </dl>
          </div>

          <div className="issue-strip" aria-label="Transparent data quality issue summary">
            <div className="issue-strip-header">
              <span>
                <ShieldAlert
                  size={13}
                  aria-hidden="true"
                  style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: '5px' }}
                />
                Data Quality Findings ({totalIssues})
              </span>
              {onSelectSection ? (
                <button
                  type="button"
                  onClick={() => onSelectSection('quality')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    color: 'var(--accent-primary)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    textUnderlineOffset: '2px',
                  }}
                >
                  {requiresInvestigationCount} to investigate
                </button>
              ) : (
                <span>{requiresInvestigationCount} to investigate</span>
              )}
            </div>

            <div className="issue-strip-counts">
              <span className="badge badge-high tabular-nums">{bySeverity.high} High</span>
              <span className="badge badge-medium tabular-nums">{bySeverity.medium} Medium</span>
              <span className="badge badge-low tabular-nums">{bySeverity.low} Low</span>
              <span className="badge badge-info tabular-nums">{bySeverity.info} Info</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
