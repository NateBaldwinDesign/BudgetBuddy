import { describe, expect, it, vi } from 'vitest';
import { pickSpreadsheet, shareWithPartner, type PickerApi } from './googleDrive';

describe('shareWithPartner', () => {
  it('gives the partner edit access to our budget file only', async () => {
    const request = vi.fn(() => Promise.resolve({}));
    await shareWithPartner(request, 'sheet1', ' Wife@Example.com ');

    expect(request).toHaveBeenCalledWith(
      'https://www.googleapis.com/drive/v3/files/sheet1/permissions?sendNotificationEmail=true',
      {
        method: 'POST',
        body: JSON.stringify({ role: 'writer', type: 'user', emailAddress: 'wife@example.com' }),
      },
    );
  });

  it('rejects something that is not an email address', async () => {
    await expect(shareWithPartner(vi.fn(), 'sheet1', 'not an email')).rejects.toThrow(/email/i);
  });
});

function fakePicker(result: { action: string; docs?: { id: string; name: string }[] }) {
  const calls: Record<string, unknown> = {};
  const builder = {
    addView: (view: unknown) => ((calls.view = view), builder),
    setOAuthToken: (token: string) => ((calls.token = token), builder),
    setDeveloperKey: (key: string) => ((calls.key = key), builder),
    setAppId: (appId: string) => ((calls.appId = appId), builder),
    setTitle: (title: string) => ((calls.title = title), builder),
    enableFeature: (feature: string) => ((calls.feature = feature), builder),
    setCallback: (callback: (data: typeof result) => void) => (
      (calls.callback = callback),
      builder
    ),
    build: () => ({ setVisible: () => (calls.callback as (data: typeof result) => void)(result) }),
  };
  const api: PickerApi = {
    PickerBuilder: function PickerBuilder() {
      return builder;
    } as unknown as PickerApi['PickerBuilder'],
    DocsView: function DocsView(viewId: string) {
      const view = {
        viewId,
        setOwnedByMe: (owned: boolean) => ((calls.ownedByMe = owned), view),
        setQuery: (query: string) => ((calls.query = query), view),
        setMode: (mode: string) => ((calls.mode = mode), view),
      };
      return view;
    } as unknown as PickerApi['DocsView'],
    DocsViewMode: { LIST: 'list' },
    Feature: { NAV_HIDDEN: 'nav-hidden' },
    ViewId: { SPREADSHEETS: 'spreadsheets' },
    Action: { PICKED: 'picked', CANCEL: 'cancel' },
  };
  return { api, calls };
}

describe('pickSpreadsheet', () => {
  const keys = { apiKey: 'key', appId: '123', accessToken: 'token' };

  it('returns the spreadsheet the person picked', async () => {
    const { api, calls } = fakePicker({
      action: 'picked',
      docs: [{ id: 'sheet9', name: 'Budget Buddy' }],
    });
    await expect(
      pickSpreadsheet({ ...keys, loadPicker: () => Promise.resolve(api) }),
    ).resolves.toEqual({
      id: 'sheet9',
      name: 'Budget Buddy',
    });
    expect(calls).toMatchObject({ token: 'token', key: 'key', appId: '123' });
  });

  it('shows only Budget Buddy sheets that someone shared with you, without extra menus', async () => {
    const { api, calls } = fakePicker({ action: 'cancel' });
    await pickSpreadsheet({ ...keys, loadPicker: () => Promise.resolve(api) });

    expect(calls.view).toMatchObject({ viewId: 'spreadsheets' });
    expect(calls).toMatchObject({
      ownedByMe: false,
      query: 'Budget Buddy',
      mode: 'list',
      feature: 'nav-hidden',
    });
  });

  it('returns null when the person cancels', async () => {
    const { api } = fakePicker({ action: 'cancel' });
    await expect(
      pickSpreadsheet({ ...keys, loadPicker: () => Promise.resolve(api) }),
    ).resolves.toBeNull();
  });
});
