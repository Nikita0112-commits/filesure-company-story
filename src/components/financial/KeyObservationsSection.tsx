import type { ProcessedCompanyDataset } from '../../domain/types';
import { deriveKeyFinancialObservations } from './deriveFinancialStory';
import { EpistemicBadge } from './EpistemicBadge';

export interface KeyObservationsSectionProps {
  dataset: ProcessedCompanyDataset;
}

export function KeyObservationsSection({ dataset }: KeyObservationsSectionProps) {
  const observations = deriveKeyFinancialObservations(dataset);

  return (
    <section className="story-section" aria-labelledby="key-observations-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Section 4 · Analytical Insights</span>
          <h2 id="key-observations-heading" className="section-title">
            Key Financial Observations
          </h2>
          <p className="section-lead">
            Observations derived directly from reported filings and normalized series without
            claiming unverified external causes.
          </p>
        </div>
      </div>

      <div className="observations-grid">
        {observations.map((obs) => (
          <article key={obs.id} className="observation-card">
            <div style={{ justifySelf: 'start' }}>
              <EpistemicBadge kind={obs.epistemicKind} />
            </div>
            <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 700, color: 'var(--text-primary)' }}>
              {obs.title}
            </h3>
            <div className="observation-metric tabular-nums">{obs.metricValue}</div>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {obs.detail}
            </p>
            <div className="provenance-row">
              {obs.financialYears.map((fy) => (
                <span key={fy} className="provenance-chip">
                  FY {fy}
                </span>
              ))}
              {obs.provenanceIds.map((id) => (
                <span key={id} className="provenance-chip">
                  {id}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
