import { create } from 'zustand';
import { getSpreadsheetId, setSpreadsheetId } from '../storage/currentUser';

interface ConnectionState {
  /** The connected budget spreadsheet, or '' before setup. */
  spreadsheetId: string;
  setSpreadsheetId: (spreadsheetId: string | null) => void;
}

/** Which Google Sheet this device saves to. Saved on the device so it survives reloads. */
export const useConnectionStore = create<ConnectionState>()((set) => ({
  spreadsheetId: getSpreadsheetId(),
  setSpreadsheetId: (spreadsheetId) => {
    setSpreadsheetId(spreadsheetId);
    set({ spreadsheetId: spreadsheetId ?? '' });
  },
}));
