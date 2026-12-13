import { afterEach, expect, it, vi } from 'vitest';
import { GameEngine } from '../../src/game/engine';
import { GameAudio } from '../../src/game/audio';
import { RunTelemetry } from '../../src/game/telemetry';
import type { Target } from '../../src/game/targets';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('clears an early-shot combo and recalculates lock after a drone moves', () => {
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const canvas = document.createElement('canvas');
  vi.spyOn(canvas, 'getContext').mockReturnValue({ setTransform: vi.fn() } as unknown as CanvasRenderingContext2D);
  const audio = new GameAudio();
  audio.setMuted(true);
  const engine = new GameEngine({ canvas, audio, durationSec: 90, screenShake: false,
    onPhaseChange: vi.fn(), onStatus: vi.fn(), onEnd: vi.fn() });
  const state = engine as unknown as {
    enginePhase: string; targets: Target[]; streak: number; telemetry: RunTelemetry;
    elapsed: number; phase: string; lastPhase: string; lastTs: number;
    mouseX: number; mouseY: number; hoverTarget: Target | null;
    draw: () => void; onMouseDown: (event: MouseEvent) => void; loop: (time: number) => void;
  };
  try {
    state.draw = vi.fn();
    state.enginePhase = 'playing';
    state.targets = [{ id: 1, kind: 'orb', x: 100, y: 100, radius: 2, vx: 0, vy: 0,
      spawnedAt: performance.now() / 1000, telegraphUntil: performance.now() / 1000 + 10,
      lockMs: 0, alive: true, trail: [] }];
    state.streak = 4;
    state.onMouseDown(new MouseEvent('mousedown', { clientX: 100, clientY: 100 }));
    expect(state.streak).toBe(0);
    state.elapsed = 40;
    state.phase = state.lastPhase = 'tracking';
    state.lastTs = 1000;
    state.mouseX = state.mouseY = 100;
    const drone = state.targets[0]!;
    Object.assign(drone, { kind: 'drone', vx: 100, telegraphUntil: 0 });
    state.hoverTarget = drone;
    state.loop(1050);
    expect(drone.lockMs).toBe(0);
    expect(state.hoverTarget).toBeNull();
  } finally { engine.destroy(); }
});
