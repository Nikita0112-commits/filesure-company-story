import type { EpistemicKind } from '../../domain/types';

export interface EpistemicBadgeProps {
  kind: EpistemicKind;
  customLabel?: string;
}

const EPISTEMIC_META: Record<EpistemicKind, { label: string; className: string }> = {
  reported_fact: {
    label: 'Reported Fact',
    className: 'badge badge-fact',
  },
  calculated_metric: {
    label: 'Calculated Metric',
    className: 'badge badge-metric',
  },
  suspected_anomaly: {
    label: 'Suspected Anomaly',
    className: 'badge badge-anomaly',
  },
  hypothetical_correction: {
    label: 'Hypothetical Correction',
    className: 'badge badge-simulation',
  },
};

export function EpistemicBadge({ kind, customLabel }: EpistemicBadgeProps) {
  const meta = EPISTEMIC_META[kind];
  return <span className={meta.className}>{customLabel ?? meta.label}</span>;
}
