import { describe, expect, it } from 'vitest';
import { createInactivityTimer } from '../../src/lib/inactivity';

describe('booth auto-reset timer', () => {
  it('counts down only when armed and reports the warning and expired states', () => {
    const timer = createInactivityTimer(10_000);
    expect(timer.tick(1000, false)).toEqual({ totalMs: 10_000, remainingMs: 10_000, state: 'active' });
    expect(timer.tick(5000, true)).toEqual({ totalMs: 10_000, remainingMs: 5000, state: 'warning' });
    expect(timer.tick(5000, true)).toEqual({ totalMs: 10_000, remainingMs: 0, state: 'expired' });
  });

  it('resets the countdown after activity', () => {
    const timer = createInactivityTimer(10_000);
    timer.tick(8000, true);
    timer.reset();
    expect(timer.tick(1000, true)).toEqual({ totalMs: 10_000, remainingMs: 9000, state: 'active' });
  });

  it('does not increase remaining time for a negative frame delta', () => {
    const timer = createInactivityTimer(10_000);
    expect(timer.tick(-1000, true).remainingMs).toBe(10_000);
  });
});