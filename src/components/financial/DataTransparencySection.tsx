import { formatLakhs } from '../../domain/formatters';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { EpistemicBadge } from './EpistemicBadge';

export interface DataTransparencySectionProps {
  dataset: ProcessedCompanyDataset;
  isS1239Simulated: boolean;
}

export function DataTransparencySection({
  dataset,
  isS1239Simulated,
}: DataTransparencySectionProps) {
  const activeRecordsCount = dataset.processedFilings.filter(
    (r) => r.disposition === 'active'
  ).length;
  const duplicateCount = dataset.processedFilings.filter(
    (r) => r.disposition === 'duplicate'
  ).length;
  const supersededCount = dataset.processedFilings.filter(
    (r) => r.disposition === 'superseded'
  ).length;

  const fullMissingYears = dataset.missingFinancialYears
    .filter((g) => g.kind === 'full_year_missing')
    .map((g) => g.financialYear);
  const accountsOnlyYears = dataset.missingFinancialYears
    .filter(
      (g) =>
        g.kind === 'partial_filings_missing' &&
        g.missingForms.includes('Annual return')
    )
    .map((g) => g.financialYear);

  const unitIssue = dataset.issues.find(
    (i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
  );
  const loanIssue = dataset.issues.find(
    (i) => i.ruleCode === 'LOAN_CHRONOLOGY_INCONSISTENCY'
  );
  const slashDateIssue = dataset.issues.find(
    (i) => i.ruleCode === 'DATE_FORMAT_INCONSISTENCY'
  );
  const latestRevision = dataset.revisions[0];
  const unitMismatchId = unitIssue?.affectedFilingIds[0] ?? 'unit-mismatch filing';
  const unitMismatchReported =
    unitIssue !== undefined
      ? `${String(unitIssue.evidence.reportedRevenueRaw)} ${String(unitIssue.evidence.reportedUnit)}`
      : null;

  return (
    <section className="story-section" aria-labelledby="data-transparency-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Section 5 · Epistemic Provenance</span>
          <h2 id="data-transparency-heading" className="section-title">
            Data Transparency &amp; Uncertainty Ledger
          </h2>
          <p className="section-lead">
            Every number on this page belongs to one of four explicit classifications. FileSure
            never hides missing years, blends speculative unit corrections into reported history,
            or computes an arbitrary company health score.
          </p>
        </div>
      </div>

      <div className="epistemic-grid">
        <article className="epistemic-card">
          <div style={{ justifySelf: 'start' }}>
            <EpistemicBadge kind="reported_fact" />
          </div>
          <strong className="tabular-nums">
            {dataset.rawRecords.length} raw filings ({activeRecordsCount} active,{' '}
            {duplicateCount} duplicate, {supersededCount} superseded)
          </strong>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            Original filing figures, dates, and units preserved verbatim.
            {slashDateIssue
              ? ` Non-ISO filing dates (${slashDateIssue.affectedFilingIds.join(', ')}) are normalized while preserving raw strings.`
              : ''}
            {latestRevision
              ? ` Superseded revisions (${latestRevision.supersededIds.join(', ')}) remain retained alongside ${latestRevision.activeId}.`
              : ''}
          </p>
        </article>

        <article className="epistemic-card">
          <div style={{ justifySelf: 'start' }}>
            <EpistemicBadge kind="calculated_metric" />
          </div>
          <strong className="tabular-nums">
            {dataset.financialSummary.yearsWithAccounts} normalized FY series points
          </strong>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            Exact rupee/lakh/crore unit scaling, profit margins, equity capital totals, and
            consecutive-year YoY changes. YoY growth is omitted (<span className="mono">null</span>)
            immediately after missing FYs or zero/loss bases.
          </p>
        </article>

        <article className="epistemic-card">
          <div style={{ justifySelf: 'start' }}>
            <EpistemicBadge kind="suspected_anomaly" />
          </div>
          <strong className="tabular-nums">
            {dataset.issueSummary.requiresInvestigationCount} items requiring investigation (
            {dataset.issueSummary.totalIssues} total findings)
          </strong>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            Includes missing FY {fullMissingYears.join(', ') || 'none'},{' '}
            {unitIssue ? `${unitIssue.affectedFilingIds.join(', ')} unit mismatch` : 'unit checks'},
            and {loanIssue ? `${loanIssue.evidence.repaymentId} loan chronology` : 'chronology checks'}
            —flagged for review rather than auto-invalidated.
          </p>
        </article>

        <article className="epistemic-card">
          <div style={{ justifySelf: 'start' }}>
            <EpistemicBadge kind="hypothetical_correction" />
          </div>
          <strong>
            {!unitIssue
              ? 'No suspected unit mismatch detected'
              : isS1239Simulated
                ? `Simulation active on chart (${unitMismatchId} as ${String(unitIssue.evidence.candidateUnit)})`
                : `Off by default (Reported ${unitMismatchId} = ${unitMismatchReported})`}
          </strong>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {unitIssue
              ? `Interpreting ${unitMismatchId} (FY ${unitIssue.affectedFinancialYears.join(', ')}) as ${String(unitIssue.evidence.candidateUnit)} (${formatLakhs(Number(unitIssue.evidence.simulatedRevenueLakhs ?? 0))}) is strictly an optional simulation in Section 2 and never alters default reported totals.`
              : 'Hypothetical corrections are separated from reported figures whenever unit anomalies are flagged.'}
          </p>
        </article>
      </div>

      <ul className="transparency-list" aria-label="Explicit uncertainty disclosures">
        <li>
          <strong>Missing Financial Year ({fullMissingYears.join(', ') || 'None'}):</strong>{' '}
          {fullMissingYears.length > 0
            ? 'Represented as an explicit gap with null values; no interpolated revenue or profit is generated.'
            : 'No full missing financial years detected between earliest and latest reported periods.'}
        </li>
        <li>
          <strong>
            Annual Returns Absent from Supplied Dataset (
            {accountsOnlyYears.length > 0 ? accountsOnlyYears.join(', ') : 'None'}):
          </strong>{' '}
          {accountsOnlyYears.length > 0
            ? 'These financial years have Accounts filings without a matching Annual return in the supplied JSON and are noted as dataset gaps rather than regulatory non-compliance.'
            : 'All financial years with Accounts also include an Annual return in this dataset.'}
        </li>
        {loanIssue ? (
          <li>
            <strong>
              Loan Repayment Chronology ({String(loanIssue.evidence.repaymentId)} vs.{' '}
              {String(loanIssue.evidence.laterMatchingRegistrationId ?? 'Registration')}):
            </strong>{' '}
            {loanIssue.description}
          </li>
        ) : null}
      </ul>
    </section>
  );
}
