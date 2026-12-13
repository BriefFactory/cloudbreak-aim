import { describe, expect, it } from 'vitest';
import {
  accuracyPercent,
  comboMultiplier,
  medianReactionMs,
  phaseAtElapsed,
  reactionBonusMs,
  scoreHit,
} from '../../src/game/scoring';

describe('scoring math', () => {
  it('maps elapsed time to phases for 90s run', () => {
    expect(phaseAtElapsed(0, 90)).toBe('static');
    expect(phaseAtElapsed(29, 90)).toBe('static');
    expect(phaseAtElapsed(30, 90)).toBe('tracking');
    expect(phaseAtElapsed(59, 90)).toBe('tracking');
    expect(phaseAtElapsed(60, 90)).toBe('reaction');
  });

  it('escalates combo multiplier with streak', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(5)).toBeGreaterThan(1);
    expect(comboMultiplier(20)).toBeLessThanOrEqual(2.5);
  });

  it('awards faster reaction bonuses', () => {
    expect(reactionBonusMs(150)).toBe(80);
    expect(reactionBonusMs(400)).toBe(0);
  });

  it('computes hit score with phase and streak', () => {
    const points = scoreHit({ phase: 'reaction', streak: 4, reactionMs: 170 });
    expect(points).toBe(266);
  });

  it('awards tracking lock bonuses without reducing the base score', () => {
    expect(scoreHit({ phase: 'tracking', streak: 1, trackingLockMs: 0 })).toBe(120);
    expect(scoreHit({ phase: 'tracking', streak: 1, trackingLockMs: 40 })).toBe(121);
    expect(scoreHit({ phase: 'tracking', streak: 1, trackingLockMs: 10_000 })).toBe(180);
    expect(scoreHit({ phase: 'tracking', streak: 1, trackingLockMs: -40 })).toBe(120);
  });

  it('computes accuracy and median reaction', () => {
    expect(accuracyPercent(8, 10)).toBe(80);
    expect(medianReactionMs([300, 100, 200])).toBe(200);
  });
});