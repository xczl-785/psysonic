import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  persistQueueVisibility,
  readInitialQueueVisibility,
} from '@/features/playback/store/queueVisibilityStorage';

const KEY = 'psysonic_queue_drawer_visible';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe('readInitialQueueVisibility', () => {
  it('defaults to closed and ignores the old always-visible dock preference', () => {
    expect(readInitialQueueVisibility()).toBe(false);
    window.localStorage.setItem('psysonic_queue_visible', 'true');
    expect(readInitialQueueVisibility()).toBe(false);
  });

  it('returns true for the "true" string', () => {
    window.localStorage.setItem(KEY, 'true');
    expect(readInitialQueueVisibility()).toBe(true);
  });

  it('returns false for the "false" string', () => {
    window.localStorage.setItem(KEY, 'false');
    expect(readInitialQueueVisibility()).toBe(false);
  });

  it('falls back to closed on an unexpected stored value', () => {
    window.localStorage.setItem(KEY, 'maybe');
    expect(readInitialQueueVisibility()).toBe(false);
  });
});

describe('persistQueueVisibility', () => {
  it('stores "true" / "false" as strings', () => {
    persistQueueVisibility(true);
    expect(window.localStorage.getItem(KEY)).toBe('true');
    persistQueueVisibility(false);
    expect(window.localStorage.getItem(KEY)).toBe('false');
  });

  it('round-trips through readInitialQueueVisibility', () => {
    persistQueueVisibility(false);
    expect(readInitialQueueVisibility()).toBe(false);
    persistQueueVisibility(true);
    expect(readInitialQueueVisibility()).toBe(true);
  });
});
