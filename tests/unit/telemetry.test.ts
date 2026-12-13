import { describe, expect, it } from 'vitest';
import { RunTelemetry } from '../../src/game/telemetry';

describe('run telemetry', () => {
  it('tracks streak, penalties, and summary', () => {
    const t = new RunTelemetry();
    t.registerShot();
    t.registerHit(100, 220);
    t.registerShot();
    t.registerHit(120, 180);
    t.registerShot();
    t.registerMiss();
    t.applyPenalty(50);
    const summary = t.summary(90);
    expect(summary.score).toBe(170);
    expect(summary.bestStreak).toBe(2);
    expect(summary.medianReactionMs).toBe(200);
    expect(summary.accuracy).toBe(50);
  });
});