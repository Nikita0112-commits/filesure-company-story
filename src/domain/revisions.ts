import type { ProcessedFilingRecord, RevisionChain } from './types';
import { scaleDecimalByPowerOfTen } from './units';

export interface RevisionResolutionResult {
  records: ProcessedFilingRecord[];
  revisions: RevisionChain[];
}

function hasRevisionNote(record: ProcessedFilingRecord): boolean {
  return typeof record.raw.note === 'string' && /\brevised\b/i.test(record.raw.note);
}

/**
 * Resolves multiple non-duplicate Accounts filings for the same financial year.
 * Earlier filings are marked `superseded` (never deleted) and linked to the
 * active filing with full forward/backward traceability.
 */
export function resolveRevisedFilings(
  records: ProcessedFilingRecord[]
): RevisionResolutionResult {
  const updated: ProcessedFilingRecord[] = records.map((r) => ({ ...r }));
  const byFy = new Map<string, ProcessedFilingRecord[]>();

  for (const record of updated) {
    if (record.form !== 'Accounts' || record.disposition === 'duplicate') {
      continue;
    }
    if (!record.financialYear) {
      continue;
    }
    const existing = byFy.get(record.financialYear);
    if (existing) {
      existing.push(record);
    } else {
      byFy.set(record.financialYear, [record]);
    }
  }

  const revisions: RevisionChain[] = [];

  for (const [financialYear, fyAccounts] of byFy.entries()) {
    if (fyAccounts.length <= 1) {
      continue;
    }

    const ordered = [...fyAccounts].sort((a, b) => {
      if (a.filedDate.timestampUtc !== b.filedDate.timestampUtc) {
        return a.filedDate.timestampUtc - b.filedDate.timestampUtc;
      }
      const aRev = hasRevisionNote(a) ? 1 : 0;
      const bRev = hasRevisionNote(b) ? 1 : 0;
      if (aRev !== bRev) {
        return aRev - bRev;
      }
      return a.sourceIndex - b.sourceIndex;
    });

    const active = ordered[ordered.length - 1]!;
    const superseded = ordered.slice(0, -1);

    active.supersedesSourceIndices = superseded.map((s) => s.sourceIndex);
    active.supersedesIds = superseded.map((s) => s.id);

    for (const oldRecord of superseded) {
      oldRecord.disposition = 'superseded';
      oldRecord.supersededBySourceIndex = active.sourceIndex;
      oldRecord.supersededById = active.id;
    }

    const previous = superseded[superseded.length - 1]!;
    const activeAcc = active.normalizedAccounts;
    const prevAcc = previous.normalizedAccounts;

    const revenueDeltaInr = activeAcc && prevAcc ? activeAcc.revenue.inr - prevAcc.revenue.inr : 0;
    const profitDeltaInr = activeAcc && prevAcc ? activeAcc.profit.inr - prevAcc.profit.inr : 0;
    const deltaSummary =
      activeAcc && prevAcc
        ? {
            revenueDeltaInr,
            profitDeltaInr,
            revenueDeltaLakhs: scaleDecimalByPowerOfTen(revenueDeltaInr, -5),
            profitDeltaLakhs: scaleDecimalByPowerOfTen(profitDeltaInr, -5),
          }
        : null;

    const reasonParts: string[] = [
      `${active.id} filed on ${active.filedDate.iso} supersedes ${superseded.map((s) => `${s.id} (${s.filedDate.iso})`).join(', ')} for FY ${financialYear}`,
    ];
    if (hasRevisionNote(active)) {
      reasonParts.push(`with explicit note "${active.raw.note}"`);
    }

    revisions.push({
      financialYear,
      form: 'Accounts',
      activeSourceIndex: active.sourceIndex,
      activeId: active.id,
      supersededSourceIndices: superseded.map((s) => s.sourceIndex),
      supersededIds: superseded.map((s) => s.id),
      resolutionReason: reasonParts.join(' '),
      deltaSummary,
    });
  }

  return {
    records: updated,
    revisions,
  };
}
