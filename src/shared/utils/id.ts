let fallbackCounter = 0;

/**
 * Generates a unique ID that works over both HTTPS and plain HTTP LAN addresses
 * (where `crypto.randomUUID` is unavailable in browsers).
 */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  fallbackCounter += 1;
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `id-${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${randomPart}`;
}
