import { Download, FileSpreadsheet, Printer, RotateCcw, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { CompanyIdentityHeader } from './CompanyIdentityHeader';
import { SectionNav, type ShellSectionId } from './SectionNav';

export type DatasetViewMode = 'live' | 'loading' | 'empty' | 'invalid';

export interface AppShellProps {
  viewMode: DatasetViewMode;
  onChangeViewMode?: (mode: DatasetViewMode) => void;
  dataset: ProcessedCompanyDataset | null;
  activeSection: ShellSectionId;
  onSelectSection: (section: ShellSectionId) => void;
  sourceLabel?: string;
  isCustomDataset?: boolean;
  announcement?: string;
  onOpenUpload?: () => void;
  onResetToSample?: () => void;
  onExportCsv?: () => void;
  onOpenReport?: () => void;
  children: ReactNode;
}

const VIEW_MODES: Array<{ id: DatasetViewMode; label: string }> = [
  { id: 'live', label: 'Live Dataset' },
  { id: 'loading', label: 'Loading' },
  { id: 'empty', label: 'Empty' },
  { id: 'invalid', label: 'Invalid JSON' },
];

export function AppShell({
  viewMode,
  onChangeViewMode,
  dataset,
  activeSection,
  onSelectSection,
  sourceLabel = 'Sample: filings.json',
  isCustomDataset = false,
  announcement = '',
  onOpenUpload,
  onResetToSample,
  onExportCsv,
  onOpenReport,
  children,
}: AppShellProps) {
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <div
        className="visually-hidden"
        role="status"
        aria-label="Application status announcements"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </div>

      <header>
        <div className="utility-bar">
          <div className="shell-container utility-bar-inner">
            <div className="brand-lockup">
              <span className="brand-mark">
                <FileSpreadsheet size={16} aria-hidden="true" />
              </span>
              <div className="brand-titles">
                <span className="brand-name">FileSure</span>
                <span className="brand-divider" aria-hidden="true">
                  /
                </span>
                <span className="brand-subtitle">Corporate Filing Intelligence</span>
              </div>
            </div>

            <div className="utility-actions">
              <span className="source-pill" title={sourceLabel}>
                {sourceLabel}
              </span>

              {onOpenUpload ? (
                <button
                  type="button"
                  className="utility-btn utility-btn--accent"
                  onClick={onOpenUpload}
                >
                  <Upload size={13} aria-hidden="true" />
                  Load Company Data
                </button>
              ) : null}

              {viewMode === 'live' && dataset && onExportCsv ? (
                <button
                  type="button"
                  className="utility-btn"
                  onClick={onExportCsv}
                >
                  <Download size={13} aria-hidden="true" />
                  Export CSV
                </button>
              ) : null}

              {viewMode === 'live' && dataset && onOpenReport ? (
                <button
                  type="button"
                  className="utility-btn"
                  onClick={onOpenReport}
                >
                  <Printer size={13} aria-hidden="true" />
                  Company Report
                </button>
              ) : null}

              {isCustomDataset && onResetToSample ? (
                <button
                  type="button"
                  className="utility-btn"
                  onClick={onResetToSample}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset Sample
                </button>
              ) : null}

              {onChangeViewMode ? (
                <div
                  className="state-switcher"
                  role="group"
                  aria-label="Dataset state preview"
                >
                  <span className="state-switcher-label">State:</span>
                  {VIEW_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className="state-pill-btn"
                      aria-pressed={viewMode === mode.id}
                      onClick={() => onChangeViewMode(mode.id)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {viewMode === 'live' && dataset ? (
          <CompanyIdentityHeader
            dataset={dataset}
            onSelectSection={(sec) => onSelectSection(sec)}
          />
        ) : null}
      </header>

      {viewMode === 'live' && dataset ? (
        <SectionNav
          activeSection={activeSection}
          onSelectSection={onSelectSection}
          counts={{
            filings: dataset.rawRecords.length,
            financialYears: dataset.financialYearCoverage.length,
            issues: dataset.issueSummary.totalIssues,
          }}
        />
      ) : null}

      <main id="main-content" tabIndex={-1} className="shell-main">
        <div className="shell-container">{children}</div>
      </main>

      <footer className="shell-footer">
        <div className="shell-container footer-inner">
          <span>
            FileSure · A Company&apos;s Story — Reported facts separated from calculated metrics,
            suspected anomalies, and hypothetical simulations.
          </span>
          <span className="mono">FileSure Corporate Intelligence</span>
        </div>
      </footer>
    </div>
  );
}
