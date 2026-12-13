import { COLORS } from '../lib/branding';

export function drawAttractBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0e1a28');
  grad.addColorStop(0.45, '#1a4a6e');
  grad.addColorStop(1, COLORS.charcoal);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * 0.58;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = 'rgba(0, 174, 239, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -1; i < 14; i += 1) {
    const y = horizon + i * 28 + (i * i) * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i += 1) {
    const x = (i / 18) * w;
    ctx.beginPath();
    ctx.moveTo(w / 2 + (x - w / 2) * 0.15, horizon);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(42, 49, 64, 0.92)';
  let bx = -30;
  while (bx < w + 60) {
    const bw = 48 + (bx % 97);
    const bh = 55 + (bx % 130);
    ctx.fillRect(bx, horizon - bh, bw, bh);
    if (bx % 160 < 40) {
      ctx.fillStyle = 'rgba(0, 174, 239, 0.45)';
      ctx.fillRect(bx + 8, horizon - bh + 12, bw - 16, 10);
      ctx.fillStyle = 'rgba(42, 49, 64, 0.92)';
    }
    bx += bw + 10;
  }

  ctx.fillStyle = 'rgba(232, 168, 56, 0.18)';
  ctx.fillRect(0, horizon, w, h - horizon);

  const sweep = (t * 0.45) % (Math.PI * 2);
  const cx = w * 0.5;
  const cy = h * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweep);
  const wedge = ctx.createRadialGradient(0, 0, 20, 0, 0, Math.min(w, h) * 0.45);
  wedge.addColorStop(0, 'rgba(0, 174, 239, 0.22)');
  wedge.addColorStop(1, 'rgba(0, 174, 239, 0)');
  ctx.fillStyle = wedge;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, Math.min(w, h) * 0.42, -0.25, 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < 4; i += 1) {
    const ringR = 36 + i * 22 + Math.sin(t * 2 + i) * 4;
    const ox = cx + Math.cos(t * 0.7 + i * 1.4) * (90 + i * 30);
    const oy = cy + Math.sin(t * 0.9 + i) * 40;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(0, 174, 239, 0.55)' : 'rgba(232, 168, 56, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, oy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox, oy, 4, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.alabaster;
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(244, 241, 234, 0.08)';
  ctx.strokeRect(24, 24, w - 48, h - 48);
}