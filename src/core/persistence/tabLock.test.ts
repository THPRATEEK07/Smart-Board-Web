import { describe, expect, it, vi } from 'vitest';
import { acquireTabLock, type TabLockStatus } from './tabLock';

describe('acquireTabLock', () => {
  it('grants owner safely when Web Locks API and BroadcastChannel are unavailable', () => {
    const onStatus = vi.fn<(status: TabLockStatus) => void>();
    const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
    const originalBC = globalThis.BroadcastChannel;

    Object.defineProperty(navigator, 'locks', {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: undefined,
      configurable: true,
    });

    const handle = acquireTabLock(onStatus);
    expect(onStatus).toHaveBeenCalledWith('owner');
    handle.release();

    if (originalLocks) {
      Object.defineProperty(navigator, 'locks', originalLocks);
    }
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: originalBC,
      configurable: true,
    });
  });
});
