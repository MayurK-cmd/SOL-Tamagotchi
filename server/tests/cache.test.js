import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cache } from '../src/services/cache.js';

beforeEach(() => cache.clear());

describe('TTL cache', () => {
  it('returns a value that was set', () => {
    cache.set('k', { a: 1 }, 1000);
    expect(cache.get('k')).toEqual({ a: 1 });
  });

  it('drops a value after its TTL', () => {
    vi.useFakeTimers();
    cache.set('k', 'v', 1000);
    vi.advanceTimersByTime(1500);
    expect(cache.get('k')).toBeUndefined();
    vi.useRealTimers();
  });

  it('overwrites the old value on set', () => {
    cache.set('k', 1, 1000);
    cache.set('k', 2, 1000);
    expect(cache.get('k')).toBe(2);
  });
});
