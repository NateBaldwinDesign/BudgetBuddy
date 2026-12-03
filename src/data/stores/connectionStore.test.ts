import { describe, expect, it } from 'vitest';
import { getSpreadsheetId } from '../storage/currentUser';
import { useConnectionStore } from './connectionStore';

describe('useConnectionStore', () => {
  it('remembers the spreadsheet on the device and forgets it on sign-out', () => {
    useConnectionStore.getState().setSpreadsheetId('sheet-1');
    expect(useConnectionStore.getState().spreadsheetId).toBe('sheet-1');
    expect(getSpreadsheetId()).toBe('sheet-1');
    useConnectionStore.getState().setSpreadsheetId(null);
    expect(getSpreadsheetId()).toBe('');
  });
});
