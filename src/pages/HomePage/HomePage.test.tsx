import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useBillsStore, useDebtsStore } from '../../data/stores/entityStores';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  beforeEach(() => {
    useBillsStore.setState({ byId: {} });
    useDebtsStore.setState({ byId: {} });
  });

  it('shows next steps before any bills are added', () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add your bills and debts/ })).toBeInTheDocument();
  });

  it('hides next steps once a bill exists', () => {
    useBillsStore.setState({ byId: { b1: { deleted: false } as never } });
    render(<HomePage />);
    expect(screen.queryByRole('heading', { name: 'Getting started' })).not.toBeInTheDocument();
  });

  it('offers the floating button to log a purchase', () => {
    render(<HomePage />);
    expect(screen.getByRole('button', { name: 'Purchase' })).toBeInTheDocument();
  });
});
