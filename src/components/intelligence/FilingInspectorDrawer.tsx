import { AlertTriangle, FlaskConical, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  formatCrores,
  formatIndianDate,
  formatInr,
  formatLakhs,
  formatRawFinancialValue,
} from '../../domain/formatters';
import { buildFilingInspectionDetail } from '../../domain/queries';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { EpistemicBadge } from '../financial/EpistemicBadge';

export interface FilingInspectorDrawerProps {
  dataset: ProcessedCompanyDataset;
  sourceIndex: number | null;
  onSelectSourceIndex: (sourceIndex: number) => void;
  onClose: () => void;
}

export function FilingInspectorDrawer({
  dataset,
  sourceIndex,
  onSelectSourceIndex,
  onClose,
}: FilingInspectorDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const detail =
    sourceIndex !== null ? buildFilingInspectionDetail(dataset, sourceIndex) : null;
  const isOpen = detail !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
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
  }, [isOpen]);

  // Fallback light-dismiss for browsers lacking native `closedby="any"` (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="inspector-drawer"
      aria-labelledby="inspector-drawer-title"
      onClose={handleDialogClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {detail ? (
        <>
          <div className="drawer-header">
            <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div className="timeline-meta-row">
                <span className="provenance-chip">{detail.record.id}</span>
                <span className="badge badge-low">{detail.record.form}</span>
                <EpistemicBadge kind={detail.record.epistemicKind} />
              </div>
              <h1 id="inspector-drawer-title" className="drawer-title">
                Filing Inspector — {detail.record.id} (Record #{detail.record.sourceIndex + 1})
              </h1>
            </div>

            <button
              type="button"
              className="btn-secondary"
              autoFocus
              style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.65rem' }}
              aria-label="Close filing inspector"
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

          <div className="drawer-body">
            {/* 1. Original Filing Information & 4. Filing Date / Parsed Date */}
            <section className="drawer-section" aria-label="Original filing summary">
              <h2 className="drawer-section-title">1. Original Filing &amp; Parsed Date</h2>
              <div className="meta-list">
                <div className="meta-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Filing ID &amp; Form</span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {detail.record.id} · {detail.record.form}
                  </span>
                </div>
                <div className="meta-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Raw Filed String</span>
                  <span className="mono">
                    &quot;{detail.record.raw.filed}&quot; ({detail.record.filedDate.format})
                  </span>
                </div>
                <div className="meta-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Parsed Canonical Date</span>
                  <span style={{ fontWeight: 600 }}>
                    {formatIndianDate(detail.record.filedDate.iso)} (
                    <span className="mono">{detail.record.filedDate.iso}</span>)
                  </span>
                </div>
                <div className="meta-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Financial Year</span>
                  <span className="mono">
                    {detail.record.financialYear ? `FY ${detail.record.financialYear}` : 'N/A'}
                  </span>
                </div>
                <div className="meta-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Disposition</span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {detail.record.disposition}
                  </span>
                </div>
                {detail.record.raw.note ? (
                  <div className="meta-row">
                    <span style={{ color: 'var(--text-secondary)' }}>Raw Note</span>
                    <span>{detail.record.raw.note}</span>
                  </div>
                ) : null}
              </div>
            </section>

            {/* 3. Normalized Financial Values */}
            {detail.normalizedMonetaryFields.length > 0 ? (
              <section className="drawer-section" aria-label="Normalized financial values">
                <h2 className="drawer-section-title">2. Normalized Financial Values</h2>
                <div className="meta-list">
                  {detail.normalizedMonetaryFields.map((field) => (
                    <div key={field.label} className="meta-row">
                      <span style={{ color: 'var(--text-secondary)' }}>{field.label}</span>
                      <div style={{ textAlign: 'end' }}>
                        <div className="tabular-nums" style={{ fontWeight: 700 }}>
                          {formatInr(field.value.inr)}
                        </div>
                        <div
                          className="mono"
                          style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}
                        >
                          Raw: {formatRawFinancialValue(field.value.rawValue, field.value.rawUnit, field.value.rawDecimalPlaces)} · {formatLakhs(field.value.lakhs)} · {formatCrores(field.value.crores, { maximumFractionDigits: 4 })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Optional Hypothetical Simulation for S1239 */}
            {detail.hypotheticalSimulation ? (
              <section
                className="drawer-section drawer-section--simulation"
                aria-label="Hypothetical unit simulation"
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
                  <h2 className="drawer-section-title" style={{ color: 'var(--epistemic-simulation-fg)' }}>
                    <FlaskConical
                      size={12}
                      aria-hidden="true"
                      style={{ display: 'inline', verticalAlign: '-1px', marginInlineEnd: '4px' }}
                    />
                    Reported vs. Optional Hypothetical Simulation
                  </h2>
                  <EpistemicBadge kind="hypothetical_correction" />
                </div>

                <div style={{ fontSize: 'var(--text-xs)', display: 'grid', gap: 'var(--space-2)' }}>
                  <div>
                    <strong>Reported Default (Kept):</strong>{' '}
                    <span>{detail.hypotheticalSimulation.reportedSummary}</span>
                  </div>
                  <div>
                    <strong>Optional Simulation (If Crores):</strong>{' '}
                    <span>{detail.hypotheticalSimulation.simulatedSummary}</span>
                  </div>
                </div>
              </section>
            ) : null}

            {/* 5. Duplicate Relationships (e.g. S1081 both records) */}
            {detail.duplicatePartners.length > 1 ? (
              <section className="drawer-section" aria-label="Duplicate filing relationship">
                <h2 className="drawer-section-title">
                  3. Duplicate Filing Group ({detail.duplicatePartners.length} Raw Records)
                </h2>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  Both raw records are preserved. The ISO-dated record is canonical; the DD/MM/YYYY
                  copy is retained with disposition <span className="mono">duplicate</span>.
                </p>
                <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
                  {detail.duplicatePartners.map((partner) => (
                    <div
                      key={partner.sourceIndex}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--space-2)',
                        padding: 'var(--space-2) var(--space-3)',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: 'var(--text-xs)',
                      }}
                    >
                      <div>
                        <span className="mono" style={{ fontWeight: 700 }}>
                          Row {partner.sourceIndex + 1} (index #{partner.sourceIndex}) · {partner.id}
                        </span>{' '}
                        · raw filed{' '}
                        <span className="mono">&quot;{partner.raw.filed}&quot;</span> (
                        {partner.disposition === 'active' ? 'Canonical Active' : 'Duplicate Copy'})
                      </div>

                      {partner.sourceIndex !== detail.record.sourceIndex ? (
                        <button
                          type="button"
                          className="filing-link-chip"
                          onClick={() => onSelectSourceIndex(partner.sourceIndex)}
                        >
                          View #{partner.sourceIndex + 1}
                        </button>
                      ) : (
                        <span className="badge badge-info">Viewing</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 5b. Revision Relationship (e.g. S1166 <-> S1171) */}
            {detail.revisionChain ? (
              <section className="drawer-section" aria-label="Revision relationship">
                <h2 className="drawer-section-title">
                  Revision Chain — FY {detail.revisionChain.financialYear}
                </h2>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  {detail.revisionChain.resolutionReason}.
                </p>
                {detail.revisionChain.deltaSummary ? (
                  <div
                    className="meta-list"
                    style={{
                      padding: 'var(--space-2) var(--space-3)',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div className="meta-row">
                      <span style={{ color: 'var(--text-secondary)' }}>Revenue Delta</span>
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {detail.revisionChain.deltaSummary.revenueDeltaInr >= 0 ? '+' : ''}
                        {formatInr(detail.revisionChain.deltaSummary.revenueDeltaInr)} (
                        {detail.revisionChain.deltaSummary.revenueDeltaLakhs >= 0 ? '+' : ''}
                        {formatLakhs(detail.revisionChain.deltaSummary.revenueDeltaLakhs)})
                      </span>
                    </div>
                    <div className="meta-row">
                      <span style={{ color: 'var(--text-secondary)' }}>Profit Delta</span>
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {formatInr(detail.revisionChain.deltaSummary.profitDeltaInr)} (
                        {formatLakhs(detail.revisionChain.deltaSummary.profitDeltaLakhs)})
                      </span>
                    </div>
                  </div>
                ) : null}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                  {detail.revisionCounterparts.map((counterpart) => (
                    <button
                      key={counterpart.sourceIndex}
                      type="button"
                      className="filing-link-chip"
                      disabled={counterpart.sourceIndex === detail.record.sourceIndex}
                      onClick={() => onSelectSourceIndex(counterpart.sourceIndex)}
                    >
                      {counterpart.id} ({counterpart.disposition})
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 6. Associated Data-Quality Findings (e.g. S1190 chronology) */}
            {detail.relatedIssues.length > 0 ? (
              <section
                className="drawer-section drawer-section--warning"
                aria-label="Associated data-quality findings"
              >
                <h2 className="drawer-section-title" style={{ color: 'var(--status-high-fg)' }}>
                  <AlertTriangle
                    size={12}
                    aria-hidden="true"
                    style={{ display: 'inline', verticalAlign: '-1px', marginInlineEnd: '4px' }}
                  />
                  Associated Data-Quality Findings ({detail.relatedIssues.length})
                </h2>

                <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
                  {detail.relatedIssues.map((item) => (
                    <div
                      key={item.issue.id}
                      style={{
                        padding: 'var(--space-3)',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: 'var(--text-xs)',
                        display: 'grid',
                        gap: 'var(--space-2)',
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }}>
                        <strong>{item.issue.title}</strong>
                        <span className="badge badge-low">{item.confirmationLabel}</span>
                      </div>
                      <p style={{ color: 'var(--text-primary)', lineHeight: 1.5 }}>
                        {item.issue.description}
                      </p>
                      <p style={{ color: 'var(--text-secondary)' }}>
                        <strong>Suggested investigation:</strong> {item.suggestedInvestigation}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 2. Original Raw JSON & 7. Source Provenance */}
            <section className="drawer-section" aria-label="Raw JSON and source provenance">
              <h2 className="drawer-section-title">
                Raw JSON Record &amp; Source Provenance (Row {detail.record.sourceIndex + 1} of{' '}
                {dataset.rawRecords.length} · Raw Index #{detail.record.sourceIndex})
              </h2>
              <pre className="raw-json-pre">
                <code>{detail.rawJsonPretty}</code>
              </pre>
            </section>
          </div>
        </>
      ) : null}
    </dialog>
  );
}
