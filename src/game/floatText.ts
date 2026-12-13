export interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
  scale: number;
}

export function spawnFloat(
  list: FloatText[],
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  list.push({ x, y: y - 8, text, life: 0.85, color, scale: 1 });
}

export function tickFloats(list: FloatText[], dt: number): void {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const f = list[i]!;
    f.life -= dt;
    f.y -= 42 * dt;
    f.scale = 1 + (0.85 - f.life) * 0.25;
    if (f.life <= 0) list.splice(i, 1);
  }
}

export function drawFloats(ctx: CanvasRenderingContext2D, list: FloatText[]): void {
  for (const f of list) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 1.4);
    ctx.translate(f.x, f.y);
    ctx.scale(f.scale, f.scale);
    ctx.font = '700 18px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(42, 49, 64, 0.85)';
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }
}