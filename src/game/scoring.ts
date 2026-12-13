export type PhaseKind = 'static' | 'tracking' | 'reaction';

export function phaseAtElapsed(elapsedSec: number, durationSec: number): PhaseKind {
  const segment = durationSec / 3;
  if (elapsedSec < segment) return 'static';
  if (elapsedSec < segment * 2) return 'tracking';
  return 'reaction';
}

export function phaseLabel(kind: PhaseKind): string {
  switch (kind) {
    case 'static':
      return 'Phase 1: Static Flicks';
    case 'tracking':
      return 'Phase 2: Moving Tracking';
    case 'reaction':
      return 'Phase 3: Reaction Pop';
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

export function basePointsForPhase(kind: PhaseKind): number {
  switch (kind) {
    case 'static':
      return 100;
    case 'tracking':
      return 120;
    case 'reaction':
      return 150;
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

export function comboMultiplier(streak: number): number {
  if (streak <= 1) return 1;
  return 1 + Math.min(1.5, (streak - 1) * 0.08);
}

export function reactionBonusMs(reactionMs: number): number {
  if (reactionMs <= 0) return 0;
  if (reactionMs < 180) return 80;
  if (reactionMs < 260) return 40;
  if (reactionMs < 350) return 15;
  return 0;
}

export function accuracyPercent(hits: number, shots: number): number {
  if (shots <= 0) return 0;
  return Math.round((hits / shots) * 1000) / 10;
}

export function medianReactionMs(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = samples.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
  }
  return sorted[mid]!;
}

export function scoreHit(params: {
  phase: PhaseKind;
  streak: number;
  reactionMs?: number;
  trackingLockMs?: number;
}): number {
  const base = basePointsForPhase(params.phase);
  const mult = comboMultiplier(params.streak);
  let bonus = 0;
  if (params.phase === 'reaction' && params.reactionMs) {
    bonus += reactionBonusMs(params.reactionMs);
  }
  if (params.phase === 'tracking' && params.trackingLockMs) {
    bonus += Math.min(60, Math.max(0, Math.floor(params.trackingLockMs / 40)));
  }
  return Math.round(base * mult + bonus);
}

export function decoyPenalty(): number {
  return 75;
}