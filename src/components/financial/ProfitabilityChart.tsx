import { Table2 } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactIndianCurrency } from '../../domain/formatters';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { EpistemicBadge } from './EpistemicBadge';

export interface ProfitabilityChartProps {
  dataset: ProcessedCompanyDataset;
}

interface MarginChartRow {
  financialYear: string;
  status: 'reported' | 'missing';
  profitMarginPct: number | null;
  filingId: string | null;
  revenueInr: number | null;
  profitInr: number | null;
  isSuspectedMismatch: boolean;
  isRevised: boolean;
}

interface MarginTooltipPayloadEntry {
  payload?: MarginChartRow;
}

function MarginTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: MarginTooltipPayloadEntry[];
}) {
  const row = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!row) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-header">
        <span>FY {row.financialYear}</span>
        {row.filingId ? <span className="mono">{row.filingId}</span> : null}
      </div>

      {row.status === 'missing' ? (
        <p style={{ color: 'var(--status-high-fg)' }}>
          Missing FY — margin not calculated.
        </p>
      ) : (
        <>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--text-secondary)' }}>Net Profit Margin:</span>
            <strong
              className="tabular-nums"
              style={{
                color:
                  row.profitMarginPct !== null && row.profitMarginPct < 0
                    ? 'var(--status-high-fg)'
                    : 'var(--epistemic-fact-fg)',
              }}
            >
              {row.profitMarginPct !== null ? `${row.profitMarginPct}%` : 'N/A (zero revenue)'}
            </strong>
          </div>
          {row.revenueInr !== null ? (
            <div className="chart-tooltip-row">
              <span style={{ color: 'var(--text-secondary)' }}>Reported Revenue:</span>
              <span className="tabular-nums">
                {formatCompactIndianCurrency(row.revenueInr)}
              </span>
            </div>
          ) : null}
          {row.profitInr !== null ? (
            <div className="chart-tooltip-row">
              <span style={{ color: 'var(--text-secondary)' }}>Reported Profit / Loss:</span>
              <span className="tabular-nums">
                {formatCompactIndianCurrency(row.profitInr)}
              </span>
            </div>
          ) : null}
          {row.isRevised ? (
            <p style={{ color: 'var(--status-info-fg)', fontWeight: 600 }}>
              Calculated from revised filing {row.filingId}.
            </p>
          ) : null}
          {row.isSuspectedMismatch ? (
            <p style={{ color: 'var(--status-medium-fg)', fontWeight: 600 }}>
              Note: {row.filingId} carries a suspected unit mismatch; margin ratio (
              {row.profitMarginPct !== null ? `${row.profitMarginPct}%` : 'N/A'}) is invariant
              across lakhs/crores because both fields share the same reported unit.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

export function ProfitabilityChart({ dataset }: ProfitabilityChartProps) {
  const [showTable, setShowTable] = useState(false);

  const revisedYears = new Set(dataset.revisions.map((r) => r.financialYear));
  const mismatchIds = new Set(
    dataset.issues
      .filter((i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH')
      .flatMap((i) => i.affectedFilingIds)
  );

  const rows: MarginChartRow[] = dataset.financialSeries.map((point) => ({
    financialYear: point.financialYear,
    status: point.status,
    profitMarginPct: point.profitMarginPct,
    filingId: point.sourceFilingId,
    revenueInr: point.revenueInr,
    profitInr: point.profitInr,
    isSuspectedMismatch:
      point.sourceFilingId !== null && mismatchIds.has(point.sourceFilingId),
    isRevised: revisedYears.has(point.financialYear),
  }));

  const missingYears = rows
    .filter((r) => r.status === 'missing')
    .map((r) => r.financialYear);
  const lossYearLabels = rows
    .filter((r) => r.profitMarginPct !== null && r.profitMarginPct < 0)
    .map((r) => `FY ${r.financialYear} (${r.profitMarginPct}%)`);
  const positiveMargins = rows
    .filter((r) => r.profitMarginPct !== null && r.profitMarginPct >= 0)
    .map((r) => r.profitMarginPct as number);
  const minPositive =
    positiveMargins.length > 0 ? Math.min(...positiveMargins) : null;
  const maxPositive =
    positiveMargins.length > 0 ? Math.max(...positiveMargins) : null;

  return (
    <section className="story-section" aria-labelledby="profitability-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Section 3 · Margin Analysis</span>
          <h2 id="profitability-heading" className="section-title">
            Profitability &amp; Net Margin (%)
          </h2>
          <p className="section-lead">
            Calculated net profit margin (profit divided by reported revenue) across available
            financial years, preserving early and mid-cycle operating losses and missing FY gaps.
          </p>
        </div>

        <div className="chart-toolbar">
          <EpistemicBadge kind="calculated_metric" />
          <button
            type="button"
            className="btn-secondary"
            style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.75rem', fontSize: 'var(--text-xs)' }}
            aria-expanded={showTable}
            onClick={() => setShowTable((prev) => !prev)}
          >
            <Table2 size={14} aria-hidden="true" />
            {showTable ? 'Hide Margin Table' : 'Show Margin Table'}
          </button>
        </div>
      </div>

      <figure className="chart-figure">
        <div
          className="chart-canvas-wrap"
          role="img"
          aria-label="Bar chart of net profit margin percentage from FY 2016-17 to FY 2024-25, showing negative margins in 2016-17 and 2019-20, missing FY 2020-21, and positive margins from 2021-22 through 2024-25."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              margin={{ top: 20, right: 16, left: 8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e0d8" vertical={false} />
              <XAxis
                dataKey="financialYear"
                tick={{ fontSize: 12, fill: '#4b5563' }}
                tickLine={false}
                axisLine={{ stroke: '#ccc6ba' }}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#4b5563' }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(val: number) => `${val}%`}
              />
              <ReferenceLine y={0} stroke="#667085" strokeWidth={1.25} />
              {missingYears.map((fy) => (
                <ReferenceArea
                  key={fy}
                  x1={fy}
                  x2={fy}
                  fill="#fef3f2"
                  fillOpacity={0.85}
                  stroke="#fecdca"
                  strokeDasharray="3 3"
                  label={{
                    value: 'Missing FY',
                    position: 'insideTop',
                    fill: '#b42318',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              ))}
              <Tooltip
                content={<MarginTooltip />}
                cursor={{ fill: 'rgb(24 66 104 / 0.05)' }}
              />
              <Bar
                dataKey="profitMarginPct"
                name="Net Profit Margin (%)"
                radius={[3, 3, 0, 0]}
                maxBarSize={42}
              >
                {rows.map((row) => (
                  <Cell
                    key={`margin-${row.financialYear}`}
                    fill={
                      row.profitMarginPct !== null && row.profitMarginPct < 0
                        ? '#b42318'
                        : row.isSuspectedMismatch
                          ? '#d97706'
                          : '#166534'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <figcaption className="chart-figcaption">
          {lossYearLabels.length > 0
            ? `Negative operating margins occurred in ${lossYearLabels.join(' and ')}. `
            : ''}
          {minPositive !== null && maxPositive !== null
            ? `Profitable periods ranged from ${minPositive}% to ${maxPositive}% net margin`
            : 'No profitable periods recorded'}
          {missingYears.length > 0
            ? `, with FY ${missingYears.join(', ')} left uninterpolated due to missing filings.`
            : '.'}
        </figcaption>
      </figure>

      {showTable ? (
        <div className="table-scroll">
          <table className="data-table">
            <caption>Net Profit Margin (%) by Financial Year</caption>
            <thead>
              <tr>
                <th scope="col">Financial Year</th>
                <th scope="col">Filing ID</th>
                <th scope="col">Net Profit Margin</th>
                <th scope="col">Profitability Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.financialYear}
                  className={row.status === 'missing' ? 'row-missing' : undefined}
                >
                  <th scope="row" className="mono">
                    {row.financialYear}
                  </th>
                  <td className="mono">{row.filingId ?? '—'}</td>
                  <td className="tabular-nums">
                    {row.profitMarginPct !== null ? `${row.profitMarginPct}%` : '—'}
                  </td>
                  <td>
                    {row.status === 'missing'
                      ? 'Missing FY'
                      : row.profitMarginPct === null
                        ? 'Undefined (Zero Revenue)'
                        : row.profitMarginPct < 0
                          ? 'Operating Loss'
                          : row.isSuspectedMismatch
                            ? 'Profitable (Unit Mismatch Flagged)'
                            : 'Profitable'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
