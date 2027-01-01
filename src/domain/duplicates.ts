import type { DuplicateGroup, ProcessedFilingRecord, RawFiling } from './types';

function canonicalPayloadSignature(record: ProcessedFilingRecord): string {
  const raw: RawFiling = record.raw;
  const base = {
    id: record.id,
    form: record.form,
    filedIso: record.filedDate.iso,
    financialYear: record.financialYear,
    note: raw.note ?? null,
  };

  switch (raw.form) {
    case 'Incorporation':
      return JSON.stringify({ ...base, directors: raw.directors, capital_inr: raw.capital_inr });
    case 'Accounts':
      return JSON.stringify({
        ...base,
        unit: raw.unit,
        revenue: raw.revenue,
        profit: raw.profit,
      });
    case 'Annual return':
      return JSON.stringify({ ...base, shareholders: raw.shareholders });
    case 'Share allotment':
      return JSON.stringify({ ...base, shares: raw.shares, raised_inr: raw.raised_inr });
    case 'Loan registered':
    case 'Loan repaid':
      return JSON.stringify({ ...base, lender: raw.lender, amount_inr: raw.amount_inr });
    case 'Director left':
    case 'Director joined':
      return JSON.stringify({ ...base, name: raw.name });
  }
}

export interface DuplicateDetectionResult {
  records: ProcessedFilingRecord[];
  duplicates: DuplicateGroup[];
}

/**
 * Detects duplicate filings sharing an `id` without discarding any raw record.
 * Marks one canonical record as `active` and duplicate copies as `duplicate`
 * with full traceability back to the canonical `sourceIndex`.
 */
export function detectDuplicateFilings(
  records: ProcessedFilingRecord[]
): DuplicateDetectionResult {
  const byId = new Map<string, ProcessedFilingRecord[]>();
  for (const record of records) {
    const group = byId.get(record.id);
    if (group) {
      group.push(record);
    } else {
      byId.set(record.id, [record]);
    }
  }

  const updated: ProcessedFilingRecord[] = records.map((r) => ({ ...r }));
  const duplicates: DuplicateGroup[] = [];

  for (const [filingId, groupRecords] of byId.entries()) {
    if (groupRecords.length <= 1) {
      continue;
    }

    const signatures = new Set(groupRecords.map(canonicalPayloadSignature));
    const matchBasis =
      signatures.size === 1 ? 'exact_normalized_content' : 'same_id_different_content';

    const dateFormats = new Set(groupRecords.map((r) => r.filedDate.format));
    const rawDateFormatsDiffer = dateFormats.size > 1;

    // Prefer ISO YYYY-MM-DD format as canonical when normalized payloads match;
    // otherwise keep the earliest sourceIndex.
    const sorted = [...groupRecords].sort((a, b) => {
      if (matchBasis === 'exact_normalized_content') {
        const aIsoScore = a.filedDate.format === 'YYYY-MM-DD' ? 0 : 1;
        const bIsoScore = b.filedDate.format === 'YYYY-MM-DD' ? 0 : 1;
        if (aIsoScore !== bIsoScore) {
          return aIsoScore - bIsoScore;
        }
      }
      return a.sourceIndex - b.sourceIndex;
    });

    const canonical = sorted[0]!;
    const duplicateMembers = sorted.slice(1);
    const groupId = `dup:${filingId}`;

    const canonicalTarget = updated[canonical.sourceIndex]!;
    canonicalTarget.duplicateGroupId = groupId;

    for (const dup of duplicateMembers) {
      const dupTarget = updated[dup.sourceIndex]!;
      dupTarget.disposition = 'duplicate';
      dupTarget.duplicateGroupId = groupId;
      dupTarget.duplicateOfSourceIndex = canonical.sourceIndex;
    }

    const rawDatesList = groupRecords
      .map((r) => `#${r.sourceIndex} (${r.raw.filed})`)
      .join(', ');

    duplicates.push({
      groupId,
      filingId,
      canonicalSourceIndex: canonical.sourceIndex,
      duplicateSourceIndices: duplicateMembers.map((d) => d.sourceIndex),
      allSourceIndices: groupRecords.map((r) => r.sourceIndex),
      matchBasis,
      rawDateFormatsDiffer,
      description:
        matchBasis === 'exact_normalized_content'
          ? `Filing ${filingId} appears ${groupRecords.length} times with identical normalized data (${rawDatesList}). Retained #${canonical.sourceIndex} as canonical and preserved duplicates with disposition "duplicate".`
          : `Filing ${filingId} appears ${groupRecords.length} times with differing content (${rawDatesList}). Retained #${canonical.sourceIndex} as primary and flagged conflicting copies.`,
    });
  }

  return {
    records: updated,
    duplicates,
  };
}
