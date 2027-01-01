import {
  Activity,
  Clock,
  FileSearch,
  LayoutDashboard,
  ShieldAlert,
} from 'lucide-react';
import type { ReactNode } from 'react';

export type ShellSectionId =
  | 'overview'
  | 'timeline'
  | 'financials'
  | 'quality'
  | 'inspector';

export interface NavItemConfig {
  id: ShellSectionId;
  label: string;
  badgeCount?: number;
  icon: ReactNode;
}

export interface SectionNavProps {
  activeSection: ShellSectionId;
  onSelectSection: (section: ShellSectionId) => void;
  counts?: {
    filings: number;
    financialYears: number;
    issues: number;
  };
}

export function SectionNav({ activeSection, onSelectSection, counts }: SectionNavProps) {
  const items: NavItemConfig[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard size={16} aria-hidden="true" />,
    },
    {
      id: 'timeline',
      label: 'Company Story',
      badgeCount: counts?.filings,
      icon: <Clock size={16} aria-hidden="true" />,
    },
    {
      id: 'financials',
      label: 'Financials',
      badgeCount: counts?.financialYears,
      icon: <Activity size={16} aria-hidden="true" />,
    },
    {
      id: 'quality',
      label: 'Data Quality',
      badgeCount: counts?.issues,
      icon: <ShieldAlert size={16} aria-hidden="true" />,
    },
    {
      id: 'inspector',
      label: 'Filing Inspector',
      badgeCount: counts?.filings,
      icon: <FileSearch size={16} aria-hidden="true" />,
    },
  ];

  return (
    <div className="primary-nav-bar">
      <div className="shell-container">
        <nav aria-label="Primary">
          <ul className="primary-nav-list">
            {items.map((item) => {
              const isCurrent = item.id === activeSection;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="nav-item-btn"
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => onSelectSection(item.id)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badgeCount !== undefined ? (
                      <span className="nav-count-chip tabular-nums">{item.badgeCount}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
