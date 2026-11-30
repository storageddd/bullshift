// Все числа баланса в одном месте — крутим на тестах (раздел 13 ТЗ).

/** Логическое разрешение. Холст тянется на весь экран, сцена масштабируется с сохранением пропорций. */
export const W = 1280;
export const H = 720;
export const GROUND_Y = 630;
export const WALL_L = 40;
export const WALL_R = W - 40;

export const FIGHTER = {
  hp: 100,
  width: 64,
  height: 150,
  crouchHeight: 96,
  speed: 380, // px/s
  crouchSpeedMult: 0.4,
  jumpVel: 1050,
  gravity: 2800,
  groundAccel: 7000, // насколько быстро набираем/сбрасываем скорость
  iceAccel: 700, // на льду — инерция
  airAccel: 2600,
  knockbackDecay: 9, // чем больше, тем быстрее гаснет отбрасывание
  iceKnockbackDecay: 1.8,
};

export const COMBAT = {
  /** Нажал-отпустил быстрее — это тап. Держишь дольше — блок. */
  tapMaxMs: 250,
  /** Сколько после удара ждём следующий тап, чтобы продолжить цепочку (а не начать с джеба). */
  comboWindowMs: 380,
  /** В блоке входящий урон уменьшается на 75%. */
  blockReduction: 0.75,
  /** Оглушение от обычного (не заблокированного) попадания. */
  hitstunMs: 180,
  powerHitstunMs: 450,
};

export type HitZone = 'high' | 'mid' | 'full' | 'low' | 'air';

export interface MoveDef {
  id: 'jab' | 'double' | 'combo' | 'power' | 'sweep' | 'air';
  taps: number;
  /** урон каждого удара серии */
  hits: number[];
  /** high — по голове (присед уворачивается), mid — по корпусу, full — всё тело, low — по ногам (спасает только прыжок) */
  zone: HitZone;
  range: number;
  windupMs: number;
  gapMs: number;
  recoveryMs: number;
  knockback: number;
  shake: number;
  hitstopMs: number;
  /** удар ногой (другая поза) */
  kick?: boolean;
}

/**
 * Цепочка: каждый тап бьёт сразу, следующие тапы продолжают серию.
 * джеб → двойка → удар ногой в корпус → круговой удар ногой (мощный, 600 мс беспомощности).
 * Урон: 4 → +5 → +7 → +9 (всего 4 / 9 / 16 / 25) — бои длиннее, а матч идёт до 2 побед в раундах.
 */
export const MOVES: MoveDef[] = [
  { id: 'jab', taps: 1, hits: [4], zone: 'high', range: 82, windupMs: 50, gapMs: 0, recoveryMs: 150, knockback: 140, shake: 3, hitstopMs: 30 },
  { id: 'double', taps: 2, hits: [5], zone: 'high', range: 86, windupMs: 40, gapMs: 0, recoveryMs: 160, knockback: 150, shake: 4, hitstopMs: 35 },
  { id: 'combo', taps: 3, hits: [7], zone: 'mid', range: 94, windupMs: 60, gapMs: 0, recoveryMs: 210, knockback: 380, shake: 7, hitstopMs: 50, kick: true },
  { id: 'power', taps: 4, hits: [9], zone: 'full', range: 116, windupMs: 140, gapMs: 0, recoveryMs: 600, knockback: 1000, shake: 16, hitstopMs: 130, kick: true },
];

/** Присед + тап — подсечка: бьёт по ногам, сбивает; спасает только прыжок */
export const SWEEP: MoveDef = { id: 'sweep', taps: 1, hits: [6], zone: 'low', range: 98, windupMs: 70, gapMs: 0, recoveryMs: 260, knockback: 200, shake: 6, hitstopMs: 50, kick: true };
/** В прыжке + тап — удар ногой в полёте */
export const AIR_KICK: MoveDef = { id: 'air', taps: 1, hits: [7], zone: 'air', range: 92, windupMs: 40, gapMs: 0, recoveryMs: 180, knockback: 450, shake: 6, hitstopMs: 45, kick: true };

export const ITEMS = {
  spawnMinMs: 4000,
  spawnMaxMs: 7000,
  maxOnField: 2,
  fallSpeed: 300,
  lifetimeMs: 11000,
  size: 44,
  medkitHp: 25,
  speedMult: 1.4,
  speedMs: 5000,
  poisonDps: 3,
  poisonMs: 5000,
  stickyMs: 3000,
  dynamiteFuseMs: 3200,
  dynamiteDamage: 22,
  dynamiteRadius: 230,
  mineDamage: 18,
  mineRadius: 170,
  mineArmMs: 600,
  mineLifetimeMs: 16000,
  /** Вес выпадения: хорошие и плохие примерно поровну. */
  weights: {
    medkit: 3,
    damage: 2,
    speed: 2,
    dynamite: 2,
    mine: 2,
    poison: 2,
    sticky: 2,
  },
};

export const ARENA = {
  /** первый SHIFT арены — пораньше, чтобы фишку увидели даже в коротком бою */
  firstChangeMinMs: 8000,
  firstChangeMaxMs: 10000,
  changeMinMs: 15000,
  changeMaxMs: 20000,
  transitionMs: 800,
};

export const ROUND = {
  timeSec: 99,
};

/** Сложность бота — крутить тут. */
export const BOT = {
  thinkMinMs: 300,
  thinkMaxMs: 500,
  reactionMinMs: 60,
  reactionMaxMs: 170,
  blockChance: 0.45,
  crouchDodgeChance: 0.12,
  itemChance: 0.35,
  panicHp: 25,
  panicChance: 0.6,
  dumbChance: 0.1,
  powerChance: 0.1,
  /** шанс атаковать, когда враг в зоне удара (иначе тупит или отходит) */
  attackChance: 0.75,
  /** шанс, что на «Зеркале» бот сообразит, что управление перевёрнуто */
  mirrorSmarts: 0.75,
  /** шанс вовремя перепрыгнуть спорткар */
  carJump: 0.85,
  /** шанс ударить ногой в прыжке вместо серии */
  airKickChance: 0.1,
};

export type BotLevel = 'easy' | 'normal' | 'hard';
export const BOT_LEVELS: BotLevel[] = ['easy', 'normal', 'hard'];

/** Сложность бота: поверх «нормального» BOT */
const BOT_PRESETS: Record<BotLevel, Partial<typeof BOT>> = {
  easy: { thinkMinMs: 450, thinkMaxMs: 750, reactionMinMs: 200, reactionMaxMs: 380, blockChance: 0.15, crouchDodgeChance: 0.05, dumbChance: 0.22, powerChance: 0.03, attackChance: 0.45, mirrorSmarts: 0.4, carJump: 0.55 },
  normal: {},
  hard: { thinkMinMs: 200, thinkMaxMs: 340, reactionMinMs: 40, reactionMaxMs: 110, blockChance: 0.68, crouchDodgeChance: 0.25, dumbChance: 0.02, powerChance: 0.18, attackChance: 0.92, mirrorSmarts: 0.95, carJump: 0.97, panicChance: 0.3 },
};
const BOT_NORMAL = { ...BOT };

/** Применить сложность (меняет общий объект BOT, бот читает его на лету) */
export function applyBotLevel(level: BotLevel) {
  Object.assign(BOT, BOT_NORMAL, BOT_PRESETS[level]);
}
