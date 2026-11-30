import { Container, Graphics, Text } from 'pixi.js';
import { label } from '../core/ui';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: number;
  gravity: number;
}

interface Floater {
  t: Text;
  life: number;
  max: number;
  vy: number;
}

/** Частицы, всплывающие цифры и тряска экрана. Без внешних библиотек. */
export class Fx {
  layer = new Container();
  private g = new Graphics();
  private parts: Particle[] = [];
  private floaters: Floater[] = [];
  private shakeAmp = 0;
  shakeX = 0;
  shakeY = 0;

  constructor() {
    this.layer.addChild(this.g);
  }

  burst(x: number, y: number, n: number, color: number, speed = 400, size = 6, gravity = 1400) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life: 0, max: 300 + Math.random() * 400, size: size * (0.5 + Math.random()), color, gravity });
    }
  }

  text(x: number, y: number, s: string, color: number, size = 30) {
    const t = label(s, size, color, { stroke: Math.max(4, size / 6) });
    t.position.set(x, y);
    this.layer.addChild(t);
    this.floaters.push({ t, life: 0, max: 900, vy: -90 });
  }

  private rings: Array<{ x: number; y: number; r: number; life: number; max: number; color: number }> = [];

  ring(x: number, y: number, r: number, color = 0xffd54d) {
    this.rings.push({ x, y, r, life: 0, max: 380, color });
  }

  shake(amount: number) {
    this.shakeAmp = Math.max(this.shakeAmp, amount);
  }

  update(dtMs: number) {
    const dt = dtMs / 1000;
    const g = this.g;
    g.clear();
    for (const p of this.parts) {
      p.life += dtMs;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - p.life / p.max;
      if (k > 0) {
        const sz = Math.max(3, Math.round((p.size * k) / 3) * 3);
        g.rect(Math.round(p.x / 3) * 3 - sz / 2, Math.round(p.y / 3) * 3 - sz / 2, sz, sz).fill(p.color);
      }
    }
    this.parts = this.parts.filter((p) => p.life < p.max);

    for (const r of this.rings) {
      r.life += dtMs;
      const k = Math.min(1, r.life / r.max);
      // кольцо из «пикселей»
      const rr = r.r * (0.2 + 0.8 * Math.sqrt(k));
      const n = Math.max(12, Math.floor(rr / 5));
      const sz = Math.max(3, Math.round((12 * (1 - k)) / 3) * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.rect(Math.round((r.x + Math.cos(a) * rr) / 3) * 3 - sz / 2, Math.round((r.y + Math.sin(a) * rr) / 3) * 3 - sz / 2, sz, sz).fill({ color: r.color, alpha: 1 - k });
      }
    }
    this.rings = this.rings.filter((r) => r.life < r.max);

    for (const f of this.floaters) {
      f.life += dtMs;
      f.t.y += f.vy * dt;
      const k = f.life / f.max;
      f.t.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      f.t.scale.set(k < 0.1 ? 0.5 + k * 6 : 1.1 - Math.min(0.1, k * 0.1));
    }
    for (const f of this.floaters.filter((f) => f.life >= f.max)) {
      this.layer.removeChild(f.t);
      f.t.destroy();
    }
    this.floaters = this.floaters.filter((f) => f.life < f.max);

    this.shakeAmp *= Math.exp(-dt * 12);
    if (this.shakeAmp < 0.3) this.shakeAmp = 0;
    this.shakeX = (Math.random() * 2 - 1) * this.shakeAmp;
    this.shakeY = (Math.random() * 2 - 1) * this.shakeAmp;
  }
}
