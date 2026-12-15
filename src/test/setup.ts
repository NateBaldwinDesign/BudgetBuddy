import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { getDatabase } from '../data/storage/database';
import { useSavingsPlansStore } from '../data/stores/entityStores';

afterEach(async () => {
  cleanup();
  useSavingsPlansStore.setState({ byId: {}, status: 'idle', error: null });
  await getDatabase().savingsPlans.clear();
});
