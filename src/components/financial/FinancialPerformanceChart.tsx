import { AlertTriangle, FlaskConical, Table2 } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCrores,
  formatIndianDate,
  formatLakhs,
  formatRawFinancialValue,
} from '../../domain/formatters';
import type { ProcessedCompanyDataset, RawAccountsFiling } from '../../domain/types';
import { EpistemicBadge } from './EpistemicBadge';

export type ChartDisplayUnit = 'lakhs' | 'crores';

export interface FinancialPerformanceChartProps {
  dataset: ProcessedCompanyDataset;
  displayUnit: ChartDisplayUnit;
  onChangeDisplayUnit: (unit: ChartDisplayUnit) => void;
  simulateS1239: boolean;
  onToggleSimulateS1239: () => void;
}

interface PerformanceChartRow {
  financialYear: string;
  status: 'reported' | 'missing';
  revenue: number | null;
  profit: number | null;
  filingId: string | null;
  rawDisplay: string | null;
  yoyRevenuePct: number | null;
  isRevised: boolean;
  revisionNote: string | null;
  isSuspectedMismatch: boolean;
  isSimulated: boolean;
}

interface TooltipPayloadEntry {
  payload?: PerformanceChartRow;
}

function PerformanceTooltip({
  active,
  payload,
  displayUnit,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  displayUnit: ChartDisplayUnit;
}) {
  const row = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!row) return null;

  const fmt = (val: number | null) =>
    val === null
      ? '—'
      : displayUnit === 'lakhs'
        ? formatLakhs(val)
        : formatCrores(val);

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-header">
        <span>FY {row.financialYear}</span>
        {row.filingId ? <span className="mono">{row.filingId}</span> : null}
      </div>

      {row.status === 'missing' ? (
        <p style={{ color: 'var(--status-high-fg)' }}>
          Missing financial year — no Accounts or Annual return records in dataset.
        </p>
      ) : (
        <>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--text-secondary)' }}>Revenue:</span>
            <strong className="tabular-nums">{fmt(row.revenue)}</strong>
          </div>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--text-secondary)' }}>Profit / Loss:</span>
            <strong
              className="tabular-nums"
              style={{
                color:
                  row.profit !== null && row.profit < 0
                    ? 'var(--status-high-fg)'
                    : 'var(--epistemic-fact-fg)',
              }}
            >
              {fmt(row.profit)}
            </strong>
          </div>
          {row.rawDisplay ? (
            <div className="chart-tooltip-row">
              <span style={{ color: 'var(--text-secondary)' }}>Reported raw:</span>
              <span className="mono">{row.rawDisplay}</span>
            </div>
          ) : null}
          {row.yoyRevenuePct !== null ? (
            <div className="chart-tooltip-row">
              <span style={{ color: 'var(--text-secondary)' }}>YoY Revenue:</span>
              <span className="tabular-nums">
                {row.yoyRevenuePct >= 0 ? '+' : ''}
                {row.yoyRevenuePct}%
              </span>
            </div>
          ) : null}
          {row.isRevised && row.revisionNote ? (
            <p style={{ color: 'var(--status-info-fg)', fontWeight: 600 }}>
              {row.revisionNote}
            </p>
          ) : null}
          {row.isSuspectedMismatch ? (
            <p
              style={{
                color: row.isSimulated
                  ? 'var(--epistemic-simulation-fg)'
                  : 'var(--status-high-fg)',
                fontWeight: 600,
              }}
            >
              {row.isSimulated
                ? 'Hypothetical simulation active: S1239 interpreted in crores.'
                : 'Suspected unit mismatch: reported as 8.91 lakhs (flagged for review).'}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

export function FinancialPerformanceChart({
  dataset,
  displayUnit,
  onChangeDisplayUnit,
  simulateS1239,
  onToggleSimulateS1239,
}: FinancialPerformanceChartProps) {
  const [showTable, setShowTable] = useState(false);

  const activeSeries = simulateS1239
    ? dataset.simulatedS1239Series
    : dataset.financialSeries;

  const revisionByFy = new Map(
    dataset.revisions.map((rev) => [rev.financialYear, rev])
  );
  const mismatchIssue = dataset.issues.find(
    (i) => i.ruleCode === 'SUSPECTED_UNIT_MISMATCH'
  );
  const mismatchRawRevenue = mismatchIssue?.evidence.reportedRevenueRaw;
  const mismatchRawUnit = mismatchIssue?.evidence.reportedUnit;
  const mismatchCandidateUnit = mismatchIssue?.evidence.candidateUnit;

  const mismatchIds = new Set(
    mismatchIssue ? mismatchIssue.affectedFilingIds : []
  );

  const rows: PerformanceChartRow[] = activeSeries.map((point) => {
    const rev = revisionByFy.get(point.financialYear);
    const isSuspectedMismatch =
      point.sourceFilingId !== null && mismatchIds.has(point.sourceFilingId);
    const rawDisplay =
      point.rawRevenue !== null && point.rawProfit !== null && point.rawUnit
        ? `${formatRawFinancialValue(point.rawRevenue, point.rawUnit)} rev / ${formatRawFinancialValue(point.rawProfit, point.rawUnit)} profit`
        : null;

    let revisionNote: string | null = null;
    if (rev) {
      const supRecord = dataset.processedFilings[rev.supersededSourceIndices[0] ?? -1];
      const supRaw = supRecord?.raw as RawAccountsFiling | undefined;
      revisionNote = supRaw
        ? `Revised (${rev.activeId} superseded ${rev.supersededIds.join(', ')} from ${formatIndianDate(supRecord!.filedDate.iso)}: ${supRaw.revenue}L → ${point.rawRevenue}L rev)`
        : `Revised by ${rev.activeId}`;
    }

    return {
      financialYear: point.financialYear,
      status: point.status,
      revenue:
        point.status === 'reported'
          ? displayUnit === 'lakhs'
            ? point.revenueLakhs
            : point.revenueCrores
          : null,
      profit:
        point.status === 'reported'
          ? displayUnit === 'lakhs'
            ? point.profitLakhs
            : point.profitCrores
          : null,
      filingId: point.sourceFilingId,
      rawDisplay,
      yoyRevenuePct: point.revenueYoYChangePct,
      isRevised: Boolean(rev),
      revisionNote,
      isSuspectedMismatch,
      isSimulated: point.isSimulated,
    };
  });

  const missingYears = rows
    .filter((r) => r.status === 'missing')
    .map((r) => r.financialYear);
  const revisedRows = rows.filter((r) => r.isRevised);
  const mismatchRow = rows.find((r) => r.isSuspectedMismatch);

  const unitLabel = displayUnit === 'lakhs' ? '₹ Lakhs' : '₹ Crores';
  const formatDisplayValue = (val: number | null) =>
    val === null
      ? 'Missing'
      : displayUnit === 'lakhs'
        ? formatLakhs(val)
        : formatCrores(val);

  return (
    <section className="story-section" aria-labelledby="financial-performance-heading">
      <div className="section-header-row">
        <div className="section-heading-group">
          <span className="section-kicker">Section 2 · Revenue &amp; Profit Trajectory</span>
          <h2 id="financial-performance-heading" className="section-title">
            Financial Performance ({unitLabel})
          </h2>
          <p className="section-lead">
            Active annual Accounts normalized across rupees, lakhs, and crores without altering
            underlying records. Missing FY 2020-21 appears as a genuine gap.
          </p>
        </div>

        <div className="chart-toolbar">
          <EpistemicBadge
            kind={simulateS1239 ? 'hypothetical_correction' : 'calculated_metric'}
            customLabel={simulateS1239 ? 'Hypothetical Simulation Active' : 'Reported Scale View'}
          />

          <div className="segmented-group" role="group" aria-label="Display currency unit">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={displayUnit === 'lakhs'}
              onClick={() => onChangeDisplayUnit('lakhs')}
            >
              Lakhs (₹ L)
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={displayUnit === 'crores'}
              onClick={() => onChangeDisplayUnit('crores')}
            >
              Crores (₹ Cr)
            </button>
          </div>

          {mismatchRow ? (
            <button
              type="button"
              className="simulation-toggle-btn"
              aria-pressed={simulateS1239}
              onClick={onToggleSimulateS1239}
            >
              <FlaskConical size={14} aria-hidden="true" />
              {simulateS1239
                ? `Reset ${mismatchRow.filingId} to Reported (${String(mismatchRawRevenue)} ${String(mismatchRawUnit)})`
                : `Simulate ${mismatchRow.filingId} as ${String(mismatchCandidateUnit)} (${String(mismatchRawRevenue)} Cr)`}
            </button>
          ) : null}

          <button
            type="button"
            className="btn-secondary"
            style={{ minBlockSize: '2.25rem', padding: '0.35rem 0.75rem', fontSize: 'var(--text-xs)' }}
            aria-expanded={showTable}
            onClick={() => setShowTable((prev) => !prev)}
          >
            <Table2 size={14} aria-hidden="true" />
            {showTable ? 'Hide Data Table' : 'Show Data Table'}
          </button>
        </div>
      </div>

      <figure className="chart-figure">
        <div
          className="chart-canvas-wrap"
          role="img"
          aria-label={`Bar chart of revenue and profit or loss in ${unitLabel} from FY ${rows[0]?.financialYear} to FY ${rows[rows.length - 1]?.financialYear}, showing losses in 2016-17 and 2019-20, missing data for 2020-21, revised figures for 2021-22, and a suspected unit mismatch on S1239 in 2023-24.`}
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
                width={72}
                tickFormatter={(val: number) =>
                  displayUnit === 'lakhs' ? `₹${val}L` : `₹${val}Cr`
                }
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
                content={<PerformanceTooltip displayUnit={displayUnit} />}
                cursor={{ fill: 'rgb(24 66 104 / 0.05)' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar
                dataKey="revenue"
                name={`Revenue (${unitLabel})`}
                fill="#184268"
                radius={[3, 3, 0, 0]}
                maxBarSize={34}
              >
                {rows.map((row) => (
                  <Cell
                    key={`rev-${row.financialYear}`}
                    fill={
                      row.isSimulated
                        ? '#6d28d9'
                        : row.isSuspectedMismatch
                          ? '#d97706'
                          : '#184268'
                    }
                  />
                ))}
              </Bar>
              <Bar
                dataKey="profit"
                name={`Profit / Loss (${unitLabel})`}
                fill="#166534"
                radius={[3, 3, 0, 0]}
                maxBarSize={34}
              >
                {rows.map((row) => (
                  <Cell
                    key={`prof-${row.financialYear}`}
                    fill={
                      row.profit !== null && row.profit < 0
                        ? '#b42318'
                        : row.isSimulated
                          ? '#8b5cf6'
                          : '#166534'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <figcaption className="chart-figcaption">
          Navy bars denote reported revenue; green bars denote net profit; crimson bars below zero
          denote operating losses
          {rows.some((r) => r.profit !== null && r.profit < 0)
            ? ` (${rows
                .filter((r) => r.profit !== null && r.profit < 0)
                .map((r) => `FY ${r.financialYear}`)
                .join(', ')})`
            : ''}
          ; amber marks suspected unit-mismatch filings; violet indicates the optional crores
          simulation when enabled.
        </figcaption>
      </figure>

      <div className="chart-callout-grid">
        {missingYears.length > 0 ? (
          <div className="chart-callout chart-callout--warning">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <AlertTriangle size={14} aria-hidden="true" />
              Missing FY {missingYears.join(', ')} Gap
            </strong>
            <span>
              No Accounts or Annual return filings exist for FY {missingYears.join(', ')}. Rendered
              as a blank period rather than interpolated.
            </span>
          </div>
        ) : null}

        {revisedRows.map((revRow) => (
          <div key={revRow.financialYear} className="chart-callout">
            <strong style={{ color: 'var(--status-info-fg)' }}>
              Revised Filing: FY {revRow.financialYear} ({revRow.filingId})
            </strong>
            <span>{revRow.revisionNote}</span>
          </div>
        ))}

        {mismatchRow ? (
          <div
            className={`chart-callout ${
              simulateS1239 ? 'chart-callout--simulation' : 'chart-callout--warning'
            }`}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <AlertTriangle size={14} aria-hidden="true" />
              {simulateS1239
                ? `Hypothetical Simulation Active (${mismatchRow.filingId})`
                : `Suspected Unit Mismatch Warning (${mismatchRow.filingId})`}
            </strong>
            <span>
              {simulateS1239
                ? `Displaying ${mismatchRow.filingId} (FY ${mismatchRow.financialYear}) as ${String(mismatchRawRevenue)} ${String(mismatchCandidateUnit)} (${formatDisplayValue(mismatchRow.revenue)} revenue, ${formatDisplayValue(mismatchRow.profit)} profit). Reported value remains ${String(mismatchRawRevenue)} ${String(mismatchRawUnit)}.`
                : `${mismatchRow.filingId} (FY ${mismatchRow.financialYear}) is reported as ${String(mismatchRawRevenue)} ${String(mismatchRawUnit)} (${formatDisplayValue(mismatchRow.revenue)} revenue, ${formatDisplayValue(mismatchRow.profit)} profit). Kept as reported by default; use the simulation toggle to inspect crores scaling.`}
            </span>
          </div>
        ) : null}
      </div>

      {showTable ? (
        <div className="table-scroll">
          <table className="data-table">
            <caption>
              Annual Financial Performance ({unitLabel}) —{' '}
              {simulateS1239 ? 'Hypothetical S1239 Crores Simulation' : 'Reported Default Values'}
            </caption>
            <thead>
              <tr>
                <th scope="col">Financial Year</th>
                <th scope="col">Filing ID</th>
                <th scope="col">Status</th>
                <th scope="col">Revenue ({unitLabel})</th>
                <th scope="col">Profit / Loss ({unitLabel})</th>
                <th scope="col">Raw Reported</th>
                <th scope="col">YoY Revenue</th>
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
                  <td>
                    {row.status === 'missing'
                      ? 'Missing FY'
                      : row.isSimulated
                        ? 'Simulated (Crores)'
                        : row.isSuspectedMismatch
                          ? 'Suspected Unit Mismatch'
                          : row.isRevised
                            ? 'Revised (Active)'
                            : 'Reported'}
                  </td>
                  <td className="tabular-nums">{formatDisplayValue(row.revenue)}</td>
                  <td className="tabular-nums">{formatDisplayValue(row.profit)}</td>
                  <td className="mono">{row.rawDisplay ?? '—'}</td>
                  <td className="tabular-nums">
                    {row.yoyRevenuePct !== null
                      ? `${row.yoyRevenuePct >= 0 ? '+' : ''}${row.yoyRevenuePct}%`
                      : '—'}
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
