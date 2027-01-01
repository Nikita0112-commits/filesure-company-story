import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import filingsJson from '../filings.json';
import { FinancialStoryDashboard } from './components/financial/FinancialStoryDashboard';
import { FilingInspectorDrawer } from './components/intelligence/FilingInspectorDrawer';
import { AppShell, type DatasetViewMode } from './components/layout/AppShell';
import type { ShellSectionId } from './components/layout/SectionNav';
import {
  EmptyState,
  InvalidDataState,
  LoadingState,
} from './components/states/StateViews';
import {
  generateFilingLedgerCsv,
  sanitizeDownloadFilename,
} from './domain/exports';
import { processCompanyDataset } from './domain/pipeline';
import type { ProcessedFilingRecord } from './domain/types';

const CompanyTimelineSection = lazy(() =>
  import('./components/intelligence/CompanyTimelineSection').then((m) => ({
    default: m.CompanyTimelineSection,
  }))
);
const DataHealthCentreSection = lazy(() =>
  import('./components/intelligence/DataHealthCentreSection').then((m) => ({
    default: m.DataHealthCentreSection,
  }))
);
const FilingLedgerSection = lazy(() =>
  import('./components/intelligence/FilingLedgerSection').then((m) => ({
    default: m.FilingLedgerSection,
  }))
);
const LoadCompanyModal = lazy(() =>
  import('./components/upload/LoadCompanyModal').then((m) => ({
    default: m.LoadCompanyModal,
  }))
);
const PrintableCompanyReportModal = lazy(() =>
  import('./components/export/PrintableCompanyReport').then((m) => ({
    default: m.PrintableCompanyReportModal,
  }))
);

const INVALID_SAMPLE_PAYLOAD = {
  company: '',
  filings: [
    {
      id: 'BAD-01',
      form: 'Accounts',
      filed: '2021-02-29',
      financial_year: '2021-25',
      unit: 'millions',
      revenue: 'not-a-number',
      profit: null,
    },
  ],
};

export interface AppProps {
  rawInput?: unknown;
  initialViewMode?: DatasetViewMode;
  showStateSwitcher?: boolean;
}

export function App({
  rawInput = filingsJson,
  initialViewMode = 'live',
  showStateSwitcher = false,
}: AppProps) {
  const [viewMode, setViewMode] = useState<DatasetViewMode>(initialViewMode);
  const [activeInput, setActiveInput] = useState<unknown>(rawInput);
  const [sourceLabel, setSourceLabel] = useState<string>('Sample: filings.json');
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);

  const [activeSection, setActiveSection] = useState<ShellSectionId>('overview');
  const [inspectedSourceIndex, setInspectedSourceIndex] = useState<number | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string>('');

  useEffect(() => {
    setActiveInput(rawInput);
    setIsCustomDataset(false);
    setSourceLabel('Sample: filings.json');
    setInspectedSourceIndex(null);
  }, [rawInput]);

  const result = useMemo(() => processCompanyDataset(activeInput), [activeInput]);
  const invalidPreview = useMemo(
    () => processCompanyDataset(INVALID_SAMPLE_PAYLOAD),
    []
  );

  const effectiveMode: DatasetViewMode = useMemo(() => {
    if (viewMode !== 'live') {
      return viewMode;
    }
    if (result.ok) {
      return 'live';
    }
    const onlyEmpty = result.validation.issues.every(
      (issue) =>
        issue.code === 'EMPTY_JSON' ||
        issue.code === 'EMPTY_OBJECT' ||
        issue.code === 'EMPTY_FILINGS'
    );
    return onlyEmpty ? 'empty' : 'invalid';
  }, [viewMode, result]);

  useEffect(() => {
    if (effectiveMode === 'live' && result.ok) {
      document.title = `${result.dataset.company} | FileSure — A Company's Story`;
    } else if (effectiveMode === 'loading') {
      document.title = 'Loading Dataset | FileSure';
    } else if (effectiveMode === 'empty') {
      document.title = 'Empty Dataset | FileSure';
    } else {
      document.title = 'Invalid Dataset | FileSure';
    }
  }, [effectiveMode, result]);

  const activeDataset = effectiveMode === 'live' && result.ok ? result.dataset : null;

  const handleResetToSample = useCallback(() => {
    setActiveInput(filingsJson);
    setIsCustomDataset(false);
    setSourceLabel('Sample: filings.json');
    setViewMode('live');
    setInspectedSourceIndex(null);
    setAnnouncement('Restored default sample dataset: Tarangini Packaging Private Limited.');
    if (typeof document !== 'undefined') {
      document.documentElement.scrollTop = 0;
    }
  }, []);

  const handleSubmitJsonText = useCallback((jsonText: string, label: string) => {
    const check = processCompanyDataset(jsonText);
    setActiveInput(jsonText);
    setIsCustomDataset(true);
    setSourceLabel(label);
    setViewMode('live');
    setInspectedSourceIndex(null);
    setActiveSection('overview');

    if (check.ok) {
      setAnnouncement(
        `Loaded ${check.dataset.company} with ${check.dataset.rawRecords.length} filing records.`
      );
    } else {
      setAnnouncement(
        `Failed to load ${label}: ${check.validation.issues.length} validation issue(s) found.`
      );
    }
  }, []);

  const handleInspectFilingId = useCallback(
    (filingId: string) => {
      if (!activeDataset) return;
      const canonicalOrFirst =
        activeDataset.processedFilings.find(
          (r) => r.id === filingId && r.disposition === 'active'
        ) ?? activeDataset.processedFilings.find((r) => r.id === filingId);
      if (canonicalOrFirst) {
        setInspectedSourceIndex(canonicalOrFirst.sourceIndex);
      }
    },
    [activeDataset]
  );

  const handleCloseInspector = useCallback(() => {
    setInspectedSourceIndex(null);
  }, []);

  const handleExportCsv = useCallback(
    (recordsOverride?: ProcessedFilingRecord[]) => {
      if (!activeDataset) return;
      const csv = generateFilingLedgerCsv(activeDataset, recordsOverride);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sanitizeDownloadFilename(activeDataset.company)}-filing-ledger.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setAnnouncement(
        `Exported ${recordsOverride ? recordsOverride.length : activeDataset.rawRecords.length} filing records as CSV.`
      );
    },
    [activeDataset]
  );

  const handleOpenUpload = useCallback(() => setIsUploadOpen(true), []);
  const handleCloseUpload = useCallback(() => setIsUploadOpen(false), []);
  const handleOpenReport = useCallback(() => setIsReportOpen(true), []);
  const handleCloseReport = useCallback(() => setIsReportOpen(false), []);

  return (
    <AppShell
      viewMode={effectiveMode}
      onChangeViewMode={showStateSwitcher ? setViewMode : undefined}
      dataset={activeDataset}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      sourceLabel={sourceLabel}
      isCustomDataset={isCustomDataset}
      announcement={announcement}
      onOpenUpload={handleOpenUpload}
      onResetToSample={handleResetToSample}
      onExportCsv={() => handleExportCsv()}
      onOpenReport={handleOpenReport}
    >
      {effectiveMode === 'loading' ? <LoadingState /> : null}

      {effectiveMode === 'empty' ? (
        <EmptyState
          onRestoreDefault={
            isCustomDataset || viewMode !== 'live' ? handleResetToSample : undefined
          }
          onOpenUpload={handleOpenUpload}
        />
      ) : null}

      {effectiveMode === 'invalid' ? (
        <InvalidDataState
          issues={
            !result.ok
              ? result.validation.issues
              : !invalidPreview.ok
                ? invalidPreview.validation.issues
                : []
          }
          onRestoreDefault={
            isCustomDataset || viewMode !== 'live' ? handleResetToSample : undefined
          }
          onOpenUpload={handleOpenUpload}
        />
      ) : null}

      {effectiveMode === 'live' && activeDataset ? (
        <>
          {activeSection === 'overview' ? (
            <FinancialStoryDashboard dataset={activeDataset} variant="full" />
          ) : activeSection === 'financials' ? (
            <FinancialStoryDashboard dataset={activeDataset} variant="charts-only" />
          ) : (
            <Suspense fallback={<LoadingState />}>
              {activeSection === 'timeline' ? (
                <CompanyTimelineSection
                  dataset={activeDataset}
                  onInspectFiling={setInspectedSourceIndex}
                />
              ) : activeSection === 'quality' ? (
                <DataHealthCentreSection
                  dataset={activeDataset}
                  onInspectFilingId={handleInspectFilingId}
                />
              ) : (
                <FilingLedgerSection
                  dataset={activeDataset}
                  selectedSourceIndex={inspectedSourceIndex}
                  onInspectFiling={setInspectedSourceIndex}
                  onExportCsv={handleExportCsv}
                />
              )}
            </Suspense>
          )}

          <FilingInspectorDrawer
            dataset={activeDataset}
            sourceIndex={inspectedSourceIndex}
            onSelectSourceIndex={setInspectedSourceIndex}
            onClose={handleCloseInspector}
          />
        </>
      ) : null}

      <Suspense fallback={null}>
        {isUploadOpen ? (
          <LoadCompanyModal
            open={isUploadOpen}
            isCustomDataset={isCustomDataset}
            currentSourceLabel={sourceLabel}
            onClose={handleCloseUpload}
            onSubmitJsonText={handleSubmitJsonText}
            onResetToSample={handleResetToSample}
          />
        ) : null}

        {isReportOpen && activeDataset ? (
          <PrintableCompanyReportModal
            open={isReportOpen}
            dataset={activeDataset}
            sourceLabel={sourceLabel}
            onClose={handleCloseReport}
          />
        ) : null}
      </Suspense>
    </AppShell>
  );
}
