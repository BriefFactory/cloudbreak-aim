export type InactivityState = 'active' | 'warning' | 'expired';

export interface InactivityTimer {
  readonly totalMs: number;
  readonly remainingMs: number;
  readonly state: InactivityState;
}

export function createInactivityTimer(totalMs: number): {
  tick: (deltaMs: number, armed: boolean) => InactivityTimer;
  reset: () => void;
} {
  let remaining = totalMs;
  let armed = false;

  const tick = (deltaMs: number, isArmed: boolean): InactivityTimer => {
    armed = isArmed;
    if (armed && remaining > 0) {
      remaining = Math.max(0, remaining - Math.max(0, deltaMs));
    }
    const state: InactivityState =
      !armed || remaining > 5000
        ? 'active'
        : remaining > 0
          ? 'warning'
          : 'expired';
    return { totalMs, remainingMs: remaining, state };
  };

  const reset = () => {
    remaining = totalMs;
  };

  return { tick, reset };
}