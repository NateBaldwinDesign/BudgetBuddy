import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoUpdateContainer, UPDATE_CHECK_INTERVAL_MS } from './AutoUpdateContainer';

type OnRegistered = (url: string, registration: { update: () => Promise<void> }) => void;

const updateServiceWorker = vi.fn();
const registrationUpdate = vi.fn(() => Promise.resolve());
let isUpdateReady = false;
let onRegisteredSW: OnRegistered | undefined;

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: { onRegisteredSW?: OnRegistered }) => {
    onRegisteredSW = options.onRegisteredSW;
    return {
      needRefresh: [isUpdateReady, vi.fn()],
      offlineReady: [false, vi.fn()],
      updateServiceWorker,
    };
  },
}));

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('AutoUpdateContainer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    isUpdateReady = false;
    updateServiceWorker.mockReset();
    registrationUpdate.mockClear();
    setVisibility('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('checks for a new version when the app comes back on screen and on a timer', () => {
    render(<AutoUpdateContainer />);
    act(() => onRegisteredSW?.('/sw.js', { update: registrationUpdate }));

    setVisibility('hidden');
    expect(registrationUpdate).not.toHaveBeenCalled();
    setVisibility('visible');
    expect(registrationUpdate).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);
    expect(registrationUpdate).toHaveBeenCalledTimes(2);
  });

  it('installs a new version right away when nothing is in progress', () => {
    isUpdateReady = true;
    render(<AutoUpdateContainer />);
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('waits until the app is in the background when someone is typing', () => {
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    isUpdateReady = true;

    render(<AutoUpdateContainer />);
    expect(updateServiceWorker).not.toHaveBeenCalled();

    setVisibility('hidden');
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('waits until the app is in the background when a sheet or dialog is open', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    isUpdateReady = true;

    render(<AutoUpdateContainer />);
    expect(updateServiceWorker).not.toHaveBeenCalled();

    setVisibility('hidden');
    expect(updateServiceWorker).toHaveBeenCalledTimes(1);
  });
});
