import {
  formatCompactIndianCurrency,
  formatInr,
  formatRawFinancialValue,
} from '../../domain/formatters';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { deriveExecutiveStory } from './deriveFinancialStory';
import { EpistemicBadge } from './EpistemicBadge';

export interface ExecutiveCompanyStoryProps {
  dataset: ProcessedCompanyDataset;
}

export function ExecutiveCompanyStory({ dataset }: ExecutiveCompanyStoryProps) {
  const story = deriveExecutiveStory(dataset);
  const latest = story.latestPoint;

  const revenueDisplay =
    latest && latest.revenueInr !== null
      ? formatCompactIndianCurrency(latest.revenueInr)
      : '—';
  const profitDisplay =
    latest && latest.profitInr !== null
      ? formatCompactIndianCurrency(latest.profitInr)
      : '—';
  const marginDisplay =
    latest && latest.profitMarginPct !== null ? `${latest.profitMarginPct}%` : '—';

  const priorPoint =
    dataset.financialSeries.length >= 2
      ? dataset.financialSeries[dataset.financialSeries.length - 2]
      : null;
  const priorHasUnitMismatch =
    priorPoint?.sourceFilingId !== null &&
    priorPoint?.sourceFilingId !== undefined &&
    dataset.issues.some(
      (i) =>
        i.ruleCode === 'SUSPECTED_UNIT_MISMATCH' &&
        i.affectedFilingIds.includes(priorPoint.sourceFilingId!)
    );

  return (
    <section className="story-section" aria-labelledby="executive-story-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Section 1 · Executive Summary</span>
          <h2 id="executive-story-heading" className="section-title">
            Executive Company Story
          </h2>
          <p className="section-lead">
            Key reported corporate and financial metrics for {story.companyName}, separating
            direct filing facts from calculated ratios and unresolved anomalies.
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Company &amp; Incorporation</span>
            <EpistemicBadge kind="reported_fact" />
          </div>
          <div className="kpi-value tabular-nums">
            {story.incorporationYear ?? '—'}
          </div>
          <p className="kpi-subtext">
            {story.companyName} · Incorporated {story.incorporationDateLabel ?? 'N/A'}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Latest Financial Year</span>
            <EpistemicBadge kind="reported_fact" />
          </div>
          <div className="kpi-value tabular-nums">
            {story.latestFinancialYear ? `FY ${story.latestFinancialYear}` : '—'}
          </div>
          <p className="kpi-subtext">
            {latest?.sourceFilingId
              ? `Filing ${latest.sourceFilingId} (${story.reportedPeriodsCount} FYs with Accounts)`
              : 'No Accounts filings'}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Latest Reported Revenue</span>
            <EpistemicBadge kind="reported_fact" />
          </div>
          <div className="kpi-value tabular-nums">{revenueDisplay}</div>
          <p className="kpi-subtext tabular-nums">
            {latest && latest.rawRevenue !== null && latest.rawUnit
              ? `Raw: ${formatRawFinancialValue(latest.rawRevenue, latest.rawUnit)}`
              : 'No revenue reported'}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Latest Reported Profit</span>
            <EpistemicBadge kind="reported_fact" />
          </div>
          <div
            className={`kpi-value tabular-nums ${
              latest && latest.profitInr !== null
                ? latest.profitInr < 0
                  ? 'kpi-value--negative'
                  : 'kpi-value--positive'
                : ''
            }`}
          >
            {profitDisplay}
          </div>
          <p className="kpi-subtext tabular-nums">
            {latest && latest.rawProfit !== null && latest.rawUnit
              ? `Raw: ${formatRawFinancialValue(latest.rawProfit, latest.rawUnit)}`
              : 'No profit reported'}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Latest Profit Margin</span>
            <EpistemicBadge kind="calculated_metric" />
          </div>
          <div className="kpi-value tabular-nums">{marginDisplay}</div>
          <p className="kpi-subtext">
            {priorHasUnitMismatch
              ? `Net profit / reported revenue (prior FY ${priorPoint?.financialYear} flagged for unit mismatch)`
              : latest && latest.revenueYoYChangePct !== null
                ? `YoY revenue change: ${latest.revenueYoYChangePct}%`
                : 'Net profit / reported revenue (latest FY)'}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-label">Equity Capital Raised</span>
            <EpistemicBadge kind="calculated_metric" />
          </div>
          <div className="kpi-value tabular-nums">
            {formatInr(story.totalEquityRaisedInr)}
          </div>
          <p className="kpi-subtext tabular-nums">
            {story.initialCapitalInr !== null
              ? `Initial ${formatInr(story.initialCapitalInr)} + Allotments ${formatInr(story.allotmentRaisedInr)}`
              : 'Sum of Incorporation & Share allotment filings'}
          </p>
        </article>
      </div>

      <div className="narrative-grid" aria-label="Evidence-based financial narrative">
        {story.narrativeBlocks.map((block) => (
          <div
            key={block.id}
            className={`narrative-block narrative-block--${block.epistemicKind}`}
          >
            <div>
              <EpistemicBadge kind={block.epistemicKind} customLabel={block.label} />
            </div>
            <p className="narrative-text">{block.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
