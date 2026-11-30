import { Graphics } from 'pixi.js';
import { GROUND_Y, H, W } from '../config';
import { StrKey } from '../i18n';

export interface ArenaDef {
  id: 'city' | 'ice' | 'dark' | 'moon' | 'mirror' | 'wing' | 'volcano' | 'circus' | 'factory' | 'water' | 'magnet' | 'casino' | 'sewer' | 'beach' | 'farm';
  name: StrKey;
  desc: StrKey;
  gravityMult: number;
  jumpMult: number;
  ice: boolean;
  dark: boolean;
  mirror: boolean;
  accent: number;
  /** пол только между этими x (за краем — падение); нет — пол везде и стены */
  edges?: [number, number];
  /** боевые правила арены */
  mods: ArenaMods;
}

/** Особые правила боя на арене (всё — множители, 1 = как обычно) */
export interface ArenaMods {
  /** >1 — замах и восстановление удара дольше */
  attackSlow?: number;
  /** множитель урона ударов */
  damage?: number;
  /** множитель отбрасывания */
  knockback?: number;
  /** подбросить вверх при попадании (скорость, px/с) */
  launch?: number;
  /** доля урона, отражённая обратно в атакующего */
  reflect?: number;
  /** во сколько раз чаще падают предметы */
  itemRate?: number;
  /** оттенок бойцов (лёд — синеватый) */
  tint?: number;
  /** множитель скорости ходьбы (вода) */
  speedMult?: number;
  /** упругость пола: доля скорости, с которой отскакиваешь (батут) */
  bounce?: number;
  /** пол-конвейер: скорость, px/с (направление меняется) */
  conveyor?: number;
  /** бойцов тянет друг к другу, px/с */
  magnet?: number;
  /** каждый удар — случайный множитель урона */
  luck?: boolean;
  /** из пола бьют лавовые гейзеры */
  geysers?: boolean;
  /** ядовитая вонь: HP/с, которые теряют все (не ниже 1 HP) */
  drain?: number;
  /** по дороге проносятся спорткары */
  cars?: boolean;
  /** бычья ферма: лепёшки на полу и птицы с «подарками» */
  farm?: boolean;
}

/** Крыло самолёта: где кончается пол */
export const WING_EDGES: [number, number] = [150, 1130];

export const ARENAS: ArenaDef[] = [
  // Город: час пик — предметы падают вдвое чаще
  { id: 'city', name: 'arenaCity', desc: 'arenaCityD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xffb347, mods: { itemRate: 2 } },
  // Лёд: скользко + замёрзшие руки бьют медленнее
  { id: 'ice', name: 'arenaIce', desc: 'arenaIceD', gravityMult: 1, jumpMult: 1, ice: true, dark: false, mirror: false, accent: 0x9be7ff, mods: { attackSlow: 2.4, tint: 0xc8e8ff } },
  // Темнота: удары из темноты больнее
  { id: 'dark', name: 'arenaDark', desc: 'arenaDarkD', gravityMult: 1, jumpMult: 1, ice: false, dark: true, mirror: false, accent: 0xb388ff, mods: { damage: 1.25 } },
  // Луна: низкая гравитация, удары отбрасывают далеко и подбрасывают
  { id: 'moon', name: 'arenaMoon', desc: 'arenaMoonD', gravityMult: 0.4, jumpMult: 0.78, ice: false, dark: false, mirror: false, accent: 0xd0d0ff, mods: { knockback: 1.5, launch: 380 } },
  // Зеркало: управление наоборот, часть урона отражается в атакующего
  { id: 'mirror', name: 'arenaMirror', desc: 'arenaMirrorD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: true, accent: 0xff4dd2, mods: { reflect: 0.25 } },
  // Крыло: можно сбросить врага, удары отбрасывают сильнее
  { id: 'wing', name: 'arenaWing', desc: 'arenaWingD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0x7fd3ff, edges: WING_EDGES, mods: { knockback: 1.3 } },
  // Вулкан: из пола бьют лавовые гейзеры (место подсвечивается заранее)
  { id: 'volcano', name: 'arenaVolcano', desc: 'arenaVolcanoD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xff6a1f, mods: { geysers: true } },
  // Цирк: пол-батут — всё отскакивает, прыжки выше
  { id: 'circus', name: 'arenaCircus', desc: 'arenaCircusD', gravityMult: 1, jumpMult: 1.15, ice: false, dark: false, mirror: false, accent: 0xff4d6d, mods: { bounce: 0.72 } },
  // Завод: конвейер тащит, направление меняется
  { id: 'factory', name: 'arenaFactory', desc: 'arenaFactoryD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xffc21a, mods: { conveyor: 130 } },
  // Глубина: под водой всё медленно и плавно, удары вязнут
  { id: 'water', name: 'arenaWater', desc: 'arenaWaterD', gravityMult: 0.5, jumpMult: 0.85, ice: false, dark: false, mirror: false, accent: 0x4dd2ff, mods: { speedMult: 0.7, knockback: 0.7, attackSlow: 1.8, tint: 0xc4e0ff } },
  // Магнит: бойцов тянет друг к другу
  { id: 'magnet', name: 'arenaMagnet', desc: 'arenaMagnetD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0x7af0ff, mods: { magnet: 85 } },
  // Казино: каждый удар — лотерея
  // Неон-пляж: закат, пальмы, по дороге проносятся спорткары — прыгай!
  { id: 'beach', name: 'arenaBeach', desc: 'arenaBeachD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xff4fb8, mods: { cars: true } },
  // Бычья ферма: лепёшки (скользко) и птицы с «подарками» — прикол над названием bullSHIFT
  { id: 'farm', name: 'arenaFarm', desc: 'arenaFarmD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xc9813a, mods: { farm: true } },
  // Канализация: ядовитая вонь — у всех потихоньку уходят жизни
  { id: 'sewer', name: 'arenaSewer', desc: 'arenaSewerD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0x8fdc4a, mods: { drain: 1.2, tint: 0xd8f5c8 } },
  { id: 'casino', name: 'arenaCasino', desc: 'arenaCasinoD', gravityMult: 1, jumpMult: 1, ice: false, dark: false, mirror: false, accent: 0xffd700, mods: { luck: true } },
];

const q = (v: number) => Math.round(v / 3) * 3;

function lerpColor(a: number, b: number, k: number) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k);
}

/**
 * Область, на которую рисуется фон: сцена 1280×720 плюс запас по краям, чтобы фон
 * заполнял окно любых пропорций (вместо чёрных полос). Размеры кратны игровому пикселю (3 px).
 */
export const BG = { x0: -660, y0: -600, x1: W + 661, y1: H + 600 };

function sky(g: Graphics, top: number, bottom: number) {
  // над сценой — цвет верха неба, дальше градиент до земли, как и раньше
  g.rect(BG.x0, BG.y0, BG.x1 - BG.x0, -BG.y0).fill(top);
  const bands = 24;
  const bh = GROUND_Y / bands;
  for (let i = 0; i < bands; i++) g.rect(BG.x0, i * bh, BG.x1 - BG.x0, bh + 1).fill(lerpColor(top, bottom, i / (bands - 1)));
}

/** Пол до нижнего края фона */
function floor(g: Graphics, color: number, edge: number) {
  g.rect(BG.x0, GROUND_Y, BG.x1 - BG.x0, BG.y1 - GROUND_Y).fill(color);
  g.rect(BG.x0, GROUND_Y, BG.x1 - BG.x0, 6).fill(edge);
}

/** Детерминированный рандом, чтобы декор не прыгал при перерисовке */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawArena(g: Graphics, a: ArenaDef) {
  g.clear();
  const r = rng(a.id.length * 977 + 13);
  const { x0, x1, y0 } = BG;
  const bgW = x1 - x0;
  switch (a.id) {
    case 'city': {
      sky(g, 0x2b1a4a, 0xff7b54);
      g.circle(W * 0.72, 300, 90).fill({ color: 0xffd36e, alpha: 0.9 });
      for (let layer = 0; layer < 2; layer++) {
        let x = x0;
        const col = layer === 0 ? 0x4a2c5e : 0x2a1838;
        while (x < x1) {
          // всё кратно игровому пикселю (3 px) — без полутонов после пикселизации
          const bw = q(60 + r() * 90);
          const bh = q((layer === 0 ? 200 : 120) + r() * (layer === 0 ? 220 : 160));
          g.rect(x, GROUND_Y - bh, bw, bh).fill(col);
          if (layer === 1) {
            for (let wy = GROUND_Y - bh + 15; wy < GROUND_Y - 20; wy += 27) {
              for (let wx = x + 9; wx < x + bw - 14; wx += 21) {
                if (r() > 0.55) g.rect(wx, wy, 9, 12).fill({ color: 0xffe9a8, alpha: 0.75 });
              }
            }
          }
          x += bw + q(6 + r() * 20);
        }
      }
      floor(g, 0x2e2e36, 0x55556a);
      for (let x = x0 + 30; x < x1; x += 120) g.rect(x, GROUND_Y + 40, 60, 8).fill(0xe8c547);
      break;
    }
    case 'ice': {
      sky(g, 0x5ec8f2, 0xe8fbff);
      // горы повторяются влево и вправо
      const base = [[0, 330], [160, 200], [330, 360], [520, 170], [700, 340], [880, 220], [1060, 330]];
      const peaks: number[][] = [];
      for (const off of [-W, 0, W]) for (const [x, y] of base) peaks.push([x + off, y]);
      peaks.push([2 * W, 330]);
      const pts: number[] = [x0, GROUND_Y, x0, 300];
      for (const [x, y] of peaks) pts.push(x, y);
      pts.push(x1, 300, x1, GROUND_Y);
      g.poly(pts, true).fill(0xb6d9ea);
      for (const [x, y] of peaks) g.poly([x - 40, y + 50, x, y, x + 40, y + 50], true).fill(0xffffff);
      floor(g, 0xbfefff, 0xffffff);
      for (let i = 0; i < 30; i++) {
        const x = x0 + r() * bgW;
        g.moveTo(x, GROUND_Y + 20 + r() * 50).lineTo(x + 50 + r() * 60, GROUND_Y + 20 + r() * 50).stroke({ width: 3, color: 0xffffff, alpha: 0.8 });
      }
      break;
    }
    case 'dark': {
      sky(g, 0x07070f, 0x1d1530);
      for (let x = 110 - 215 * 4; x < x1; x += 215) {
        g.rect(x, GROUND_Y - 260, 8, 260).fill(0x2a2a3a);
        g.rect(x - 16, GROUND_Y - 266, 40, 10).fill(0x2a2a3a);
        g.circle(x + 4, GROUND_Y - 250, 6).fill(0x55536b);
      }
      floor(g, 0x1a1a22, 0x3a3a4a);
      break;
    }
    case 'moon': {
      sky(g, 0x02020c, 0x14143a);
      for (let i = 0; i < 420; i++) g.circle(x0 + r() * bgW, y0 + r() * (GROUND_Y - y0), r() * 1.8 + 0.4).fill({ color: 0xffffff, alpha: 0.4 + r() * 0.6 });
      g.circle(1020, 150, 70).fill(0x2f6fd8);
      g.ellipse(995, 130, 30, 18).fill(0x4caf50);
      g.ellipse(1050, 175, 22, 14).fill(0x4caf50);
      floor(g, 0x8a8a99, 0xb0b0c0);
      for (let i = 0; i < 30; i++) g.ellipse(x0 + r() * bgW, GROUND_Y + 25 + r() * 200, 20 + r() * 30, 6 + r() * 5).fill(0x6f6f80);
      break;
    }
    case 'wing': {
      // небо и облака сверху и снизу — мы высоко
      g.rect(x0, y0, bgW, BG.y1 - y0).fill(0xbfe8ff);
      const bands = 30;
      const top = y0;
      const span = BG.y1 - y0;
      for (let i = 0; i < bands; i++) {
        const k = i / (bands - 1);
        // сверху густо-синее, к горизонту светлее, ниже снова голубое
        const c = k < 0.55 ? lerpColor(0x2f7fe0, 0xbfe8ff, k / 0.55) : lerpColor(0xbfe8ff, 0x8fcfff, (k - 0.55) / 0.45);
        g.rect(x0, q(top + (span * i) / bands), bgW, q(span / bands) + 3).fill(c);
      }
      const cloud = (cx: number, cy: number, sc: number, a: number) => {
        for (const [dx, dy, w, h] of [[-60, 0, 120, 24], [-36, -18, 72, 21], [-10, -30, 48, 18], [24, -12, 60, 21]]) {
          g.rect(q(cx + dx * sc), q(cy + dy * sc), q(w * sc), q(h * sc)).fill({ color: 0xffffff, alpha: a });
        }
        g.rect(q(cx - 60 * sc), q(cy + 21 * sc), q(120 * sc), q(3 * sc) + 3).fill({ color: 0xa8d4f0, alpha: a });
      };
      for (let i = 0; i < 14; i++) cloud(x0 + r() * bgW, y0 + 80 + r() * 520, 0.6 + r() * 0.8, 0.55 + r() * 0.35);
      for (let i = 0; i < 18; i++) cloud(x0 + r() * bgW, GROUND_Y + 150 + r() * 450, 1 + r(), 0.8);
      // самолёт сзади: киль, фюзеляж, стабилизаторы
      const cx = W / 2;
      g.poly([cx - 15, GROUND_Y - 6, cx - 9, GROUND_Y - 189, cx + 9, GROUND_Y - 189, cx + 15, GROUND_Y - 6], true).fill(0xe8edf5);
      g.rect(cx - 9, GROUND_Y - 189, 18, 36).fill(0xff2e63);
      g.rect(cx - 9, GROUND_Y - 150, 18, 9).fill(0x2f7fe0);
      g.rect(cx - 150, GROUND_Y - 84, 300, 12).fill(0xd2d9e6);
      g.circle(cx, GROUND_Y + 45, 108).fill(0xe8edf5);
      g.circle(cx, GROUND_Y + 45, 108).stroke({ width: 6, color: 0xa9b3c6 });
      g.rect(cx - 108, GROUND_Y + 36, 216, 12).fill(0x2f7fe0);
      // двигатели под крылом
      for (const ex of [360, W - 360]) {
        g.circle(ex, GROUND_Y + 57, 42).fill(0x9aa4b8);
        g.circle(ex, GROUND_Y + 57, 30).fill(0x2b2f45);
        g.circle(ex, GROUND_Y + 57, 9).fill(0x9aa4b8);
        g.rect(ex - 12, GROUND_Y + 18, 24, 15).fill(0xb8c0d2);
      }
      // само крыло (пол): верх светлый, низ тёмный, полосы и заклёпки
      const [L, R] = WING_EDGES;
      g.poly([L - 30, GROUND_Y + 6, L, GROUND_Y, R, GROUND_Y, R + 30, GROUND_Y + 6, R + 18, GROUND_Y + 24, L - 18, GROUND_Y + 24], true).fill(0xd8dee8);
      g.rect(L - 18, GROUND_Y + 18, R - L + 36, 6).fill(0x8a93a8);
      g.rect(L, GROUND_Y, R - L, 6).fill(0xffffff);
      for (let x = L + 30; x < R - 20; x += 60) g.rect(x, GROUND_Y + 9, 3, 3).fill(0xa9b3c6);
      for (let x = L + 90; x < R - 60; x += 240) g.rect(x, GROUND_Y + 6, 60, 3).fill(0xffe14d);
      break;
    }
    case 'volcano': {
      sky(g, 0x1a0505, 0xc2361a);
      // вулкан на горизонте, лава в жерле и дым
      g.poly([200, GROUND_Y, 520, 230, 760, 230, 1080, GROUND_Y], true).fill(0x3a1a14);
      g.poly([520, 230, 560, 260, 600, 236, 660, 268, 720, 238, 760, 230], true).fill(0xff6a1f);
      g.rect(600, 236, 60, 9).fill(0xffd34d);
      for (let i = 0; i < 9; i++) g.rect(q(560 + r() * 160), q(60 + r() * 150), q(36 + r() * 60), q(18 + r() * 18)).fill({ color: 0x2a1010, alpha: 0.7 });
      for (let x = x0; x < x1; x += 240) g.poly([x, GROUND_Y, x + 60, GROUND_Y - 120 - r() * 80, x + 140, GROUND_Y], true).fill(0x24100c);
      floor(g, 0x2b1b1b, 0x5a2a1a);
      // трещины с лавой
      for (let i = 0; i < 40; i++) {
        const x = q(x0 + r() * bgW);
        const y = q(GROUND_Y + 18 + r() * 120);
        g.rect(x, y, q(24 + r() * 60), 3).fill(r() < 0.5 ? 0xff6a1f : 0xffa62e);
      }
      break;
    }
    case 'circus': {
      // купол шапито: красно-белые полосы
      for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) g.rect(x, y0, 60, GROUND_Y - y0).fill((x / 60) % 2 === 0 ? 0xd62839 : 0xf4ecd8);
      for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) g.poly([x, 60, x + 60, 60, x + 30, 96], true).fill(0xffd34d);
      g.rect(x0, 54, bgW, 9).fill(0x8a1020);
      // прожекторы и трибуны
      g.poly([200, y0, 260, y0, 520, GROUND_Y, 380, GROUND_Y], true).fill({ color: 0xffffff, alpha: 0.12 });
      g.poly([1020, y0, 1080, y0, 900, GROUND_Y, 760, GROUND_Y], true).fill({ color: 0xffffff, alpha: 0.12 });
      for (let x = x0; x < x1; x += 24) g.circle(x + 12, GROUND_Y - 30 - (Math.round(x / 24) % 2) * 9, 10).fill(0x2a1020);
      g.rect(x0, GROUND_Y - 24, bgW, 24).fill(0x3a1525);
      // батут: синий мат с жёлтым кантом
      floor(g, 0x1f4fb0, 0xffd34d);
      for (let x = x0; x < x1; x += 90) g.rect(x, GROUND_Y + 12, 45, 6).fill(0x2f6fe0);
      g.rect(x0, GROUND_Y + 60, bgW, BG.y1 - GROUND_Y - 60).fill(0x1a1020);
      break;
    }
    case 'factory': {
      sky(g, 0x1c2230, 0x3a4458);
      // трубы, шестерёнки, лампы
      for (let x = x0 + 30; x < x1; x += 180) {
        g.rect(x, y0, 24, GROUND_Y - 200 - y0).fill(0x4a5570);
        g.rect(x - 6, GROUND_Y - 210, 36, 12).fill(0x5a6684);
      }
      for (let i = 0; i < 7; i++) {
        const cx = q(x0 + 300 + i * 330 + r() * 80);
        const cy = q(140 + r() * 260);
        const rad = 36 + r() * 40;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          g.rect(q(cx + Math.cos(a) * rad) - 9, q(cy + Math.sin(a) * rad) - 9, 18, 18).fill(0x2e3648);
        }
        g.circle(cx, cy, rad).fill(0x2e3648);
        g.circle(cx, cy, rad * 0.35).fill(0x1c2230);
      }
      for (let x = x0 + 90; x < x1; x += 260) g.rect(x, 30, 30, 15).fill(0xffd34d);
      // лента конвейера
      floor(g, 0x26262e, 0x3a3a46);
      g.rect(x0, GROUND_Y + 30, bgW, 9).fill(0x15151a);
      for (let x = x0; x < x1; x += 48) g.circle(x + 24, GROUND_Y + 50, 12).fill(0x55556a);
      for (let x = x0; x < x1; x += 30) g.rect(x, GROUND_Y + 78, 15, 12).fill(Math.round(x / 30) % 2 === 0 ? 0xffc21a : 0x111111);
      break;
    }
    case 'water': {
      sky(g, 0x2f8fd0, 0x0a2a5a);
      // лучи света сверху
      for (let i = 0; i < 6; i++) {
        const x = q(x0 + 200 + i * 400 + r() * 100);
        g.poly([x, y0, x + 60, y0, x + 220, GROUND_Y, x + 120, GROUND_Y], true).fill({ color: 0xffffff, alpha: 0.06 });
      }
      // водоросли и камни
      for (let x = x0 + 20; x < x1; x += 70 + Math.floor(r() * 60)) {
        const h = 90 + r() * 200;
        for (let y = 0; y < h; y += 12) g.rect(q(x + Math.sin(y / 30) * 9), q(GROUND_Y - y - 12), 9, 12).fill(r() < 0.5 ? 0x1f8a5a : 0x2aa86a);
      }
      for (let i = 0; i < 14; i++) g.ellipse(q(x0 + r() * bgW), GROUND_Y, 30 + r() * 50, 18 + r() * 20).fill(0x3a4a5a);
      floor(g, 0xd9c08a, 0xf0dca8);
      for (let i = 0; i < 40; i++) g.rect(q(x0 + r() * bgW), q(GROUND_Y + 15 + r() * 100), 6, 3).fill(0xc2a670);
      break;
    }
    case 'magnet': {
      sky(g, 0x0a1418, 0x14303a);
      // большой подковообразный магнит на фоне
      const cx = W / 2;
      g.rect(cx - 210, 120, 90, 300).fill(0xd62839);
      g.rect(cx + 120, 120, 90, 300).fill(0x2f6fe0);
      g.rect(cx - 210, 420, 420, 90).fill(0x9aa4b8);
      g.rect(cx - 120, 330, 240, 90).fill(0x14303a);
      g.rect(cx - 210, 120, 90, 45).fill(0xe8edf5);
      g.rect(cx + 120, 120, 90, 45).fill(0xe8edf5);
      // катушки Теслы по краям
      for (const tx of [90, W - 90, -330, W + 330]) {
        g.rect(tx - 15, GROUND_Y - 300, 30, 300).fill(0x3a4a58);
        for (let y = GROUND_Y - 280; y < GROUND_Y - 20; y += 24) g.rect(tx - 24, y, 48, 9).fill(0xb87333);
        g.circle(tx, GROUND_Y - 312, 30).fill(0x9aa4b8);
      }
      floor(g, 0x2a3640, 0x7af0ff);
      for (let x = x0; x < x1; x += 120) g.rect(x, GROUND_Y + 6, 3, 90).fill(0x1a242c);
      break;
    }
    case 'casino': {
      sky(g, 0x14061e, 0x3a0f4a);
      // неоновые вывески и игровые автоматы
      for (let x = x0 + 40; x < x1; x += 300) {
        g.rect(x, 90, 180, 60).stroke({ width: 6, color: Math.round(x / 300) % 2 === 0 ? 0xff4dd2 : 0x4dffea });
        g.rect(x + 30, 114, 120, 12).fill({ color: 0xffd700, alpha: 0.8 });
      }
      for (let x = x0 + 60; x < x1; x += 150) {
        g.rect(x, GROUND_Y - 180, 90, 180).fill(0x5a1a6a);
        g.rect(x + 9, GROUND_Y - 162, 72, 45).fill(0x14061e);
        for (let k = 0; k < 3; k++) g.rect(x + 15 + k * 22, GROUND_Y - 153, 15, 27).fill([0xff2e63, 0xffd700, 0x4dffea][k]);
        g.rect(x + 87, GROUND_Y - 150, 9, 60).fill(0x9aa4b8);
        g.circle(x + 92, GROUND_Y - 156, 9).fill(0xff2e63);
      }
      // рулетка на фоне
      g.circle(W / 2, 260, 120).fill(0x1a0a10);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        g.poly([W / 2, 260, W / 2 + Math.cos(a) * 110, 260 + Math.sin(a) * 110, W / 2 + Math.cos(a + 0.39) * 110, 260 + Math.sin(a + 0.39) * 110], true).fill(k % 2 === 0 ? 0xd62839 : 0x111111);
      }
      g.circle(W / 2, 260, 30).fill(0xffd700);
      // красный ковёр с золотом
      floor(g, 0x8a1020, 0xffd700);
      for (let x = x0; x < x1; x += 60) g.rect(x + 24, GROUND_Y + 36, 12, 12).fill(0xc9a400);
      break;
    }
    case 'sewer': {
      // кирпичная стена тоннеля
      g.rect(x0, y0, bgW, GROUND_Y - y0).fill(0x1e2620);
      for (let y = Math.floor(y0 / 24) * 24, row = 0; y < GROUND_Y; y += 24, row++) {
        for (let x = Math.floor(x0 / 60) * 60 + (row % 2 ? 30 : 0); x < x1; x += 60) {
          g.rect(x + 3, y + 3, 54, 18).fill(((x + y) / 6) % 3 < 1 ? 0x34402f : 0x2b352a);
        }
      }
      // тёмные арки тоннелей
      for (let ax = x0 + 120; ax < x1; ax += 420) {
        g.rect(ax, GROUND_Y - 260, 240, 260).fill(0x0c100c);
        g.circle(ax + 120, GROUND_Y - 260, 120).fill(0x0c100c);
        g.rect(ax - 12, GROUND_Y - 270, 12, 270).fill(0x4a5440);
        g.rect(ax + 240, GROUND_Y - 270, 12, 270).fill(0x4a5440);
      }
      // ржавые трубы
      g.rect(x0, 72, bgW, 30).fill(0x6a4a2a);
      g.rect(x0, 72, bgW, 6).fill(0x8a6a3a);
      for (let x = x0 + 60; x < x1; x += 160) g.rect(x, 66, 18, 42).fill(0x4a3420);
      for (const px of [180, 640, 1100, -300, 1580]) {
        g.rect(px - 15, 102, 30, 90).fill(0x6a4a2a);
        g.rect(px - 21, 186, 42, 15).fill(0x4a3420);
      }
      // мостки (пол) и зелёный сток под ними
      floor(g, 0x4a4a42, 0x6a6a5a);
      for (let x = x0; x < x1; x += 90) g.rect(x, GROUND_Y + 6, 3, 36).fill(0x33332d);
      g.rect(x0, GROUND_Y + 42, bgW, BG.y1 - GROUND_Y - 42).fill(0x3f6a22);
      for (let i = 0; i < 60; i++) g.rect(q(x0 + r() * bgW), q(GROUND_Y + 54 + r() * 200), q(18 + r() * 40), 3).fill(r() < 0.5 ? 0x5a8f2e : 0x7ab83a);
      // решётки
      for (let x = x0 + 300; x < x1; x += 520) {
        g.rect(x, GROUND_Y - 120, 90, 90).fill(0x0c100c);
        for (let k = 0; k < 5; k++) g.rect(x + 6 + k * 18, GROUND_Y - 120, 6, 90).fill(0x4a5440);
      }
      break;
    }
    case 'beach': {
      // закат: фиолетовый → розовый → оранжевый
      g.rect(x0, y0, bgW, -y0).fill(0x1a0a3a);
      const bands = 26;
      const horizon = 400;
      for (let i = 0; i < bands; i++) {
        const k = i / (bands - 1);
        const c = k < 0.5 ? lerpColor(0x1a0a3a, 0xc2307a, k / 0.5) : lerpColor(0xc2307a, 0xff9a3a, (k - 0.5) / 0.5);
        g.rect(x0, q((horizon * i) / bands), bgW, q(horizon / bands) + 3).fill(c);
      }
      // солнце с полосками
      g.circle(W / 2 + 180, horizon - 30, 120).fill(0xffd34d);
      g.rect(W / 2 + 60, horizon - 150, 240, 60).fill(0xffe98a);
      for (let k = 0; k < 6; k++) g.rect(W / 2 + 60, q(horizon - 70 + k * 15), 240, 3 + k).fill(lerpColor(0xc2307a, 0xff9a3a, 0.6));
      // океан с отражением солнца
      g.rect(x0, horizon, bgW, GROUND_Y - horizon).fill(0x2a1a6a);
      for (let y = horizon + 6; y < GROUND_Y - 90; y += 12) {
        g.rect(q(W / 2 + 120 - (y - horizon) * 0.3), y, q(120 + (y - horizon) * 0.6), 3).fill({ color: 0xff9a3a, alpha: 0.55 });
        for (let i = 0; i < 6; i++) g.rect(q(x0 + r() * bgW), y + 3, q(30 + r() * 60), 3).fill({ color: 0x4a3aa0, alpha: 0.6 });
      }
      // город на горизонте: небоскрёбы с неоновыми контурами
      for (let x = x0, i = 0; x < x1; i++) {
        const bw = q(40 + r() * 70);
        const bh = q(40 + r() * 120);
        if (x < W / 2 + 20 || x > W / 2 + 360) {
          g.rect(x, horizon - bh, bw, bh).fill(0x24104a);
          if (r() < 0.5) g.rect(x, horizon - bh, bw, 3).fill(i % 2 ? 0x4dffea : 0xff4fb8);
        }
        x += bw + q(6 + r() * 30);
      }
      // песок и пальмы
      g.rect(x0, GROUND_Y - 90, bgW, 90).fill(0xe8b07a);
      g.rect(x0, GROUND_Y - 90, bgW, 6).fill(0xf6d0a0);
      const palm = (px: number, h: number, lean: number) => {
        let x = px;
        for (let y = 0; y < h; y += 9) {
          x += lean * (y / h) * 3;
          g.rect(q(x), q(GROUND_Y - 60 - y), 15, 12).fill(y % 18 === 0 ? 0x3a1a2a : 0x2a1020);
        }
        const tx = q(x + 6), ty = q(GROUND_Y - 60 - h);
        for (const [dx, dy] of [[-1, -0.25], [-0.8, 0.35], [1, -0.25], [0.8, 0.35], [0.3, -0.7], [-0.3, -0.7]]) {
          for (let k = 1; k <= 7; k++) {
            const droop = k * k * 0.9;
            g.rect(q(tx + dx * k * 14), q(ty + dy * k * 12 + droop), 15, 9).fill(0x1a0a2a);
          }
        }
        g.rect(tx - 6, ty + 3, 9, 9).fill(0x3a1a2a);
        g.rect(tx + 6, ty + 6, 9, 9).fill(0x3a1a2a);
      };
      for (let px = x0 + 40; px < x1; px += 170 + Math.floor(r() * 120)) palm(px, 180 + r() * 150, r() < 0.5 ? -1 : 1);
      // дорога-набережная с неоновым бортиком
      floor(g, 0x2a2238, 0xff4fb8);
      g.rect(x0, GROUND_Y + 6, bgW, 3).fill(0x4dffea);
      for (let x = x0; x < x1; x += 120) g.rect(x + 30, GROUND_Y + 45, 60, 6).fill(0xffd34d);
      break;
    }
    case 'farm': {
      sky(g, 0x4aa8ff, 0xcfeeff);
      g.circle(1040, 120, 54).fill(0xfff2a0);
      // холмы
      for (let x = x0; x < x1; x += 360) g.ellipse(x + 180, GROUND_Y - 40, 300, 150).fill(0x6fbf4a);
      for (let x = x0 + 180; x < x1; x += 420) g.ellipse(x + 210, GROUND_Y - 10, 320, 110).fill(0x5aa83a);
      // красный амбар
      const bx = 820;
      g.rect(bx, GROUND_Y - 260, 300, 260).fill(0xb8322a);
      g.poly([bx - 21, GROUND_Y - 255, bx + 150, GROUND_Y - 360, bx + 321, GROUND_Y - 255], true).fill(0x8a1f1a);
      g.rect(bx + 105, GROUND_Y - 150, 90, 150).fill(0x5a1510);
      g.rect(bx + 105, GROUND_Y - 150, 90, 9).fill(0xf4ecd8);
      g.poly([bx + 105, GROUND_Y - 141, bx + 195, GROUND_Y, bx + 186, GROUND_Y, bx + 105, GROUND_Y - 132], true).fill(0xf4ecd8);
      g.poly([bx + 195, GROUND_Y - 141, bx + 105, GROUND_Y, bx + 114, GROUND_Y, bx + 195, GROUND_Y - 132], true).fill(0xf4ecd8);
      g.rect(bx + 120, GROUND_Y - 240, 60, 45).fill(0xf4ecd8);
      g.rect(bx + 129, GROUND_Y - 231, 42, 27).fill(0x2a1a10);
      // огромный бык на пастбище
      const ox = 260;
      const oy = GROUND_Y - 120;
      g.rect(ox, oy - 90, 210, 96).fill(0x6b3a22);
      g.rect(ox + 15, oy + 6, 24, 45).fill(0x4a2818);
      g.rect(ox + 165, oy + 6, 24, 45).fill(0x4a2818);
      g.rect(ox + 180, oy - 120, 90, 81).fill(0x6b3a22);
      g.rect(ox + 237, oy - 75, 48, 36).fill(0xe8a0a0);
      g.rect(ox + 252, oy - 63, 6, 6).fill(0x2a1010);
      g.rect(ox + 267, oy - 63, 6, 6).fill(0x2a1010);
      g.rect(ox + 255, oy - 42, 15, 9).fill(0xffd34d);
      g.rect(ox + 201, oy - 102, 12, 12).fill(0x111111);
      g.poly([ox + 186, oy - 120, ox + 168, oy - 165, ox + 198, oy - 120], true).fill(0xfff3c4);
      g.poly([ox + 252, oy - 120, ox + 282, oy - 165, ox + 264, oy - 120], true).fill(0xfff3c4);
      g.rect(ox - 15, oy - 78, 18, 9).fill(0x4a2818);
      // забор и тюки сена
      for (let x = x0; x < x1; x += 90) g.rect(x, GROUND_Y - 66, 12, 66).fill(0xd9b98a);
      g.rect(x0, GROUND_Y - 54, bgW, 9).fill(0xc9a870);
      g.rect(x0, GROUND_Y - 27, bgW, 9).fill(0xc9a870);
      for (const hx of [-240, 60, 1180, 1500]) {
        g.rect(hx, GROUND_Y - 54, 84, 54).fill(0xe8c547);
        for (let k = 0; k < 4; k++) g.rect(hx + 6, GROUND_Y - 48 + k * 12, 72, 3).fill(0xc9a020);
      }
      // земля с соломой
      floor(g, 0x7a5230, 0x9a6a3a);
      for (let i = 0; i < 70; i++) g.rect(q(x0 + r() * bgW), q(GROUND_Y + 12 + r() * 160), q(9 + r() * 15), 3).fill(r() < 0.5 ? 0xe8c547 : 0x5a3a20);
      break;
    }
    case 'mirror': {
      const c1 = 0x2a0f3d;
      const c2 = 0x123a4a;
      const sz = 80;
      // шахматка с тем же рисунком внутри сцены, продолжается за края
      for (let y = Math.floor(y0 / sz) * sz; y < GROUND_Y; y += sz) {
        for (let x = Math.floor(x0 / sz) * sz; x < x1; x += sz) {
          const odd = (Math.round(x / sz) + Math.round(y / sz)) % 2 !== 0;
          g.rect(x, y, sz, Math.min(sz, GROUND_Y - y)).fill(odd ? c2 : c1);
        }
      }
      g.rect(W / 2 - 2, y0, 4, GROUND_Y - y0).fill({ color: 0xff4dd2, alpha: 0.5 });
      floor(g, 0x3d1450, 0xff4dd2);
      for (let x = x0; x < x1; x += 40) g.rect(x, GROUND_Y + 20, 20, 20).fill({ color: 0x2bd9ff, alpha: 0.25 });
      break;
    }
  }
}
