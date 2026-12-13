import { describe, expect, it } from 'vitest';
import { createInactivityTimer } from '../../src/lib/inactivity';

describe('booth auto-reset timer', () => {
  it('counts down only when armed', () => {
    const timer = createInactivityTimer(10_000);
    expect(timer.tick(1000, false).remainingMs).toBe(10_000);
    let state = timer.tick(6000, true);
    expect(state.remainingMs).toBe(4000);
    expect(state.state).toBe('warning');
    state = timer.tick(5000, true);
    expect(state.state).toBe('expired');
  });
});