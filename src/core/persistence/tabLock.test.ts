import { describe, expect, it, vi } from 'vitest';
import { createId } from '../../shared/utils/id';
import { acquireTabLock, type TabLockStatus } from './tabLock';

describe('tab lock and non-secure HTTP fallbacks', () => {
  it('createId works safely when crypto.randomUUID is unavailable (plain HTTP LAN)', () => {
    const originalCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', {
      value: {},
      configurable: true,
    });

    const a = createId();
    const b = createId();
    expect(a).toMatch(/^id-/);
    expect(a).not.toBe(b);

    Object.defineProperty(globalThis, 'crypto', {
      value: originalCrypto,
      configurable: true,
    });
  });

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

  it('releases lock on pagehide and reacquires + calls onResume on pageshow', async () => {
    const onStatus = vi.fn<(status: TabLockStatus) => void>();
    const onResume = vi.fn();
    let activeLocks = 0;

    const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
    const originalBC = globalThis.BroadcastChannel;

    const mockLocks = {
      request: vi.fn(
        async (
          _name: string,
          _options: LockOptions,
          callback: (lock: Lock | null) => Promise<void>,
        ) => {
          activeLocks += 1;
          await callback({ name: 'mock', mode: 'exclusive' } as Lock);
          activeLocks -= 1;
        },
      ),
    };

    Object.defineProperty(navigator, 'locks', {
      value: mockLocks,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: undefined,
      configurable: true,
    });

    const handle = acquireTabLock({ onStatusChange: onStatus, onResume });
    await vi.waitFor(() => {
      expect(onStatus).toHaveBeenCalledWith('owner');
      expect(activeLocks).toBe(1);
    });
    expect(mockLocks.request).toHaveBeenCalledTimes(1);

    // Simulate bfcache suspend via pagehide
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(activeLocks).toBe(0));

    // Simulate bfcache restore via pageshow
    window.dispatchEvent(new Event('pageshow'));
    await vi.waitFor(() => expect(activeLocks).toBe(1));
    expect(mockLocks.request).toHaveBeenCalledTimes(2);
    expect(onResume).toHaveBeenCalledTimes(1);

    handle.release();
    await vi.waitFor(() => expect(activeLocks).toBe(0));

    if (originalLocks) {
      Object.defineProperty(navigator, 'locks', originalLocks);
    }
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: originalBC,
      configurable: true,
    });
  });
});
