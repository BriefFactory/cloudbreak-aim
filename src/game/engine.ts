import { COLORS, STUDIO_CREDIT } from '../lib/branding';
import { GameAudio } from './audio';
import { burst, drawParticles, tickParticles, type Particle } from './particles';
import { drawFloats, spawnFloat, tickFloats, type FloatText } from './floatText';
import {
  decoyPenalty,
  phaseAtElapsed,
  phaseLabel,
  scoreHit,
  type PhaseKind,
} from './scoring';
import {
  drawTarget,
  hitTargetAt,
  pruneTargets,
  spawnCaptureLayout,
  spawnTarget,
  updateTargets,
  type Target,
} from './targets';
import { RunTelemetry } from './telemetry';

export type EnginePhase = 'countdown' | 'playing' | 'ended';

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  durationSec: number;
  screenShake: boolean;
  audio: GameAudio;
  onPhaseChange: (phase: PhaseKind, label: string) => void;
  onStatus: (text: string) => void;
  onEnd: (telemetry: RunTelemetry) => void;
}

export class GameEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly telemetry = new RunTelemetry();
  private readonly particles: Particle[] = [];
  private readonly floatTexts: FloatText[] = [];
  private readonly hitMarkers: { x: number; y: number; life: number; ring: number }[] = [];
  private targets: Target[] = [];
  private width = 0;
  private height = 0;
  private raf = 0;
  private lastTs = 0;
  private elapsed = 0;
  private phase: PhaseKind = 'static';
  private enginePhase: EnginePhase = 'countdown';
  private countdown = 3;
  private countdownTimer = 0;
  private spawnTimer = 0;
  private shake = 0;
  private mouseX = 0;
  private mouseY = 0;
  private streak = 0;
  private hoverTarget: Target | null = null;
  private lastPhase: PhaseKind = 'static';
  private readonly options: EngineOptions;
  private readonly captureMode: boolean;
  private readonly demoMode: boolean;
  private captureSeeded = false;
  private arenaSeed = Math.random() * 1000;

  constructor(options: EngineOptions) {
    this.options = options;
    const params = new URLSearchParams(window.location.search);
    this.captureMode = params.has('capture');
    this.demoMode = params.has('demo');
    const ctx = options.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize);
    options.canvas.addEventListener('mousemove', this.onMouseMove);
    options.canvas.addEventListener('mousedown', this.onMouseDown);
  }

  start(): void {
    this.telemetry.reset();
    this.targets = [];
    this.floatTexts.length = 0;
    this.elapsed = 0;
    this.enginePhase = 'countdown';
    this.countdown = 3;
    this.countdownTimer = 0;
    this.spawnTimer = 0;
    this.streak = 0;
    this.phase = 'static';
    this.lastPhase = 'static';
    this.captureSeeded = false;
    this.lastTs = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  destroy(): void {
    this.stop();
    window.removeEventListener('resize', this.resize);
    this.options.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.options.canvas.removeEventListener('mousedown', this.onMouseDown);
    if (this.demoMode) {
      delete (window as unknown as { __cloudbreakGetTargets?: unknown }).__cloudbreakGetTargets;
    }
  }

  private publishDemoTargets(): void {
    if (!this.demoMode) return;
    (
      window as unknown as {
        __cloudbreakGetTargets?: () => Array<{
          x: number;
          y: number;
          kind: Target['kind'];
        }>;
      }
    ).__cloudbreakGetTargets = () =>
      this.targets
        .filter((t) => t.alive)
        .map((t) => ({ x: t.x, y: t.y, kind: t.kind }));
  }

  getTelemetry(): RunTelemetry {
    return this.telemetry;
  }

  getElapsed(): number {
    return this.elapsed;
  }

  getPhase(): PhaseKind {
    return this.phase;
  }

  private resize = (): void => {
    const rect = this.options.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.options.canvas.width = Math.floor(rect.width * dpr);
    this.options.canvas.height = Math.floor(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.options.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    if (this.enginePhase === 'playing') {
      this.hoverTarget = hitTargetAt(this.targets, this.mouseX, this.mouseY);
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.enginePhase !== 'playing') return;
    const rect = this.options.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = hitTargetAt(this.targets, x, y);
    if (!hit || !hit.alive) {
      this.telemetry.registerShot();
      this.telemetry.registerMiss();
      this.streak = 0;
      this.options.audio.playMiss();
      return;
    }
    if (hit.kind === 'decoy') {
      this.telemetry.applyPenalty(decoyPenalty());
      this.streak = 0;
      this.shake = this.options.screenShake ? 8 : 0;
      this.options.audio.playBuzzer();
      hit.alive = false;
      burst(this.particles, hit.x, hit.y, COLORS.decoy, 8);
      spawnFloat(this.floatTexts, hit.x, hit.y, 'DECOY', COLORS.decoy);
      return;
    }
    if (performance.now() / 1000 < hit.telegraphUntil) {
      this.telemetry.registerShot();
      this.telemetry.registerMiss();
      this.streak = 0;
      return;
    }
    this.telemetry.registerShot();
    this.streak += 1;
    const reactionMs =
      this.phase === 'reaction' ? (performance.now() / 1000 - hit.spawnedAt) * 1000 : undefined;
    const points = scoreHit({
      phase: this.phase,
      streak: this.streak,
      reactionMs,
      trackingLockMs: hit.lockMs,
    });
    this.telemetry.registerHit(points, reactionMs);
    hit.alive = false;
    this.shake = this.options.screenShake ? 5 : 0;
    burst(this.particles, hit.x, hit.y, COLORS.amber, 12);
    this.hitMarkers.push({ x: hit.x, y: hit.y, life: 0.45, ring: 0 });
    spawnFloat(this.floatTexts, hit.x, hit.y, `+${points}`, '#E8F8FF');
    if (this.streak > 1) {
      spawnFloat(this.floatTexts, hit.x + 12, hit.y - 16, `x${this.streak}`, COLORS.amber);
    }
    this.options.audio.playHit(this.streak);
  };

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    if (this.enginePhase === 'countdown') {
      this.countdownTimer += dt;
      if (this.countdownTimer >= 1) {
        this.options.audio.playCountdown(this.countdown);
        this.countdown -= 1;
        this.countdownTimer = 0;
        if (this.countdown < 0) {
          this.enginePhase = 'playing';
          this.options.onStatus('Go');
          if (this.captureMode && !this.captureSeeded) {
            const now = performance.now() / 1000;
            this.targets.push(...spawnCaptureLayout(this.width, this.height, now));
            this.captureSeeded = true;
          }
        }
      }
    } else if (this.enginePhase === 'playing') {
      this.elapsed += dt;
      const nextPhase = phaseAtElapsed(this.elapsed, this.options.durationSec);
      if (nextPhase !== this.lastPhase) {
        this.lastPhase = nextPhase;
        this.phase = nextPhase;
        this.options.onPhaseChange(nextPhase, phaseLabel(nextPhase));
        this.options.audio.playPhaseShift();
      } else {
        this.phase = nextPhase;
      }
      this.spawnTimer += dt;
      const spawnEvery = this.captureMode
        ? 0.35
        : this.phase === 'static'
          ? 0.55
          : this.phase === 'tracking'
            ? 0.7
            : 0.45;
      if (this.spawnTimer >= spawnEvery) {
        this.spawnTimer = 0;
        const maxTargets = this.captureMode ? 8 : this.phase === 'reaction' ? 6 : 4;
        if (this.targets.filter((t) => t.alive).length < maxTargets) {
          this.targets.push(
            spawnTarget(this.phase, this.width, this.height, performance.now() / 1000),
          );
        }
      }
      updateTargets(
        this.targets,
        dt,
        this.width,
        this.height,
        performance.now() / 1000,
        this.phase,
      );
      this.hoverTarget = hitTargetAt(this.targets, this.mouseX, this.mouseY);
      if (this.phase === 'tracking' && this.hoverTarget?.alive && this.hoverTarget.kind === 'drone') {
        this.hoverTarget.lockMs += dt * 1000;
      }
      pruneTargets(this.targets);
      if (this.elapsed >= this.options.durationSec) {
        this.enginePhase = 'ended';
        this.options.audio.playBuzzer();
        this.options.onEnd(this.telemetry);
      }
    }
    tickParticles(this.particles, dt);
    tickFloats(this.floatTexts, dt);
    for (let i = this.hitMarkers.length - 1; i >= 0; i -= 1) {
      const m = this.hitMarkers[i]!;
      m.life -= dt;
      m.ring += dt * 90;
      if (m.life <= 0) this.hitMarkers.splice(i, 1);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    this.publishDemoTargets();
    this.draw();
    if (this.enginePhase !== 'ended') {
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  private draw(): void {
    const { ctx, width, height } = this;
    const shakeX = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawArena(width, height);
    const now = performance.now() / 1000;
    for (const t of this.targets) {
      const hovered = this.hoverTarget?.id === t.id;
      drawTarget(ctx, t, now, hovered);
    }
    drawParticles(ctx, this.particles);
    this.drawHitMarkers();
    drawFloats(ctx, this.floatTexts);
    if (this.enginePhase === 'playing') {
      this.drawCrosshair();
    }
    if (this.enginePhase === 'countdown' && this.countdown >= 0) {
      ctx.fillStyle = 'rgba(42, 49, 64, 0.55)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = COLORS.alabaster;
      ctx.font = '700 96px "DM Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.countdown === 0 ? 'GO' : String(this.countdown), width / 2, height / 2);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(244, 241, 234, 0.7)';
    ctx.font = '500 13px "DM Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(STUDIO_CREDIT, 16, height - 14);
  }

  private drawArena(w: number, h: number): void {
    const { ctx } = this;
    const baseY = h * 0.7;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0e2438');
    grad.addColorStop(0.5, '#1b5f8c');
    grad.addColorStop(1, COLORS.charcoalSoft);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 174, 239, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 174, 239, 0.2)';
    for (let i = 0; i < 12; i += 1) {
      const y = baseY + i * 22 + i * i * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = 0; i < 16; i += 1) {
      const x = (i / 16) * w;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + (x - w * 0.5) * 0.2, baseY);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(42, 49, 64, 0.55)';
    let x = -10 + (this.arenaSeed % 40);
    while (x < w + 40) {
      const idx = Math.floor(x / 50);
      const bw = 40 + ((idx * 17) % 45);
      const bh = 48 + ((idx * 29) % 110);
      ctx.fillRect(x, baseY - bh, bw, bh);
      x += bw + 8;
    }
    ctx.fillStyle = 'rgba(232, 168, 56, 0.22)';
    ctx.fillRect(0, baseY, w, h - baseY);
  }

  private drawHitMarkers(): void {
    const { ctx } = this;
    for (const m of this.hitMarkers) {
      const a = Math.max(0, m.life * 2.5);
      const size = 8 + (0.45 - m.life) * 28;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = COLORS.hit;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x - size, m.y);
      ctx.lineTo(m.x + size, m.y);
      ctx.moveTo(m.x, m.y - size);
      ctx.lineTo(m.x, m.y + size);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(107, 203, 154, 0.55)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawCrosshair(): void {
    const { ctx } = this;
    const x = this.mouseX;
    const y = this.mouseY;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 22, y);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 22, y);
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + 22);
    ctx.stroke();
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    const corner = 8;
    ctx.strokeStyle = 'rgba(0, 174, 239, 0.85)';
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x + sx * corner * 2, y + sy * corner);
      ctx.lineTo(x + sx * corner * 2, y + sy * corner * 2);
      ctx.lineTo(x + sx * corner, y + sy * corner * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
