import { CanvasSource, Texture } from 'pixi.js';

/** Размер «игрового пикселя» на экране (в логических пикселях 1280×720). */
export const PIX = 3;

/**
 * Крошечный холст для пиксель-арта: рисуем примитивами по пикселям,
 * потом автоматически обводим тёмным контуром и превращаем в Pixi-текстуру
 * с фильтрацией nearest (без размытия).
 */
export class PixelCanvas {
  readonly px: Int32Array;

  constructor(public readonly w: number, public readonly h: number) {
    this.px = new Int32Array(w * h).fill(-1);
  }

  set(x: number, y: number, c: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }

  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.px[y * this.w + x];
  }

  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }

  disc(cx: number, cy: number, r: number, c: number) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.6) this.set(cx + dx, cy + dy, c);
    }
    return this;
  }

  /** Линия Брезенхэма, t — толщина кисти */
  line(x0: number, y0: number, x1: number, y1: number, c: number, t = 1) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const o = Math.floor((t - 1) / 2);
    for (;;) {
      this.rect(x0 - o, y0 - o, t, t, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  /** Заменить один цвет другим (например, для вариантов спрайта) */
  swap(from: number, to: number) {
    for (let i = 0; i < this.px.length; i++) if (this.px[i] === from) this.px[i] = to;
    return this;
  }

  /** Тёмный контур в 1 пиксель вокруг всего непрозрачного — главный приём стиля. */
  outline(c: number) {
    const src = this.px.slice();
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : src[y * this.w + x]);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x] !== -1) continue;
        if (at(x - 1, y) !== -1 || at(x + 1, y) !== -1 || at(x, y - 1) !== -1 || at(x, y + 1) !== -1) this.px[y * this.w + x] = c;
      }
    }
    return this;
  }

  /** Силуэт одним цветом (белая вспышка при попадании) */
  silhouette(c: number) {
    const out = new PixelCanvas(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) if (this.px[i] !== -1) out.px[i] = c;
    return out;
  }

  clone() {
    const out = new PixelCanvas(this.w, this.h);
    out.px.set(this.px);
    return out;
  }

  toCanvas(scale = 1) {
    const cv = document.createElement('canvas');
    cv.width = this.w * scale;
    cv.height = this.h * scale;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (c === -1) continue;
      img.data[i * 4] = (c >> 16) & 255;
      img.data[i * 4 + 1] = (c >> 8) & 255;
      img.data[i * 4 + 2] = c & 255;
      img.data[i * 4 + 3] = 255;
    }
    if (scale === 1) {
      ctx.putImageData(img, 0, 0);
    } else {
      const tmp = document.createElement('canvas');
      tmp.width = this.w;
      tmp.height = this.h;
      tmp.getContext('2d')!.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tmp, 0, 0, cv.width, cv.height);
    }
    return cv;
  }

  toTexture() {
    return new Texture({ source: new CanvasSource({ resource: this.toCanvas(), scaleMode: 'nearest' }) });
  }
}

/** Общая палитра в духе «тёмного мира»: глубокий синий контур, насыщенные цвета. */
export const PAL = {
  outline: 0x0c0a1f,
  white: 0xf4f1ff,
  whiteShade: 0xa9a6d6,
  dark: 0x221d3f,
  red: 0xff2e63,
  redShade: 0xa3123d,
  yellow: 0xffe14d,
  yellowShade: 0xc99a1a,
  green: 0x5fe39a,
  greenShade: 0x2a9b6b,
  gray: 0x7a7f9a,
  grayShade: 0x4a4e6a,
};
