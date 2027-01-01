import { AlertTriangle, FileX2, RotateCcw, Upload } from 'lucide-react';
import type { SchemaValidationIssue } from '../../domain/types';

export function LoadingState() {
  return (
    <section
      className="state-card"
      role="status"
      aria-live="polite"
      aria-label="Loading corporate filing dataset"
    >
      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        <div
          className="skeleton-bar"
          style={{ inlineSize: '10rem', blockSize: '1.25rem' }}
        />
        <div
          className="skeleton-bar"
          style={{ inlineSize: 'min(26rem, 100%)', blockSize: '2rem' }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
          gap: 'var(--space-3)',
        }}
      >
        <div className="skeleton-bar" style={{ blockSize: '4.5rem' }} />
        <div className="skeleton-bar" style={{ blockSize: '4.5rem' }} />
        <div className="skeleton-bar" style={{ blockSize: '4.5rem' }} />
      </div>

      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        <div className="skeleton-bar" style={{ inlineSize: '100%', blockSize: '1rem' }} />
        <div className="skeleton-bar" style={{ inlineSize: '88%', blockSize: '1rem' }} />
        <div className="skeleton-bar" style={{ inlineSize: '72%', blockSize: '1rem' }} />
      </div>

      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
        Validating filing schema, resolving revisions, and normalizing financial units…
      </p>
    </section>
  );
}

export interface RecoveryActionProps {
  onRestoreDefault?: () => void;
  onOpenUpload?: () => void;
}

export function EmptyState({ onRestoreDefault, onOpenUpload }: RecoveryActionProps) {
  return (
    <section className="state-card" aria-labelledby="empty-state-heading">
      <div className="state-icon-box state-icon-box--empty">
        <FileX2 size={22} aria-hidden="true" />
      </div>

      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        <h1 id="empty-state-heading" className="section-title">
          No company filings loaded
        </h1>
        <p className="section-lead">
          The active dataset has no filing records to analyze. FileSure requires at least one
          validated filing record to construct a corporate timeline, verify financial-year
          continuity, and surface data-quality findings.
        </p>
      </div>

      {onRestoreDefault || onOpenUpload ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          {onRestoreDefault ? (
            <button type="button" className="btn-primary" onClick={onRestoreDefault}>
              <RotateCcw size={16} aria-hidden="true" />
              Restore default dataset (filings.json)
            </button>
          ) : null}
          {onOpenUpload ? (
            <button type="button" className="btn-secondary" onClick={onOpenUpload}>
              <Upload size={16} aria-hidden="true" />
              Load another JSON file
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export interface InvalidDataStateProps extends RecoveryActionProps {
  issues: SchemaValidationIssue[];
}

export function InvalidDataState({
  issues,
  onRestoreDefault,
  onOpenUpload,
}: InvalidDataStateProps) {
  return (
    <section className="state-card" role="alert" aria-labelledby="invalid-state-heading">
      <div className="state-icon-box state-icon-box--error">
        <AlertTriangle size={22} aria-hidden="true" />
      </div>

      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        <h1 id="invalid-state-heading" className="section-title">
          Invalid filing dataset
        </h1>
        <p className="section-lead">
          Schema validation failed with {issues.length} issue{issues.length === 1 ? '' : 's'}.
          Processing halted so no malformed values or guessed defaults are presented as reported
          facts.
        </p>
      </div>

      <ul className="validation-issue-list" aria-label="Schema validation errors">
        {issues.map((issue, idx) => (
          <li key={`${issue.code}-${issue.path}-${idx}`} className="validation-issue-item">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }}>
              <span className="mono" style={{ fontWeight: 700, color: 'var(--status-high-fg)' }}>
                {issue.code}
              </span>
              <span className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                {issue.path}
              </span>
            </div>
            <p style={{ color: 'var(--text-primary)' }}>{issue.message}</p>
          </li>
        ))}
      </ul>

      {onRestoreDefault || onOpenUpload ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          {onRestoreDefault ? (
            <button type="button" className="btn-primary" onClick={onRestoreDefault}>
              <RotateCcw size={16} aria-hidden="true" />
              Restore default dataset (filings.json)
            </button>
          ) : null}
          {onOpenUpload ? (
            <button type="button" className="btn-secondary" onClick={onOpenUpload}>
              <Upload size={16} aria-hidden="true" />
              Load another JSON file
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
