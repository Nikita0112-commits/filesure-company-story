import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';

afterEach(() => {
  cleanup();
});

describe('Phase 2 Application Shell & Design System', () => {
  it('renders company identity header with transparent issue counts and no health score', () => {
    render(<App />);

    const header = screen.getByRole('banner');
    expect(
      within(header).getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
    ).toBeInTheDocument();
    expect(within(header).getByText(/11 Jul 2016/)).toBeInTheDocument();
    expect(within(header).getByText('₹1,00,000')).toBeInTheDocument();
    expect(within(header).getByText('₹46,00,000')).toBeInTheDocument();
    expect(within(header).getByText('3 High')).toBeInTheDocument();
    expect(within(header).getByText('1 Medium')).toBeInTheDocument();
    expect(within(header).getByText('2 Low')).toBeInTheDocument();
    expect(within(header).getByText('1 Info')).toBeInTheDocument();
    expect(within(header).queryByText(/health score/i)).not.toBeInTheDocument();
  });

  it('distinguishes primary missing FY 2020-21 from dataset-missing Annual return years', () => {
    render(<App />);

    expect(screen.getByText(/Missing Financial Year \(2020-21\)/)).toBeInTheDocument();
    expect(
      screen.getByText(/2018-19, 2019-20, 2021-22, 2023-24, 2024-25/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/dataset gaps rather than regulatory non-compliance/i)
    ).toBeInTheDocument();
  });

  it('updates active navigation state across sections', async () => {
    render(<App />);

    const overviewBtn = screen.getByRole('button', { name: /Overview/i });
    const timelineBtn = screen.getByRole('button', { name: /Company Story/i });

    expect(overviewBtn).toHaveAttribute('aria-current', 'page');
    fireEvent.click(timelineBtn);

    expect(timelineBtn).toHaveAttribute('aria-current', 'page');
    expect(overviewBtn).not.toHaveAttribute('aria-current');
    expect(
      await screen.findByRole('heading', { name: 'Company Story Timeline' })
    ).toBeInTheDocument();
  });

  it('supports loading, empty, and invalid JSON states with recovery', () => {
    render(<App showStateSwitcher />);

    fireEvent.click(screen.getByRole('button', { name: 'Loading' }));
    expect(
      screen.getByRole('status', { name: 'Loading corporate filing dataset' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Empty' }));
    expect(
      screen.getByRole('heading', { name: 'No company filings loaded' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Invalid JSON' }));
    expect(
      screen.getByRole('heading', { name: 'Invalid filing dataset' })
    ).toBeInTheDocument();
    expect(screen.getByText('INVALID_FILED_DATE')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Restore default dataset/i })
    );
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
    ).toBeInTheDocument();
  });

  it('automatically enters empty or invalid state when rawInput is invalid', () => {
    const { rerender } = render(<App rawInput={{ company: 'Empty Co', filings: [] }} />);
    expect(
      screen.getByRole('heading', { name: 'No company filings loaded' })
    ).toBeInTheDocument();

    rerender(<App rawInput="{ bad json" />);
    expect(
      screen.getByRole('heading', { name: 'Invalid filing dataset' })
    ).toBeInTheDocument();
    expect(screen.getByText('INVALID_JSON')).toBeInTheDocument();
  });
});
