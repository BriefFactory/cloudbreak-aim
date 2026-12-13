import { COLORS } from '../lib/branding';
import type { PhaseKind } from './scoring';

export type TargetKind = 'orb' | 'drone' | 'pop' | 'decoy';

export interface Target {
  id: number;
  kind: TargetKind;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  spawnedAt: number;
  telegraphUntil: number;
  lockMs: number;
  alive: boolean;
  trail: { x: number; y: number }[];
}

const C9_SKY = '#00AEEF';

let nextId = 1;

function makeTarget(partial: Omit<Target, 'id' | 'trail'>): Target {
  return { id: nextId++, trail: [], ...partial };
}

export function spawnTarget(
  phase: PhaseKind,
  width: number,
  height: number,
  now: number,
): Target {
  const margin = 96;
  const x = margin + Math.random() * (width - margin * 2);
  const y = margin + Math.random() * (height - margin * 2);
  if (phase === 'static') {
    return makeTarget({
      kind: 'orb',
      x,
      y,
      radius: 28 + Math.random() * 6,
      vx: 0,
      vy: 0,
      spawnedAt: now,
      telegraphUntil: now + 0.15,
      lockMs: 0,
      alive: true,
    });
  }
  if (phase === 'tracking') {
    const speed = 100 + Math.random() * 80;
    const angle = Math.random() * Math.PI * 2;
    return makeTarget({
      kind: 'drone',
      x,
      y,
      radius: 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.6,
      spawnedAt: now,
      telegraphUntil: now,
      lockMs: 0,
      alive: true,
    });
  }
  const isDecoy = Math.random() < 0.28;
  return makeTarget({
    kind: isDecoy ? 'decoy' : 'pop',
    x,
    y,
    radius: isDecoy ? 26 : 22,
    vx: 0,
    vy: 0,
    spawnedAt: now,
    telegraphUntil: now + (isDecoy ? 0.05 : 0.12),
    lockMs: 0,
    alive: true,
  });
}

export function spawnCaptureLayout(
  width: number,
  height: number,
  now: number,
): Target[] {
  const cx = width * 0.5;
  const cy = height * 0.52;
  return [
    makeTarget({
      kind: 'orb',
      x: cx - 180,
      y: cy - 60,
      radius: 32,
      vx: 0,
      vy: 0,
      spawnedAt: now - 0.4,
      telegraphUntil: now - 0.2,
      lockMs: 0,
      alive: true,
    }),
    makeTarget({
      kind: 'orb',
      x: cx + 140,
      y: cy - 90,
      radius: 30,
      vx: 0,
      vy: 0,
      spawnedAt: now - 0.3,
      telegraphUntil: now - 0.1,
      lockMs: 0,
      alive: true,
    }),
    makeTarget({
      kind: 'drone',
      x: cx + 40,
      y: cy + 70,
      radius: 28,
      vx: 120,
      vy: -40,
      spawnedAt: now - 0.5,
      telegraphUntil: now - 0.5,
      lockMs: 120,
      alive: true,
    }),
    makeTarget({
      kind: 'pop',
      x: cx - 60,
      y: cy + 100,
      radius: 24,
      vx: 0,
      vy: 0,
      spawnedAt: now - 0.2,
      telegraphUntil: now - 0.05,
      lockMs: 0,
      alive: true,
    }),
    makeTarget({
      kind: 'decoy',
      x: cx + 220,
      y: cy + 40,
      radius: 26,
      vx: 0,
      vy: 0,
      spawnedAt: now - 0.1,
      telegraphUntil: now,
      lockMs: 0,
      alive: true,
    }),
  ];
}

export function updateTargets(
  targets: Target[],
  dt: number,
  width: number,
  height: number,
  now: number,
  phase: PhaseKind,
): void {
  for (const t of targets) {
    if (!t.alive) continue;
    if (t.kind === 'drone') {
      t.trail.push({ x: t.x, y: t.y });
      if (t.trail.length > 14) t.trail.shift();
    }
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    if (t.kind === 'drone') {
      if (t.x < t.radius || t.x > width - t.radius) t.vx *= -1;
      if (t.y < t.radius || t.y > height - t.radius) t.vy *= -1;
    }
    if (phase === 'reaction' && t.kind !== 'decoy' && now - t.spawnedAt > 1.1) {
      t.alive = false;
    }
    if (phase === 'reaction' && t.kind === 'decoy' && now - t.spawnedAt > 0.85) {
      t.alive = false;
    }
  }
}

function drawOrb(
  ctx: CanvasRenderingContext2D,
  t: Target,
  now: number,
  hovered: boolean,
): void {
  const rings = [t.radius, t.radius * 0.72, t.radius * 0.42];
  const pulse = 1 + Math.sin(now * 6 + t.id) * 0.04;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 174, 239, 0.55)';
  ctx.shadowBlur = hovered ? 18 : 10;
  for (let i = 0; i < rings.length; i += 1) {
    ctx.strokeStyle = i === 0 ? 'rgba(0, 174, 239, 0.85)' : 'rgba(244, 241, 234, 0.55)';
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, rings[i]! * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  const outerProgress = Math.min(1, (now - t.spawnedAt) / Math.max(0.01, t.telegraphUntil - t.spawnedAt));
  if (now < t.telegraphUntil + 0.8) {
    ctx.strokeStyle = `rgba(232, 168, 56, ${0.65 * (1 - outerProgress)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 14 - outerProgress * 6, 0, Math.PI * 2 * outerProgress);
    ctx.stroke();
  }
  const pip = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, 10);
  pip.addColorStop(0, COLORS.alabaster);
  pip.addColorStop(0.6, C9_SKY);
  pip.addColorStop(1, COLORS.charcoal);
  ctx.fillStyle = pip;
  ctx.beginPath();
  ctx.arc(t.x, t.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDrone(
  ctx: CanvasRenderingContext2D,
  t: Target,
  hovered: boolean,
): void {
  ctx.save();
  for (let i = 0; i < t.trail.length - 1; i += 1) {
    const p = t.trail[i]!;
    ctx.globalAlpha = (i / t.trail.length) * 0.35;
    ctx.fillStyle = C9_SKY;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.translate(t.x, t.y);
  const angle = Math.atan2(t.vy, t.vx);
  ctx.rotate(angle);
  ctx.fillStyle = '#1f2836';
  ctx.strokeStyle = hovered ? COLORS.hit : C9_SKY;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(t.radius, 0);
  ctx.lineTo(-t.radius * 0.55, -t.radius * 0.75);
  ctx.lineTo(-t.radius * 0.25, 0);
  ctx.lineTo(-t.radius * 0.55, t.radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDecoy(ctx: CanvasRenderingContext2D, t: Target): void {
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.fillStyle = 'rgba(217, 79, 79, 0.92)';
  ctx.strokeStyle = '#ff8d8d';
  ctx.lineWidth = 2.5;
  const r = t.radius;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI / 4) * i - Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#fff2f2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.45);
  ctx.lineTo(r * 0.45, r * 0.45);
  ctx.moveTo(r * 0.45, -r * 0.45);
  ctx.lineTo(-r * 0.45, r * 0.45);
  ctx.stroke();
  ctx.restore();
}

function drawPop(
  ctx: CanvasRenderingContext2D,
  t: Target,
  now: number,
  hovered: boolean,
): void {
  const s = 1 + Math.max(0, 0.15 - (now - t.spawnedAt) * 0.3);
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(s, s);
  ctx.fillStyle = C9_SKY;
  ctx.strokeStyle = hovered ? COLORS.hit : COLORS.alabaster;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, t.radius * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.alabaster;
  ctx.fill();
  ctx.restore();
}

export function drawTarget(
  ctx: CanvasRenderingContext2D,
  t: Target,
  now: number,
  hovered: boolean,
): void {
  if (!t.alive) return;
  switch (t.kind) {
    case 'orb':
      drawOrb(ctx, t, now, hovered);
      break;
    case 'drone':
      drawDrone(ctx, t, hovered);
      break;
    case 'decoy':
      drawDecoy(ctx, t);
      break;
    case 'pop':
      drawPop(ctx, t, now, hovered);
      break;
    default: {
      const _never: never = t.kind;
      return _never;
    }
  }
}

export function hitTargetAt(
  targets: Target[],
  px: number,
  py: number,
): Target | null {
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    const t = targets[i]!;
    if (!t.alive) continue;
    const dx = px - t.x;
    const dy = py - t.y;
    if (dx * dx + dy * dy <= t.radius * t.radius) {
      return t;
    }
  }
  return null;
}

export function pruneTargets(targets: Target[]): void {
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    if (!targets[i]!.alive) targets.splice(i, 1);
  }
}