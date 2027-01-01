import { Printer, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  formatCompactIndianCurrency,
  formatCrores,
  formatInr,
  formatLakhs,
  formatRawFinancialValue,
} from '../../domain/formatters';
import { enrichDataQualityIssues } from '../../domain/queries';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { deriveExecutiveStory } from '../financial/deriveFinancialStory';

export interface PrintableCompanyReportModalProps {
  open: boolean;
  dataset: ProcessedCompanyDataset;
  sourceLabel: string;
  onClose: () => void;
}

export function PrintableCompanyReportModal({
  open,
  dataset,
  sourceLabel,
  onClose,
}: PrintableCompanyReportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const story = deriveExecutiveStory(dataset);
  const enrichedIssues = enrichDataQualityIssues(dataset);
  const unitIssue = dataset.issues.find(
    (i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open || dialog.hasAttribute('open')) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="report-modal"
      aria-labelledby="printable-report-title"
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="drawer-header no-print">
        <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
          <span className="section-kicker">Print &amp; PDF Dossier</span>
          <h1 id="printable-report-title" className="drawer-title">
            Company Financial Summary — {dataset.company}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button
            type="button"
            className="btn-primary"
            autoFocus
            style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.85rem' }}
            onClick={() => window.print()}
          >
            <Printer size={15} aria-hidden="true" />
            Print / Save PDF
          </button>

          <button
            type="button"
            className="btn-secondary"
            style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.65rem' }}
            aria-label="Close printable report preview"
            onClick={() => {
              if (dialogRef.current && typeof dialogRef.current.close === 'function') {
                dialogRef.current.close();
              } else {
                onClose();
              }
            }}
          >
            <X size={16} aria-hidden="true" />
            Close
          </button>
        </div>
      </div>

      <div className="report-sheet">
        <header className="report-sheet-header">
          <div>
            <div className="section-kicker">FileSure Corporate Intelligence Report</div>
            <h2 className="company-title" style={{ marginBlockStart: '0.25rem' }}>
              {dataset.company}
            </h2>
            {dataset.note ? (
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBlockStart: '0.25rem' }}>
                Disclosure: {dataset.note}
              </p>
            ) : null}
          </div>

          <div className="report-meta-block">
            <div>
              <strong>Source:</strong> <span className="mono">{sourceLabel}</span>
            </div>
            <div>
              <strong>Incorporated:</strong> {story.incorporationDateLabel ?? 'Not in dataset'}
            </div>
            <div>
              <strong>Total Equity Raised:</strong>{' '}
              <span className="tabular-nums">{formatInr(story.totalEquityRaisedInr)}</span>
            </div>
            <div>
              <strong>Records Preserved:</strong> {dataset.rawRecords.length} raw
            </div>
          </div>
        </header>

        <section className="report-section">
          <h3 className="report-h3">1. Executive Summary &amp; Epistemic Narrative</h3>
          <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
            {story.narrativeBlocks.map((block) => (
              <p key={block.id} style={{ fontSize: 'var(--text-xs)', lineHeight: 1.55 }}>
                <strong>[{block.label}]</strong> {block.text}
              </p>
            ))}
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h3">
            2. Normalized Financial Performance (Reported Defaults)
          </h3>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">FY</th>
                <th scope="col">Filing</th>
                <th scope="col">Raw Reported</th>
                <th scope="col">Revenue (₹ L)</th>
                <th scope="col">Revenue (₹ Cr)</th>
                <th scope="col">Profit / Loss (₹ L)</th>
                <th scope="col">Margin</th>
                <th scope="col">YoY Rev</th>
              </tr>
            </thead>
            <tbody>
              {dataset.financialSeries.map((pt) => (
                <tr
                  key={pt.financialYear}
                  className={pt.status === 'missing' ? 'row-missing' : undefined}
                >
                  <th scope="row" className="mono">
                    {pt.financialYear}
                  </th>
                  <td className="mono">{pt.sourceFilingId ?? 'Missing FY'}</td>
                  <td className="mono">
                    {pt.rawRevenue !== null && pt.rawUnit
                      ? formatRawFinancialValue(pt.rawRevenue, pt.rawUnit)
                      : '—'}
                  </td>
                  <td className="tabular-nums">
                    {pt.revenueLakhs !== null ? formatLakhs(pt.revenueLakhs) : '—'}
                  </td>
                  <td className="tabular-nums">
                    {pt.revenueCrores !== null ? formatCrores(pt.revenueCrores) : '—'}
                  </td>
                  <td className="tabular-nums">
                    {pt.profitLakhs !== null ? formatLakhs(pt.profitLakhs) : '—'}
                  </td>
                  <td className="tabular-nums">
                    {pt.profitMarginPct !== null ? `${pt.profitMarginPct}%` : '—'}
                  </td>
                  <td className="tabular-nums">
                    {pt.revenueYoYChangePct !== null ? `${pt.revenueYoYChangePct}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {unitIssue ? (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--epistemic-simulation-fg)', marginBlockStart: 'var(--space-2)' }}>
              <strong>[Hypothetical Simulation Disclosure]</strong> Filing{' '}
              {unitIssue.affectedFilingIds.join(', ')} (FY{' '}
              {unitIssue.affectedFinancialYears.join(', ')}) is kept at its reported value above (
              {String(unitIssue.evidence.reportedRevenueRaw)}{' '}
              {String(unitIssue.evidence.reportedUnit)}). Under optional crores simulation,
              revenue would equal{' '}
              {formatCompactIndianCurrency(Number(unitIssue.evidence.simulatedRevenueInr ?? 0))}.
            </p>
          ) : null}
        </section>

        <section className="report-section">
          <h3 className="report-h3">
            3. Data Quality Findings &amp; Disclosures ({dataset.issueSummary.totalIssues} Total ·{' '}
            {dataset.issueSummary.requiresInvestigationCount} To Investigate)
          </h3>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBlockEnd: 'var(--space-2)' }}>
            Severity breakdown: {dataset.issueSummary.bySeverity.high} High,{' '}
            {dataset.issueSummary.bySeverity.medium} Medium,{' '}
            {dataset.issueSummary.bySeverity.low} Low,{' '}
            {dataset.issueSummary.bySeverity.info} Informational. No composite company health score
            is generated.
          </p>
          <ul style={{ display: 'grid', gap: 'var(--space-2)', fontSize: 'var(--text-xs)' }}>
            {enrichedIssues.map((item) => (
              <li key={item.issue.id} className="report-issue-row">
                <strong>
                  [{item.issue.severity.toUpperCase()} · {item.confirmationLabel}] {item.issue.title}:
                </strong>{' '}
                {item.issue.description}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </dialog>
  );
}
