import { AlertTriangle, FileUp, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { validateCompanyDataset } from '../../domain/schema';
import type { SchemaValidationIssue } from '../../domain/types';

export interface LoadCompanyModalProps {
  open: boolean;
  isCustomDataset: boolean;
  currentSourceLabel: string;
  onClose: () => void;
  onSubmitJsonText: (jsonText: string, sourceLabel: string) => void;
  onResetToSample: () => void;
}

export function LoadCompanyModal({
  open,
  isCustomDataset,
  currentSourceLabel,
  onClose,
  onSubmitJsonText,
  onResetToSample,
}: LoadCompanyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pastedJson, setPastedJson] = useState('');
  const [inlineIssues, setInlineIssues] = useState<SchemaValidationIssue[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setInlineIssues([]);
      setReadError(null);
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

  const processFile = async (file: File) => {
    setReadError(null);
    setInlineIssues([]);
    try {
      const text = await file.text();
      onSubmitJsonText(text, file.name);
      onClose();
    } catch {
      setReadError(`Unable to read file "${file.name}". Please ensure it is a valid UTF-8 JSON file.`);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleLoadPasted = () => {
    setReadError(null);
    const validation = validateCompanyDataset(pastedJson);
    if (!validation.valid) {
      setInlineIssues(validation.issues);
      return;
    }
    setInlineIssues([]);
    onSubmitJsonText(pastedJson, 'Pasted JSON');
    setPastedJson('');
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="upload-modal"
      aria-labelledby="load-company-title"
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="drawer-header">
        <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
          <span className="section-kicker">JSON Ingestion</span>
          <h1 id="load-company-title" className="drawer-title">
            Load Company Data
          </h1>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            Active source: <span className="mono">{currentSourceLabel}</span>
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          autoFocus
          style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.65rem' }}
          aria-label="Close load company data dialog"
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

      <div className="upload-modal-body">
        <div
          className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <FileUp size={24} aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
          <div style={{ display: 'grid', gap: '0.25rem', textAlign: 'center' }}>
            <strong>Drop a company filings `.json` file here</strong>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
              Expected schema: <code>{'{ "company": string, "filings": [...] }'}</code>. Invalid or
              empty payloads are caught safely without altering the bundled sample.
            </span>
          </div>

          <label htmlFor="company-json-file-input" className="btn-primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} aria-hidden="true" />
            Choose JSON File
          </label>
          <input
            ref={fileInputRef}
            id="company-json-file-input"
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={handleFileChange}
          />
        </div>

        <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
          <label htmlFor="paste-company-json" className="filter-label">
            Or paste raw company JSON
          </label>
          <textarea
            id="paste-company-json"
            className="json-textarea"
            rows={6}
            placeholder={'{\n  "company": "Example Industries Pvt Ltd",\n  "filings": [...]\n}'}
            value={pastedJson}
            onChange={(e) => {
              setPastedJson(e.target.value);
              if (inlineIssues.length > 0) setInlineIssues([]);
            }}
          />
        </div>

        {readError ? (
          <div role="alert" className="validation-issue-item">
            <strong>File Read Error</strong>
            <p>{readError}</p>
          </div>
        ) : null}

        {inlineIssues.length > 0 ? (
          <div role="alert" style={{ display: 'grid', gap: 'var(--space-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--status-high-fg)', fontWeight: 700, fontSize: 'var(--text-xs)' }}>
              <AlertTriangle size={14} aria-hidden="true" />
              Validation failed ({inlineIssues.length} issue{inlineIssues.length === 1 ? '' : 's'})
            </div>
            <ul className="validation-issue-list">
              {inlineIssues.slice(0, 5).map((issue, idx) => (
                <li key={`${issue.code}-${idx}`} className="validation-issue-item">
                  <span className="mono" style={{ fontWeight: 700 }}>{issue.code}</span>{' '}
                  <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>{issue.path}</span>
                  <p>{issue.message}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
          {isCustomDataset ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onResetToSample();
                onClose();
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset to Sample Dataset
            </button>
          ) : (
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', alignSelf: 'center' }}>
              Bundled sample: Tarangini Packaging Private Limited
            </span>
          )}

          <button
            type="button"
            className="btn-primary"
            disabled={pastedJson.trim().length === 0}
            onClick={handleLoadPasted}
          >
            Validate &amp; Load Pasted JSON
          </button>
        </div>
      </div>
    </dialog>
  );
}
