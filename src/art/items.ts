import { Texture } from 'pixi.js';
import { PAL, PixelCanvas } from './pixel';

export type ItemArtKind = 'medkit' | 'damage' | 'speed' | 'dynamite' | 'mine' | 'poison' | 'sticky';

function box(c: PixelCanvas, fill: number, shade: number) {
  c.rect(1, 1, 14, 14, fill);
  c.rect(1, 13, 14, 2, shade);
  c.rect(14, 1, 1, 14, shade);
  c.rect(2, 2, 2, 1, PAL.white); // блик
}

function kit(c: PixelCanvas, body: number, shade: number, cross: number) {
  c.rect(6, 1, 4, 1, PAL.gray);
  c.rect(5, 2, 1, 2, PAL.gray);
  c.rect(10, 2, 1, 2, PAL.gray);
  c.rect(1, 3, 14, 11, body);
  c.rect(1, 12, 14, 2, shade);
  c.rect(7, 5, 2, 7, cross);
  c.rect(4, 7, 8, 2, cross);
}

function drawItem(kind: ItemArtKind, frame: number): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  switch (kind) {
    case 'medkit':
      kit(c, PAL.white, PAL.whiteShade, 0xff2e4a);
      break;
    case 'poison':
      // почти как аптечка — подстава
      kit(c, 0xeefff0, 0xa3d6b0, 0x5fc24a);
      break;
    case 'damage': {
      box(c, 0xd61f3c, 0x8c0f26);
      c.rect(7, 3, 2, 10, PAL.yellow);
      c.rect(3, 7, 10, 2, PAL.yellow);
      for (const [x, y] of [[5, 5], [10, 5], [5, 10], [10, 10], [4, 4], [11, 4], [4, 11], [11, 11]]) c.set(x, y, PAL.yellow);
      c.rect(7, 7, 2, 2, frame ? PAL.white : PAL.yellowShade);
      break;
    }
    case 'speed':
      box(c, PAL.yellow, PAL.yellowShade);
      c.line(9, 3, 5, 8, PAL.dark, 2);
      c.line(5, 8, 10, 8, PAL.dark, 1);
      c.line(10, 8, 6, 13, PAL.dark, 2);
      break;
    case 'dynamite':
      for (const x of [3, 7, 11]) {
        c.rect(x, 6, 3, 9, 0xd32f2f);
        c.rect(x + 2, 6, 1, 9, 0x8e1b1b);
      }
      c.rect(2, 9, 13, 2, 0x5a3a1a);
      c.line(8, 5, 10, 2, PAL.dark);
      if (frame) {
        c.set(11, 1, PAL.yellow);
        c.set(12, 1, 0xff8c1a);
        c.set(11, 0, 0xff8c1a);
        c.set(10, 1, 0xff8c1a);
      } else {
        c.set(11, 1, PAL.white);
        c.set(12, 0, PAL.yellow);
      }
      break;
    case 'mine':
      c.rect(1, 12, 14, 3, 0x2a2d33);
      c.rect(2, 11, 12, 1, 0x6a707a);
      c.rect(3, 10, 10, 1, 0x6a707a);
      c.rect(4, 9, 8, 1, 0x6a707a);
      c.rect(5, 8, 6, 1, 0x6a707a);
      c.set(5, 9, 0xa6adb8);
      c.set(6, 8, 0xa6adb8);
      for (const x of [4, 8, 11]) c.rect(x, x === 8 ? 5 : 6, 1, x === 8 ? 3 : 2, 0x2a2d33);
      c.rect(7, 10, 2, 1, frame ? 0xff2020 : 0x661111);
      break;
    case 'sticky':
      c.rect(1, 2, 14, 13, 0x9a9ab0);
      c.rect(1, 1, 14, 11, 0xe6e6f2);
      c.rect(2, 2, 2, 1, PAL.white);
      c.rect(7, 3, 2, 1, PAL.dark);
      c.rect(6, 4, 4, 1, PAL.dark);
      c.rect(5, 5, 6, 1, PAL.dark);
      c.rect(4, 6, 8, 1, PAL.dark);
      c.rect(6, 7, 4, 3, PAL.dark);
      break;
  }
  c.outline(PAL.outline);
  return c;
}

function drawChute(): PixelCanvas {
  const c = new PixelCanvas(26, 16);
  const rows: Array<[number, number]> = [[8, 17], [5, 20], [3, 22], [2, 23], [2, 23]];
  rows.forEach(([x0, x1], y) => {
    for (let x = x0; x <= x1; x++) c.set(x, y + 1, Math.floor((x - 1) / 4) % 2 === 0 ? PAL.white : 0xff8fc8);
  });
  c.rect(2, 5, 22, 1, PAL.whiteShade);
  c.line(3, 6, 10, 15, PAL.gray);
  c.line(22, 6, 15, 15, PAL.gray);
  c.line(12, 6, 12, 15, PAL.gray);
  c.line(13, 6, 13, 15, PAL.gray);
  c.outline(PAL.outline);
  return c;
}

const cache = new Map<string, Texture>();
const canvases = new Map<string, PixelCanvas>();

export function itemCanvas(kind: ItemArtKind, frame = 0) {
  const key = `${kind}:${frame}`;
  let cv = canvases.get(key);
  if (!cv) {
    cv = drawItem(kind, frame);
    canvases.set(key, cv);
  }
  return cv;
}

/** frame: 0/1 — мигание (искра динамита, лампочка мины) */
export function itemTexture(kind: ItemArtKind, frame = 0): Texture {
  const key = `${kind}:${frame}`;
  let t = cache.get(key);
  if (!t) {
    t = itemCanvas(kind, frame).toTexture();
    cache.set(key, t);
  }
  return t;
}

let chute: Texture | null = null;
let chuteCanvas: PixelCanvas | null = null;
export function chuteTexture() {
  if (!chute) {
    chuteCanvas = drawChute();
    chute = chuteCanvas.toTexture();
  }
  return chute;
}
export function chuteCanvasArt() {
  chuteTexture();
  return chuteCanvas!;
}
