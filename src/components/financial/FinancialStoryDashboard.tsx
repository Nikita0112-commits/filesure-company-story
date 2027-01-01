import { useState } from 'react';
import type { ProcessedCompanyDataset } from '../../domain/types';
import { DataTransparencySection } from './DataTransparencySection';
import { ExecutiveCompanyStory } from './ExecutiveCompanyStory';
import {
  FinancialPerformanceChart,
  type ChartDisplayUnit,
} from './FinancialPerformanceChart';
import { KeyObservationsSection } from './KeyObservationsSection';
import { ProfitabilityChart } from './ProfitabilityChart';

export interface FinancialStoryDashboardProps {
  dataset: ProcessedCompanyDataset;
  variant?: 'full' | 'charts-only';
}

export function FinancialStoryDashboard({
  dataset,
  variant = 'full',
}: FinancialStoryDashboardProps) {
  const [displayUnit, setDisplayUnit] = useState<ChartDisplayUnit>('lakhs');
  const [simulateS1239, setSimulateS1239] = useState(false);

  return (
    <div className="story-stack">
      {variant === 'full' ? <ExecutiveCompanyStory dataset={dataset} /> : null}

      <FinancialPerformanceChart
        dataset={dataset}
        displayUnit={displayUnit}
        onChangeDisplayUnit={setDisplayUnit}
        simulateS1239={simulateS1239}
        onToggleSimulateS1239={() => setSimulateS1239((prev) => !prev)}
      />

      <ProfitabilityChart dataset={dataset} />

      {variant === 'full' ? (
        <>
          <KeyObservationsSection dataset={dataset} />
          <DataTransparencySection
            dataset={dataset}
            isS1239Simulated={simulateS1239}
          />
        </>
      ) : null}
    </div>
  );
}
