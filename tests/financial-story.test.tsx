import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import filingsJson from '../filings.json';
import { FinancialStoryDashboard } from '../src/components/financial/FinancialStoryDashboard';
import { processCompanyDataset } from '../src/domain/pipeline';

afterEach(() => {
  cleanup();
});

function getDataset() {
  const res = processCompanyDataset(filingsJson);
  if (!res.ok) {
    throw new Error('Expected filings.json to validate');
  }
  return res.dataset;
}

describe('Phase 3: The Company Financial Story', () => {
  it('renders Section 1 Executive Company Story with all derived KPIs and epistemic narrative blocks', () => {
    const dataset = getDataset();
    render(<FinancialStoryDashboard dataset={dataset} />);

    const execSection = screen.getByRole('region', {
      name: 'Executive Company Story',
    });
    expect(within(execSection).getByText('2016')).toBeInTheDocument();
    expect(within(execSection).getByText('FY 2024-25')).toBeInTheDocument();
    expect(within(execSection).getByText('₹11.25 Cr')).toBeInTheDocument();
    expect(within(execSection).getByText('₹1.02 Cr')).toBeInTheDocument();
    expect(within(execSection).getByText('9.1%')).toBeInTheDocument();
    expect(within(execSection).getByText('₹46,00,000')).toBeInTheDocument();

    expect(within(execSection).getByText('Reported Facts')).toBeInTheDocument();
    expect(within(execSection).getByText('Calculated Observations')).toBeInTheDocument();
    expect(within(execSection).getByText('Uncertainties & Anomalies')).toBeInTheDocument();
  });

  it('switches Financial Performance units between Lakhs and Crores without mutating underlying dataset', () => {
    const dataset = getDataset();
    render(<FinancialStoryDashboard dataset={dataset} />);

    expect(
      screen.getByRole('heading', { name: 'Financial Performance (₹ Lakhs)' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Data Table' }));
    const table = screen.getByRole('table', {
      name: /Annual Financial Performance/i,
    });
    expect(within(table).getByText('₹1,124.6 L')).toBeInTheDocument();
    expect(within(table).getByText('₹8.91 L')).toBeInTheDocument();
    expect(within(table).getByText('Missing FY')).toBeInTheDocument();
    expect(within(table).getByText('Revised (Active)')).toBeInTheDocument();

    // Switch to Crores
    fireEvent.click(screen.getByRole('button', { name: 'Crores (₹ Cr)' }));
    expect(
      screen.getByRole('heading', { name: 'Financial Performance (₹ Crores)' })
    ).toBeInTheDocument();
    expect(within(table).getByText('₹11.25 Cr')).toBeInTheDocument();
    expect(within(table).getByText('₹0.09 Cr')).toBeInTheDocument();

    // Underlying dataset remains untouched
    const fy2324 = dataset.financialSeries.find((p) => p.financialYear === '2023-24');
    expect(fy2324?.revenueLakhs).toBe(8.91);
  });

  it('keeps S1239 at 8.91 lakhs by default and enables optional hypothetical crores simulation', () => {
    const dataset = getDataset();
    render(<FinancialStoryDashboard dataset={dataset} />);

    expect(
      screen.getByText(/Off by default \(Reported S1239 = 8\.91 lakhs\)/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Data Table' }));
    const simButton = screen.getByRole('button', {
      name: /Simulate S1239 as crores/i,
    });
    fireEvent.click(simButton);

    expect(
      screen.getByText(/Simulation active on chart \(S1239 as crores\)/i)
    ).toBeInTheDocument();

    const table = screen.getByRole('table', {
      name: /Annual Financial Performance/i,
    });
    expect(within(table).getByText('₹891 L')).toBeInTheDocument();
    expect(within(table).getByText('Simulated (Crores)')).toBeInTheDocument();

    // Reset back to default reported value
    fireEvent.click(
      screen.getByRole('button', { name: /Reset S1239 to Reported/i })
    );
    expect(within(table).getByText('₹8.91 L')).toBeInTheDocument();
  });

  it('renders Profitability Analysis margin table including negative margins and missing FY 2020-21', () => {
    const dataset = getDataset();
    render(<FinancialStoryDashboard dataset={dataset} />);

    fireEvent.click(screen.getByRole('button', { name: 'Show Margin Table' }));
    const marginTable = screen.getByRole('table', {
      name: /Net Profit Margin \(%\) by Financial Year/i,
    });

    expect(within(marginTable).getByText('-16.85%')).toBeInTheDocument();
    expect(within(marginTable).getByText('-11.4%')).toBeInTheDocument();
    expect(within(marginTable).getByText('8.64%')).toBeInTheDocument();
    expect(within(marginTable).getByText('9.1%')).toBeInTheDocument();
    expect(within(marginTable).getByText('Missing FY')).toBeInTheDocument();
  });

  it('renders Key Financial Observations and all four Data Transparency labels', () => {
    const dataset = getDataset();
    render(<FinancialStoryDashboard dataset={dataset} />);

    expect(
      screen.getByRole('heading', { name: 'Key Financial Observations' })
    ).toBeInTheDocument();
    expect(screen.getByText('Early Operating Loss')).toBeInTheDocument();
    expect(screen.getByText('Return to Profitability')).toBeInTheDocument();
    expect(screen.getByText('Missing FY 2020-21 Records')).toBeInTheDocument();
    expect(screen.getByText(/Suspected Unit Mismatch \(S1239\)/)).toBeInTheDocument();

    const transparencySection = screen.getByRole('region', {
      name: 'Data Transparency & Uncertainty Ledger',
    });
    expect(within(transparencySection).getByText('Reported Fact')).toBeInTheDocument();
    expect(within(transparencySection).getByText('Calculated Metric')).toBeInTheDocument();
    expect(within(transparencySection).getByText('Suspected Anomaly')).toBeInTheDocument();
    expect(within(transparencySection).getByText('Hypothetical Correction')).toBeInTheDocument();
  });
});
