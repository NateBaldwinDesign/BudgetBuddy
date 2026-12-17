import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { createEntityStore } from './createEntityStore';

let database: BudgetDatabase;
beforeEach(() => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await database.delete();
});

function makeStore() {
  return createEntityStore('categories', {
    getDatabase: () => database,
    getUserEmail: () => 'nate@example.com',
  });
}

describe('createEntityStore', () => {
  it('keeps initialized valid data ready while refreshing', async () => {
    const store = makeStore();
    await store.getState().load();
    await store.getState().save({ id: 'a', name: 'Gas' });
    const statuses: string[] = [];
    const unsubscribe = store.subscribe((state) => statuses.push(state.status));
    const refreshing = store.getState().load();
    expect(store.getState().status).toBe('ready');
    expect(store.getState().byId.a?.name).toBe('Gas');
    await refreshing;
    unsubscribe();
    expect(statuses).not.toContain('loading');
  });
  it('reports invalid ledger rows instead of treating a partial budget as ready', async () => {
    await database.miniBudgetReleases.put({
      id: 'bad',
      amountCents: 100,
      sources: 'not-json',
    } as never);
    const store = createEntityStore('miniBudgetReleases', { getDatabase: () => database });
    await store.getState().load();
    expect(store.getState()).toMatchObject({ status: 'error', byId: {} });
    expect(store.getState().error).toContain('bad');
    expect(await database.miniBudgetReleases.get('bad')).toBeDefined();
  });
  it('loads saved rows from the device, skipping deleted ones in lists', async () => {
    const seed = {
      updatedAt: '2026-12-04T10:00:00.000Z',
      updatedBy: 'x',
      archived: false,
      flexible: false,
    };
    await database.categories.bulkPut([
      { ...seed, id: 'a', name: 'Gas', deleted: false },
      { ...seed, id: 'b', name: 'Old', deleted: true },
    ]);
    const store = makeStore();
    await store.getState().load();
    expect(store.getState().status).toBe('ready');
    expect(store.getState().byId.a?.name).toBe('Gas');
    expect(
      store
        .getState()
        .list()
        .map((row) => row.id),
    ).toEqual(['a']);
  });

  it('fills in fields added since a row was saved, and keeps rows it cannot read', async () => {
    const seed = { updatedAt: '2026-12-04T10:00:00.000Z', updatedBy: 'x', deleted: false };
    await database.categories.bulkPut([
      { ...seed, id: 'old', name: 'Gas' } as never,
      { ...seed, id: 'odd', name: '' } as never,
    ]);
    const store = makeStore();
    await store.getState().load();
    expect(store.getState().byId.old).toMatchObject({ archived: false });
    expect(store.getState().byId.odd?.id).toBe('odd');
  });

  it('updates the screen right away and saves to the device', async () => {
    const store = makeStore();
    await store.getState().load();
    const saving = store.getState().save({ id: 'a', name: 'Gas' });
    expect(store.getState().byId.a?.name).toBe('Gas');
    await saving;
    expect(await database.categories.get('a')).toMatchObject({ name: 'Gas' });
    expect(await database.outbox.count()).toBe(1);
  });

  it('puts the old value back if saving fails', async () => {
    const store = makeStore();
    await store.getState().load();
    await store.getState().save({ id: 'a', name: 'Gas' });
    await expect(store.getState().save({ id: 'a', name: '' })).rejects.toThrow();
    expect(store.getState().byId.a?.name).toBe('Gas');
  });

  it('only re-renders rows whose item changed', async () => {
    const store = makeStore();
    await store.getState().load();
    await store.getState().save({ id: 'a', name: 'Gas' });
    await store.getState().save({ id: 'b', name: 'Groceries' });

    const renders: Record<string, number> = { a: 0, b: 0 };
    function Row({ id }: { id: string }) {
      const name = store((state) => state.byId[id]?.name);
      renders[id] = (renders[id] ?? 0) + 1;
      return <p>{name}</p>;
    }
    render(
      <>
        <Row id="a" />
        <Row id="b" />
      </>,
    );
    const before = { ...renders };
    await act(async () => {
      await store.getState().save({ id: 'a', name: 'Fuel' });
    });
    await waitFor(() => expect(screen.getByText('Fuel')).toBeInTheDocument());
    expect(renders.a).toBeGreaterThan(before.a ?? 0);
    expect(renders.b).toBe(before.b);
  });
});
