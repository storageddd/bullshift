import { BOT, FIGHTER, MOVES, W } from '../config';
import { input } from '../core/input';
import { Fighter } from './fighter';
import { Intent, emptyIntent } from './intent';

/** Что контроллер видит об арене. Боту этого хватает, сетевому игроку — не понадобится. */
export interface ControlContext {
  now: number;
  self: Fighter;
  foe: Fighter;
  items: ReadonlyArray<{ x: number; landed: boolean }>;
  mines: ReadonlyArray<{ x: number }>;
  dynamiteHolder: Fighter | null;
  mirror: boolean;
  /** края пола (крыло самолёта) или null */
  edges: [number, number] | null;
  /** x, где вот-вот ударит гейзер, или null */
  danger: number | null;
  /** нос машины и направление (неон-пляж), или null */
  car: { x: number; dir: number } | null;
}

/** Человек, бот или (позже) сеть — бою всё равно. */
export interface Controller {
  getIntent(ctx: ControlContext): Intent;
}

const KEYS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', shift: 'ShiftLeft' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', shift: 'ShiftRight' },
];

export class HumanController implements Controller {
  private k: (typeof KEYS)[number];
  constructor(side: 0 | 1) {
    this.k = KEYS[side];
  }
  getIntent(): Intent {
    const k = this.k;
    return {
      left: input.isDown(k.left),
      right: input.isDown(k.right),
      up: input.isDown(k.up),
      down: input.isDown(k.down),
      shift: input.isDown(k.shift),
      shiftPressed: input.pressed(k.shift),
      shiftReleased: input.released(k.shift),
    };
  }
}

type BotState = 'approach' | 'attack' | 'block' | 'item' | 'panic' | 'idle' | 'flee' | 'chase';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Бот — простая стейт-машина. Не сильный, а реактивный и немного тупой.
 * Все «ручки» сложности — в config.ts → BOT.
 */
export class BotController implements Controller {
  state: BotState = 'approach';
  private nextThink = 0;
  /** расписание нажатий Shift: [до какого времени, зажат ли] */
  private shiftScript: Array<{ until: number; down: boolean }> = [];
  private prevShift = false;
  private panicDir = 1;
  private crouchUntil = 0;
  private jumpNow = false;
  private seenFoeSeq = -1;
  private reactAt = 0;
  private pendingReaction: 'block' | 'crouch' | null = null;
  private targetX = 0;
  private understandsMirror = true;

  getIntent(c: ControlContext): Intent {
    const { now, self, foe } = c;
    const it = emptyIntent();
    const dx = foe.x - self.x;
    const dist = Math.abs(dx);
    const reach = FIGHTER.width + MOVES[0].range;

    // --- реакция на замах врага ---
    // враг начал новую серию ударов (удар идёт сразу, поэтому бот прикрывает следующие)
    if (foe.tapSeq !== this.seenFoeSeq) {
      this.seenFoeSeq = foe.tapSeq;
      if (dist < reach + 60 && this.shiftScript.length === 0) {
        const r = Math.random();
        if (r < BOT.blockChance) this.pendingReaction = 'block';
        else if (r < BOT.blockChance + BOT.crouchDodgeChance) this.pendingReaction = 'crouch';
        this.reactAt = now + rand(BOT.reactionMinMs, BOT.reactionMaxMs);
      }
    }
    if (this.pendingReaction && now >= this.reactAt) {
      if (this.pendingReaction === 'block') {
        this.shiftScript = [{ until: now + rand(550, 900), down: true }];
        this.state = 'block';
      } else {
        this.crouchUntil = now + rand(350, 600);
      }
      this.pendingReaction = null;
    }

    // --- раз в 300–500 мс думаем, что делать ---
    if (now >= this.nextThink) {
      this.nextThink = now + rand(BOT.thinkMinMs, BOT.thinkMaxMs);
      this.understandsMirror = Math.random() < BOT.mirrorSmarts;
      this.think(c, dist);
    }

    // --- выполняем состояние ---
    let move = 0;
    switch (this.state) {
      case 'approach':
        if (dist > reach - 20) move = Math.sign(dx);
        break;
      case 'chase':
        move = Math.sign(dx);
        break;
      case 'flee':
        move = -Math.sign(dx) || 1;
        if ((self.x < 140 || self.x > 1140) && Math.random() < 0.03) this.jumpNow = true;
        break;
      case 'item':
        if (Math.abs(this.targetX - self.x) > 12) move = Math.sign(this.targetX - self.x);
        break;
      case 'attack':
        if (dist > reach - 10 && this.shiftScript.length === 0) move = Math.sign(dx);
        break;
      case 'panic':
        move = this.panicDir;
        if (self.x < 120) this.panicDir = 1;
        if (self.x > 1160) this.panicDir = -1;
        if (this.shiftScript.length === 0 && Math.random() < 0.08) this.queueTaps(now, 1);
        break;
      case 'block':
      case 'idle':
        break;
    }

    // машина приближается — прыгаем (иногда тупим и не успеваем, это смешно)
    if (c.car && self.onGround) {
      const ahead = (self.x - c.car.x) * c.car.dir;
      if (ahead > 0 && ahead < 230 && Math.random() < BOT.carJump) this.jumpNow = true;
    }

    // гейзер под ногами — отбегаем (бот «смешной», но не самоубийца)
    if (c.danger !== null && Math.abs(self.x - c.danger) < 100) move = Math.sign(self.x - c.danger) || 1;

    // на крыле не шагаем с края сами (порыв ветра — упираемся в блок или идём против)
    if (c.edges) {
      const [L, R] = c.edges;
      if (move < 0 && self.x < L + 90) move = self.onGround ? 0 : 1;
      if (move > 0 && self.x > R - 90) move = self.onGround ? 0 : -1;
      // сдуло в воздух за край — тянемся обратно к крылу
      if (!self.onGround && (self.x < L || self.x > R)) move = self.x < L ? 1 : -1;
      if (self.onGround && (self.x < L + 60 || self.x > R - 60) && Math.random() < 0.05) move = self.x < W / 2 ? 1 : -1;
    }

    // перепрыгнуть мину по дороге
    if (move !== 0 && self.onGround) {
      for (const m of c.mines) {
        const ahead = (m.x - self.x) * move;
        if (ahead > 20 && ahead < 90) this.jumpNow = true;
      }
    }

    // на «Зеркале» управление перевёрнуто — бот иногда это учитывает
    if (c.mirror && this.understandsMirror) move = -move;
    it.left = move < 0;
    it.right = move > 0;
    it.down = now < this.crouchUntil;
    if (this.jumpNow) {
      it.up = true;
      this.jumpNow = false;
    }

    // Shift по расписанию
    while (this.shiftScript.length && now >= this.shiftScript[0].until) this.shiftScript.shift();
    const shift = this.shiftScript.length ? this.shiftScript[0].down : false;
    it.shift = shift;
    it.shiftPressed = shift && !this.prevShift;
    it.shiftReleased = !shift && this.prevShift;
    this.prevShift = shift;
    if (this.state === 'block' && !this.shiftScript.length) this.state = 'approach';
    return it;
  }

  private think(c: ControlContext, dist: number) {
    const { now, self, foe } = c;
    if (this.state === 'block' && this.shiftScript.length) return; // доблокируем
    const reach = FIGHTER.width + MOVES[0].range;

    if (c.dynamiteHolder === self) {
      this.state = 'chase';
      return;
    }
    if (c.dynamiteHolder === foe) {
      this.state = 'flee';
      return;
    }
    if (self.hp <= BOT.panicHp && Math.random() < BOT.panicChance) {
      if (this.state !== 'panic') this.panicDir = Math.random() < 0.5 ? -1 : 1;
      this.state = 'panic';
      if (Math.random() < 0.25) this.panicDir *= -1;
      if (Math.random() < 0.2) this.jumpNow = true;
      return;
    }
    if (Math.random() < BOT.dumbChance) {
      this.state = 'idle';
      return;
    }
    const item = c.items.find((i) => i.landed) ?? c.items[0];
    if (item && Math.random() < BOT.itemChance) {
      this.state = 'item';
      this.targetX = item.x;
      return;
    }
    if (dist <= reach - 5) {
      if (Math.random() > BOT.attackChance) {
        // не всё же время бить: иногда отходит, иногда просто стоит
        this.state = Math.random() < 0.5 ? 'flee' : 'idle';
        return;
      }
      this.state = 'attack';
      if (this.shiftScript.length === 0 && self.isFree(now) && self.taps === 0) {
        const r = Math.random();
        if (foe.crouching && r < 0.6) {
          // враг сидит — подсечка (присед + тап)
          this.crouchUntil = now + 350;
          this.queueTaps(now + 60, 1);
        } else if (r < BOT.airKickChance && self.onGround) {
          // удар ногой в прыжке
          this.jumpNow = true;
          this.queueTaps(now + 120, 1);
        } else {
          const n = Math.random() < BOT.powerChance ? 4 : 1 + Math.floor(Math.random() * 3);
          this.queueTaps(now, n);
        }
      }
    } else {
      this.state = 'approach';
      if (Math.random() < 0.06) this.jumpNow = true;
    }
  }

  private queueTaps(now: number, n: number) {
    let t = now;
    for (let i = 0; i < n; i++) {
      t += rand(40, 70);
      this.shiftScript.push({ until: t, down: false });
      t += rand(50, 90);
      this.shiftScript.push({ until: t, down: true });
    }
    // первый элемент — пауза «не нажато», дальше чередуем; финальное отпускание
    this.shiftScript.push({ until: t + 30, down: false });
  }
}
