import { Texture } from 'pixi.js';
import { StrKey } from '../i18n';
import { PAL, PixelCanvas } from './pixel';

/**
 * Процедурные спрайты бойцов. Каждая поза собирается из частей (ноги, туловище, голова, руки)
 * в пиксельной сетке, затем обводится контуром. Скин = набор частей + палитра.
 */

export const FRAME_W = 64;
export const FRAME_H = 60;
/** Точка «между ступнями» внутри кадра */
export const ORIGIN_X = 24;
export const ORIGIN_Y = 59;

export type Pose =
  | 'idle0' | 'idle1' | 'walk0' | 'walk1' | 'jump' | 'crouch'
  | 'punchHigh' | 'punchHigh2' | 'punchMid' | 'punchMid2' | 'crouchPunch'
  | 'windup' | 'power' | 'block' | 'hurt'
  | 'kickWindup' | 'kickMid' | 'roundhouse' | 'sweep' | 'airKick';

export const POSES: Pose[] = [
  'idle0', 'idle1', 'walk0', 'walk1', 'jump', 'crouch',
  'punchHigh', 'punchHigh2', 'punchMid', 'punchMid2', 'crouchPunch',
  'windup', 'power', 'block', 'hurt',
  'kickWindup', 'kickMid', 'roundhouse', 'sweep', 'airKick',
];

type Legs = 'stand' | 'walkA' | 'walkB' | 'air' | 'crouch' | 'lunge' | 'wide';

interface PoseDef {
  front: [number, number];
  back: [number, number];
  legs: Legs;
  dy?: number;
  bodyDx?: number;
  headDx?: number;
  hurt?: boolean;
  hitFist?: 'front' | 'back';
  /** удар ногой: куда вытянута передняя ступня */
  kick?: [number, number];
}

const POSE_DEFS: Record<Pose, PoseDef> = {
  idle0: { front: [10, -35], back: [6, -31], legs: 'stand' },
  idle1: { front: [10, -34], back: [6, -30], legs: 'stand', dy: 1 },
  walk0: { front: [10, -35], back: [6, -31], legs: 'walkA' },
  walk1: { front: [10, -34], back: [6, -30], legs: 'walkB', dy: 1 },
  jump: { front: [9, -39], back: [4, -35], legs: 'air' },
  crouch: { front: [9, -20], back: [5, -16], legs: 'crouch', dy: 16 },
  punchHigh: { front: [31, -38], back: [5, -31], legs: 'stand', bodyDx: 1, headDx: 1, hitFist: 'front' },
  punchHigh2: { front: [8, -33], back: [29, -37], legs: 'stand', bodyDx: 1, headDx: 1, hitFist: 'back' },
  punchMid: { front: [31, -27], back: [5, -31], legs: 'walkA', bodyDx: 1, hitFist: 'front' },
  punchMid2: { front: [8, -33], back: [29, -26], legs: 'walkA', bodyDx: 1, hitFist: 'back' },
  crouchPunch: { front: [28, -20], back: [5, -16], legs: 'crouch', dy: 16, hitFist: 'front' },
  windup: { front: [-13, -41], back: [4, -30], legs: 'wide', bodyDx: -1, headDx: -2 },
  power: { front: [36, -32], back: [-3, -28], legs: 'lunge', bodyDx: 3, headDx: 4, hitFist: 'front' },
  block: { front: [9, -42], back: [10, -34], legs: 'stand', headDx: -1 },
  hurt: { front: [12, -27], back: [-11, -37], legs: 'wide', bodyDx: -1, headDx: -3, hurt: true },
  // удары ногами
  kickWindup: { front: [10, -36], back: [5, -32], legs: 'stand', kick: [12, -24], bodyDx: -1 },
  kickMid: { front: [5, -39], back: [-2, -34], legs: 'stand', kick: [33, -27], bodyDx: -1, headDx: -1 },
  roundhouse: { front: [2, -41], back: [-7, -35], legs: 'stand', kick: [33, -45], bodyDx: -2, headDx: -2 },
  sweep: { front: [7, -22], back: [-3, -18], legs: 'crouch', dy: 16, kick: [33, -3], headDx: 1 },
  airKick: { front: [4, -41], back: [0, -37], legs: 'air', kick: [30, -13] },
};

export type SkinId = 'shifty' | 'bully' | 'jarona' | 'robo' | 'granny';

export interface Skin {
  id: SkinId;
  name: string;
  bio: StrKey;
  head: 'human' | 'bull' | 'robot';
  hairStyle: 'mohawk' | 'flame' | 'bun' | 'none';
  eyes: 'open' | 'closed' | 'glasses' | 'visor';
  torso: 'jacket' | 'overalls' | 'vest' | 'cardigan' | 'metal';
  /** цвет повязки на голове (null — без неё) */
  band: number | null;
  skin: number;
  skinShade: number;
  top: number;
  topShade: number;
  inner: number;
  pants: number;
  pantsShade: number;
  shoes: number;
  shoesShade: number;
  glove: number;
  gloveShade: number;
  hair: number;
  hairShade: number;
  /** доп. цвета: морда быка / спинка жилета / глаза робота / бусы */
  accentA: number;
  accentAShade: number;
  /** перед жилета и т.п. */
  accentB: number;
  accentBShade: number;
  /** что перекрасить, если оба игрока выбрали этого бойца */
  alt: Partial<Skin>;
}

/** Shifty: рыжий ирокез, оранжевая куртка, жёлтая майка, красные перчатки */
const SHIFTY: Skin = {
  id: 'shifty', name: 'Shifty', bio: 'bioShifty',
  head: 'human', hairStyle: 'mohawk', eyes: 'open', torso: 'jacket', band: 0x2fd4ff,
  skin: 0xffc9a3, skinShade: 0xd98a6a,
  top: 0xff8a1f, topShade: 0xb84a12, inner: 0xffe14d,
  pants: 0x3a3486, pantsShade: 0x231f57,
  shoes: PAL.white, shoesShade: PAL.whiteShade,
  glove: 0xff2e63, gloveShade: 0xa3123d,
  hair: 0xff5a2b, hairShade: 0xb02a1a,
  accentA: 0, accentAShade: 0, accentB: 0, accentBShade: 0,
  alt: { top: 0x9b4dff, topShade: 0x5e22b0, hair: 0x5fe39a, hairShade: 0x2a9b6b, glove: 0xffe14d, gloveShade: 0xc99a1a },
};

/** Bully: бурый бык, голубой комбинезон, белая майка, жёлтые перчатки, золотое кольцо в носу */
const BULLY: Skin = {
  id: 'bully', name: 'Bully', bio: 'bioBully',
  head: 'bull', hairStyle: 'none', eyes: 'open', torso: 'overalls', band: 0xff4dd2,
  skin: 0x9a5a3a, skinShade: 0x5e3222,
  top: 0x2fd4ff, topShade: 0x1a7fc4, inner: PAL.white,
  pants: 0x2fd4ff, pantsShade: 0x1a7fc4,
  shoes: 0x2b2440, shoesShade: 0x15112a,
  glove: 0xffe14d, gloveShade: 0xc99a1a,
  hair: 0x3b1f16, hairShade: 0x24120c,
  accentA: 0xffb3c8, accentAShade: 0xd9709a, accentB: 0, accentBShade: 0,
  alt: { skin: 0x2b2440, skinShade: 0x15112a, top: 0xff2e63, topShade: 0xa3123d, pants: 0xff2e63, pantsShade: 0xa3123d },
};

/** Jarona: золотые волосы пламенем, жёлтая кожа, глаза закрыты, жилет зелёный+оранжевый, голые кулаки */
const JARONA: Skin = {
  id: 'jarona', name: 'Jarona', bio: 'bioJarona',
  head: 'human', hairStyle: 'flame', eyes: 'closed', torso: 'vest', band: null,
  skin: 0xfaf08c, skinShade: 0xc9b84a,
  top: PAL.white, topShade: 0xb9b6d8, inner: PAL.white,
  pants: 0x7a5236, pantsShade: 0x4f3422,
  shoes: 0x2a2230, shoesShade: 0x15101c,
  glove: 0xfaf08c, gloveShade: 0xc9b84a,
  hair: 0xffc61a, hairShade: 0xb87400,
  accentA: 0x7bc142, accentAShade: 0x4c8424,
  accentB: 0xe8742a, accentBShade: 0xa84c16,
  alt: { accentA: 0x4d8cff, accentAShade: 0x2a52b0, accentB: 0xff4dd2, accentBShade: 0xa82a8a, pants: 0x3a3a4a, pantsShade: 0x22222e },
};

/** Robo-Tab: робот, которого собрали жать Tab, а он выбрал Shift */
const ROBO: Skin = {
  id: 'robo', name: 'Robo-Tab', bio: 'bioRobo',
  head: 'robot', hairStyle: 'none', eyes: 'visor', torso: 'metal', band: null,
  skin: 0xb8c0d8, skinShade: 0x7a82a0,
  top: 0x8a92b0, topShade: 0x5a6280, inner: 0x2b2f45,
  pants: 0x5a6080, pantsShade: 0x3a3f5a,
  shoes: 0x2b2f45, shoesShade: 0x15172a,
  glove: 0xff8c1a, gloveShade: 0xb3560a,
  hair: 0, hairShade: 0,
  accentA: 0x2fffd4, accentAShade: 0x14a88a, accentB: 0xff2e63, accentBShade: 0xa3123d,
  alt: { skin: 0xffd36e, skinShade: 0xc99a1a, top: 0xd9a62a, topShade: 0x9a6a10, accentA: 0xff2e63 },
};

/** Granny Caps: бабуля в фиолетовой кофте, пишет КАПСОМ с 1962 года */
const GRANNY: Skin = {
  id: 'granny', name: 'Granny Caps', bio: 'bioGranny',
  head: 'human', hairStyle: 'bun', eyes: 'glasses', torso: 'cardigan', band: null,
  skin: 0xffd4b8, skinShade: 0xd9967a,
  top: 0x9b4dff, topShade: 0x6224c4, inner: 0xff9fd2,
  pants: 0x5a4a6a, pantsShade: 0x3a2e48,
  shoes: 0x8a3a2a, shoesShade: 0x5a2218,
  glove: 0xff6fb5, gloveShade: 0xb83a7e,
  hair: 0xdedcf0, hairShade: 0x9a98b8,
  accentA: PAL.white, accentAShade: PAL.whiteShade, accentB: 0, accentBShade: 0,
  alt: { top: 0x3fbf6a, topShade: 0x24804a, glove: 0xffe14d, gloveShade: 0xc99a1a },
};

export const SKINS: Skin[] = [SHIFTY, BULLY, JARONA, ROBO, GRANNY];
export const SKIN_SHIFTY = SHIFTY;
export const SKIN_BULLY = BULLY;

export function getSkin(id: SkinId, alt = false): Skin {
  const base = SKINS.find((s) => s.id === id) ?? SHIFTY;
  return alt ? { ...base, ...base.alt } : base;
}

function drawFighter(skin: Skin, pose: Pose): PixelCanvas {
  const c = new PixelCanvas(FRAME_W, FRAME_H);
  const d = POSE_DEFS[pose];
  const dy = d.dy ?? 0;
  const bx = d.bodyDx ?? 0;
  const hx = d.headDx ?? 0;
  const O = (x: number, y: number): [number, number] => [ORIGIN_X + x, ORIGIN_Y + y];
  const R = (x: number, y: number, w: number, h: number, col: number) => {
    const [px, py] = O(x, y);
    c.rect(px, py, w, h, col);
  };
  const L = (x0: number, y0: number, x1: number, y1: number, col: number, t: number) => {
    const [a, b] = O(x0, y0);
    const [e, f] = O(x1, y1);
    c.line(a, b, e, f, col, t);
  };
  const P = (x: number, y: number, col: number) => {
    const [px, py] = O(x, y);
    c.set(px, py, col);
  };
  const D = (x: number, y: number, r: number, col: number) => {
    const [px, py] = O(x, y);
    c.disc(px, py, r, col);
  };

  const crouch = d.legs === 'crouch';
  const torsoTop = -30 + dy;
  const torsoBot = crouch ? -5 : -14;

  // ---------------------------------------------------------------- ноги
  const shoe = (fx: number, fy: number, back: boolean) => {
    R(fx - 2, fy - 2, 7, 2, back ? skin.shoesShade : skin.shoes);
    R(fx - 2, fy, 7, 1, skin.shoesShade);
  };
  const leg = (hipX: number, fx: number, fy: number, back: boolean) => {
    if (!back) L(hipX, torsoBot, fx, fy - 3, PAL.outline, 6);
    L(hipX, torsoBot, fx, fy - 3, back ? skin.pantsShade : skin.pants, 4);
    shoe(fx, fy - 1, back);
  };
  const feet: Record<Legs, [[number, number], [number, number]]> = {
    stand: [[-5, 0], [4, 0]],
    walkA: [[-9, 0], [7, 0]],
    walkB: [[-1, -3], [2, 0]],
    air: [[-6, -5], [5, -7]],
    crouch: [[-8, 0], [7, 0]],
    lunge: [[-12, 0], [9, 0]],
    wide: [[-8, 0], [6, 0]],
  };
  const [bf, ff] = feet[d.legs];
  if (crouch) {
    L(-4, -6, 3, -5, skin.pantsShade, 4);
    L(3, -5, bf[0] + 2, -2, skin.pantsShade, 4);
    shoe(bf[0] + 1, -1, true);
  } else {
    leg(-3 + bx, bf[0], bf[1], true);
  }

  // ---------------------------------------------------------------- задняя рука
  const shoulderY = torsoTop + 4;
  L(-3 + bx, shoulderY, d.back[0], d.back[1], skin.topShade, 3);
  R(d.back[0] - 2, d.back[1] - 2, 5, 5, skin.gloveShade);

  // ---------------------------------------------------------------- туловище
  const tw = 14;
  const tx = -7 + bx;
  const th = torsoBot - torsoTop;
  R(tx - 1, torsoTop - 1, tw + 2, th + 2, PAL.outline);
  switch (skin.torso) {
    case 'jacket':
      R(tx, torsoTop, tw, th, skin.top);
      R(tx, torsoTop, 3, th, skin.topShade);
      R(tx + 8, torsoTop + 1, 3, th - 2, skin.inner);
      R(tx + 7, torsoTop + 1, 1, th - 2, skin.topShade);
      R(tx, torsoBot - 2, tw, 2, 0x2b2440);
      P(tx + 9, torsoBot - 2, PAL.yellow);
      R(tx + 1, torsoTop - 1, 4, 2, skin.topShade);
      break;
    case 'overalls':
      R(tx, torsoTop, tw, th, skin.inner);
      R(tx, torsoTop, 3, th, PAL.whiteShade);
      R(tx, torsoTop + 6, tw, th - 6, skin.top);
      R(tx, torsoTop + 6, 3, th - 6, skin.topShade);
      R(tx + 3, torsoTop, 2, 7, skin.top);
      R(tx + 10, torsoTop, 2, 7, skin.top);
      R(tx + 5, torsoTop + 8, 5, 3, skin.topShade);
      P(tx + 4, torsoTop + 6, PAL.yellow);
      P(tx + 11, torsoTop + 6, PAL.yellow);
      break;
    case 'vest':
      // белая рубашка, жилет: спинка одного цвета, перёд другого
      R(tx, torsoTop, tw, th, skin.inner);
      R(tx, torsoTop + 1, 7, th - 3, skin.accentA);
      R(tx, torsoTop + 1, 2, th - 3, skin.accentAShade);
      R(tx + 7, torsoTop + 3, 6, th - 5, skin.accentB);
      R(tx + 12, torsoTop + 3, 1, th - 5, skin.accentBShade);
      R(tx + 8, torsoTop, 3, 3, skin.inner); // вырез с рубашкой
      R(tx + 7, torsoTop, 1, 3, skin.topShade);
      R(tx, torsoBot - 2, tw, 2, 0x2a2230); // ремень
      break;
    case 'cardigan':
      R(tx, torsoTop, tw, th, skin.top);
      R(tx, torsoTop, 3, th, skin.topShade);
      R(tx + 8, torsoTop + 1, 3, th - 3, skin.inner);
      for (let i = 0; i < 6; i++) P(tx + 6 + i, torsoTop + 1 + (i % 2), skin.accentA); // бусы
      P(tx + 7, torsoTop + 6, PAL.yellow);
      P(tx + 7, torsoTop + 10, PAL.yellow);
      R(tx - 1, torsoBot - 3, tw + 2, 3, skin.pants); // юбка
      break;
    case 'metal':
      R(tx, torsoTop, tw, th, skin.top);
      R(tx, torsoTop, 3, th, skin.topShade);
      R(tx + 5, torsoTop + 3, 7, 6, skin.inner); // панель
      P(tx + 6, torsoTop + 4, 0xff2e63);
      P(tx + 8, torsoTop + 4, PAL.yellow);
      P(tx + 10, torsoTop + 4, skin.accentA);
      R(tx + 6, torsoTop + 6, 5, 2, skin.accentAShade);
      for (const [rx, ry] of [[tx + 1, torsoTop + 1], [tx + 12, torsoTop + 1], [tx + 1, torsoBot - 2], [tx + 12, torsoBot - 2]]) P(rx, ry, skin.skin);
      break;
  }

  // ---------------------------------------------------------------- передняя нога
  if (d.kick) {
    // удар ногой: прямая нога от бедра к ступне, кроссовок «смотрит» вперёд
    const hip: [number, number] = crouch ? [2, -6] : [3 + bx, torsoBot];
    L(hip[0], hip[1], d.kick[0], d.kick[1], PAL.outline, 6);
    L(hip[0], hip[1], d.kick[0], d.kick[1], skin.pants, 4);
    R(d.kick[0] - 2, d.kick[1] - 3, 7, 5, skin.shoes);
    R(d.kick[0] - 2, d.kick[1] + 1, 7, 1, skin.shoesShade);
  } else if (crouch) {
    L(2, -6, 9, -5, PAL.outline, 6);
    L(9, -5, ff[0], -2, PAL.outline, 6);
    L(2, -6, 9, -5, skin.pants, 4);
    L(9, -5, ff[0], -2, skin.pants, 4);
    shoe(ff[0], -1, false);
  } else {
    leg(3 + bx, ff[0], ff[1], false);
  }

  // ---------------------------------------------------------------- голова
  const top = -44 + dy;
  const gx = -7 + hx;
  const xEyes = () => {
    P(gx + 9, top + 8, PAL.outline);
    P(gx + 10, top + 9, PAL.outline);
    P(gx + 9, top + 10, PAL.outline);
    R(gx + 10, top + 11, 2, 2, PAL.outline);
  };

  if (skin.head === 'human') {
    R(gx, top, 14, 13, skin.skin);
    R(gx, top, 3, 13, skin.skinShade);
    R(gx + 5, top + 13, 4, 1, skin.skinShade);

    if (skin.hairStyle === 'mohawk') {
      R(gx - 1, top - 2, 15, 5, skin.hair);
      R(gx - 2, top + 2, 6, 7, skin.hair);
      R(gx - 2, top + 5, 3, 4, skin.hairShade);
      for (const [sx, sy] of [[-1, -4], [2, -6], [5, -5], [8, -6], [11, -4]]) {
        R(gx + sx, top + sy, 2, 3, skin.hair);
        P(gx + sx, top + sy + 2, skin.hairShade);
      }
      R(gx + 9, top + 3, 5, 2, skin.hair);
    } else if (skin.hairStyle === 'flame') {
      // зачёс назад «языками пламени»
      R(gx + 3, top + 13, 9, 1, skin.skin); // вытянутый подбородок
      R(gx - 1, top - 2, 15, 5, skin.hair);
      R(gx - 2, top + 2, 5, 6, skin.hair);
      R(gx - 2, top + 5, 2, 3, skin.hairShade);
      L(gx + 12, top - 1, gx + 8, top - 7, skin.hair, 3);
      L(gx + 8, top - 2, gx + 3, top - 10, skin.hair, 3);
      L(gx + 4, top - 1, gx - 3, top - 7, skin.hair, 3);
      L(gx + 1, top + 1, gx - 5, top - 2, skin.hair, 2);
      P(gx + 2, top - 12, skin.hair);
      P(gx - 4, top - 8, skin.hair);
      P(gx + 7, top - 8, skin.hair);
      L(gx + 7, top - 2, gx + 4, top - 7, skin.hairShade, 1);
      L(gx + 3, top, gx - 1, top - 4, skin.hairShade, 1);
      R(gx + 10, top + 3, 4, 2, skin.hair); // чёлка
      R(gx + 3, top + 3, 7, 1, skin.hairShade); // линия роста волос — отделяет от лица
      R(gx + 10, top + 5, 4, 1, skin.hairShade);
      P(gx + 3, top + 4, skin.hairShade);
      R(gx + 4, top + 3, 1, 5, skin.hair); // бакенбард
      P(gx + 14, top + 8, skin.skin); // нос
      P(gx + 14, top + 9, skin.skinShade);
    } else if (skin.hairStyle === 'bun') {
      R(gx - 1, top - 2, 15, 5, skin.hair);
      R(gx - 2, top + 2, 5, 8, skin.hair);
      R(gx - 2, top + 6, 2, 4, skin.hairShade);
      D(gx - 2, top - 3, 3, skin.hair);
      P(gx - 3, top - 4, PAL.white);
      P(gx - 1, top - 2, skin.hairShade);
      R(gx + 9, top + 2, 5, 2, skin.hair);
      P(gx + 13, top + 4, skin.hair);
    }

    if (skin.band !== null) {
      R(gx - 1, top + 5, 15, 2, skin.band);
      L(gx - 2, top + 6, gx - 6, top + 8 - (pose === 'jump' ? 2 : 0), skin.band, 2);
    }

    if (d.hurt) {
      xEyes();
    } else if (skin.eyes === 'open') {
      R(gx + 9, top + 8, 1, 2, PAL.outline);
      R(gx + 12, top + 8, 1, 2, PAL.outline);
      R(gx + 9, top + 7, 2, 1, skin.hairShade);
      R(gx + 10, top + 11, 3, 1, PAL.outline);
      P(gx + 7, top + 10, 0xff8fa8);
    } else if (skin.eyes === 'closed') {
      // самодовольно закрытые глаза и ухмылка
      R(gx + 8, top + 8, 3, 1, PAL.outline);
      R(gx + 12, top + 8, 2, 1, PAL.outline);
      R(gx + 8, top + 6, 3, 1, skin.hairShade);
      R(gx + 12, top + 6, 2, 1, skin.hairShade);
      R(gx + 9, top + 11, 3, 1, PAL.outline);
      P(gx + 12, top + 10, PAL.outline);
      R(gx + 6, top + 9, 1, 3, skin.skinShade); // скула
    } else if (skin.eyes === 'glasses') {
      R(gx + 8, top + 7, 3, 3, PAL.outline);
      P(gx + 9, top + 8, 0xbfe9ff);
      R(gx + 12, top + 7, 2, 3, PAL.outline);
      P(gx + 12, top + 8, 0xbfe9ff);
      P(gx + 11, top + 7, PAL.outline);
      R(gx + 10, top + 11, 3, 1, PAL.outline);
      P(gx + 7, top + 10, 0xff8fa8);
      P(gx + 5, top + 9, skin.skinShade); // морщинка
    }
  } else if (skin.head === 'bull') {
    R(gx, top, 14, 13, skin.skin);
    R(gx, top, 3, 13, skin.skinShade);
    R(gx + 5, top + 13, 4, 1, skin.skinShade);
    L(gx + 1, top, gx - 3, top - 5, 0xfff3c4, 2);
    P(gx - 3, top - 6, 0xd8c27a);
    L(gx + 11, top, gx + 14, top - 5, 0xfff3c4, 2);
    P(gx + 15, top - 6, 0xd8c27a);
    R(gx + 4, top - 2, 5, 3, skin.hair);
    R(gx + 6, top - 3, 2, 1, skin.hair);
    R(gx - 2, top + 3, 2, 3, skin.skinShade);
    R(gx + 8, top + 6, 8, 6, skin.accentA);
    R(gx + 8, top + 11, 8, 1, skin.accentAShade);
    P(gx + 12, top + 8, PAL.outline);
    P(gx + 14, top + 8, PAL.outline);
    P(gx + 13, top + 12, PAL.yellow);
    P(gx + 12, top + 13, PAL.yellow);
    P(gx + 14, top + 13, PAL.yellow);
    P(gx + 13, top + 14, PAL.yellowShade);
    if (d.hurt) {
      P(gx + 8, top + 3, PAL.outline);
      P(gx + 9, top + 4, PAL.outline);
      P(gx + 8, top + 5, PAL.outline);
    } else {
      R(gx + 8, top + 3, 2, 2, PAL.white);
      P(gx + 9, top + 4, PAL.outline);
      R(gx + 7, top + 2, 4, 1, skin.hair);
    }
    if (skin.band !== null) R(gx + 2, top + 12, 10, 2, skin.band);
  } else {
    // робот
    R(gx, top, 14, 13, skin.skin);
    R(gx, top, 3, 13, skin.skinShade);
    R(gx + 5, top + 13, 4, 1, skin.skinShade);
    L(gx + 6, top - 1, gx + 4, top - 5, skin.skinShade, 1);
    R(gx + 3, top - 7, 3, 3, skin.accentB);
    P(gx + 3, top - 7, PAL.white);
    R(gx + 5, top + 4, 9, 5, PAL.outline); // визор
    if (d.hurt) {
      P(gx + 8, top + 5, skin.accentB);
      P(gx + 9, top + 6, skin.accentB);
      P(gx + 8, top + 7, skin.accentB);
      P(gx + 12, top + 5, skin.accentB);
      P(gx + 11, top + 6, skin.accentB);
      P(gx + 12, top + 7, skin.accentB);
    } else {
      R(gx + 8, top + 5, 2, 3, skin.accentA);
      R(gx + 11, top + 5, 2, 3, skin.accentA);
    }
    for (let i = 0; i < 3; i++) P(gx + 8 + i * 2, top + 11, skin.skinShade); // решётка рта
    P(gx + 1, top + 2, PAL.white);
    P(gx + 2, top + 10, skin.skinShade);
  }

  // ---------------------------------------------------------------- передняя рука
  L(3 + bx, shoulderY, d.front[0], d.front[1], PAL.outline, 5);
  R(d.front[0] - 3, d.front[1] - 3, 7, 7, PAL.outline);
  L(3 + bx, shoulderY, d.front[0], d.front[1], skin.top, 3);
  R(d.front[0] - 2, d.front[1] - 2, 5, 5, skin.glove);
  R(d.front[0] - 2, d.front[1] + 2, 5, 1, skin.gloveShade);
  if (d.hitFist) {
    const f = d.hitFist === 'front' ? d.front : d.back;
    P(f[0] + 1, f[1] - 1, PAL.white);
  }

  c.outline(PAL.outline);
  return c;
}

export interface FighterTextures {
  normal: Record<Pose, Texture>;
  flash: Record<Pose, Texture>;
  canvases: Record<Pose, PixelCanvas>;
}

const cache = new Map<string, FighterTextures>();

export function fighterTextures(skin: Skin): FighterTextures {
  const key = `${skin.id}:${skin.top}:${skin.skin}:${skin.accentA}:${skin.glove}`;
  let t = cache.get(key);
  if (t) return t;
  const normal = {} as Record<Pose, Texture>;
  const flash = {} as Record<Pose, Texture>;
  const canvases = {} as Record<Pose, PixelCanvas>;
  for (const p of POSES) {
    const cv = drawFighter(skin, p);
    canvases[p] = cv;
    normal[p] = cv.toTexture();
    flash[p] = cv.silhouette(0xffffff).toTexture();
  }
  t = { normal, flash, canvases };
  cache.set(key, t);
  return t;
}
