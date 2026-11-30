import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { FighterTextures, fighterTextures, FRAME_H, FRAME_W, ORIGIN_X, ORIGIN_Y, Pose, Skin } from '../art/fighters';
import { PAL, PIX } from '../art/pixel';
import { chuteTexture } from '../art/items';
import { AIR_KICK, COMBAT, FIGHTER, GROUND_Y, ITEMS, MOVES, MoveDef, SWEEP, W, WALL_L, WALL_R } from '../config';
import { label } from '../core/ui';
import { ACTIONS, Action, Intent } from './intent';

export interface AttackState {
  move: MoveDef;
  hitIndex: number;
  startAt: number;
  nextHitAt: number;
  lastHitAt: number;
  endAt: number;
  mult: number;
  /** номер удара в цепочке: 1 джеб, 2 двойка, 3 комбо, 4 мощный */
  level: number;
}

export interface FighterEnv {
  now: number;
  gravityMult: number;
  jumpMult: number;
  ice: boolean;
  mirror: boolean;
  /** пол есть только между этими x (крыло самолёта); null — пол везде, по краям стены */
  edges: [number, number] | null;
  /** ветер, px/с (порывы на крыле) */
  wind: number;
  /** >1 — удары медленнее (лёд) */
  attackSlow: number;
  /** множитель скорости ходьбы (вода) */
  speedMult: number;
  /** скорость пола-конвейера, px/с (тащит, пока стоишь на полу) */
  floorVx: number;
  /** притяжение к врагу, px/с (магнит) */
  pull: number;
  /** упругость пола (батут); 0 — обычный пол */
  bounce: number;
  onBounce(f: Fighter, impact: number): void;
  foe: Fighter;
  onAttackStart(f: Fighter): void;
  onAttackHit(f: Fighter, hitIndex: number): void;
  onTap(f: Fighter): void;
  onJump(f: Fighter): void;
  onLand(f: Fighter, impact: number): void;
}

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export function overlap(a: Box, b: Box) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function approach(v: number, target: number, step: number) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}


/** Какую клавишу показать на «залипшем» значке */
export const STICKY_SYMBOL: Record<0 | 1, Record<Action, string>> = {
  0: { left: 'A', right: 'D', up: 'W', down: 'S', shift: 'L⇧' },
  1: { left: '←', right: '→', up: '↑', down: '↓', shift: 'R⇧' },
};

export class Fighter {
  view = new Container();
  private g = new Graphics();
  private sprite = new Sprite();
  private fxG = new Graphics();
  private tex: FighterTextures;
  private nameTag: Text;
  private stickyTag: Text;

  x: number;
  y = GROUND_Y;
  vx = 0;
  vy = 0;
  /** скорость отбрасывания, гаснет сама */
  kbx = 0;
  onGround = true;
  facing: 1 | -1;
  hp: number = FIGHTER.hp;

  crouching = false;
  blocking = false;
  holding = false;
  pressStart = 0;
  /** тапы, которые ещё не превратились в удар (нажаты во время замаха) */
  taps = 0;
  /** уровень последнего удара цепочки и до какого времени её можно продолжить */
  chainLevel = 0;
  chainUntil = 0;
  private chainMult = 1;
  /** уровень удара, который даст последний тап (для звука и индикатора) */
  lastTapLevel = 0;
  /** растёт с каждой новой серией тапов — бот по нему понимает, что «враг замахнулся» */
  tapSeq = 0;
  attack: AttackState | null = null;
  stunUntil = 0;
  /** беспомощность после мощного удара (для звёздочек над головой) */
  dizzyUntil = 0;
  flashUntil = 0;

  speedUntil = 0;
  /** попал «подарок» птицы — ходит медленнее */
  slowUntil = 0;
  poisonUntil = 0;
  dmgBoost = false;
  stickyUntil = 0;
  stickyAction: Action | null = null;
  lastAction: Action | null = null;

  private prev = { left: false, right: false, up: false, down: false };
  /** оттенок от арены (на льду — синеватый) */
  baseTint = 0xffffff;
  /** спускается на парашюте после падения с крыла */
  parachute = false;
  /** есть ли стены по краям (на крыле их нет — можно упасть) */
  private walls = true;
  private chute: Sprite;
  private walkPhase = 0;

  constructor(
    public index: 0 | 1,
    public color: number,
    public dark: number,
    name: string,
    skin: Skin,
  ) {
    this.x = index === 0 ? 360 : 920;
    this.facing = index === 0 ? 1 : -1;
    this.tex = fighterTextures(skin);
    this.sprite.anchor.set(ORIGIN_X / FRAME_W, (ORIGIN_Y + 1) / FRAME_H);
    this.chute = new Sprite(chuteTexture());
    this.chute.anchor.set(0.5, 1);
    this.chute.scale.set(PIX + 1);
    this.chute.visible = false;
    this.view.addChild(this.chute, this.g, this.sprite, this.fxG);
    this.nameTag = label(name, 22, color, { stroke: 5 });
    this.view.addChild(this.nameTag);
    this.stickyTag = label('', 17, 0x111111, { stroke: 0, font: 'Arial, sans-serif' });
    this.stickyTag.visible = false;
    this.view.addChild(this.stickyTag);
  }

  get height() {
    return this.crouching ? FIGHTER.crouchHeight : FIGHTER.height;
  }

  isFree(now: number) {
    return now >= this.stunUntil && !this.attack;
  }

  hurtbox(): Box {
    const hw = FIGHTER.width / 2;
    return { x0: this.x - hw, x1: this.x + hw, y0: this.y - this.height, y1: this.y };
  }

  hitbox(move: MoveDef): Box {
    const reach = FIGHTER.width / 2 + move.range - 10;
    const xa = this.x;
    const xb = this.x + this.facing * reach;
    const y = this.y;
    let y0: number;
    let y1: number;
    if (move.zone === 'full') {
      y0 = y - 165;
      y1 = y;
    } else if (move.zone === 'air') {
      // удар в полёте: нога идёт вниз и вперёд — достаёт ниже собственных ступней
      y0 = y - 90;
      y1 = y + 110;
    } else if (move.zone === 'low') {
      // по ногам: спасает только прыжок
      y0 = y - 50;
      y1 = y;
    } else if (move.zone === 'mid') {
      y0 = y - 125;
      y1 = y - 45;
    } else if (this.crouching) {
      // сидя бьём ниже
      y0 = y - 95;
      y1 = y - 45;
    } else {
      // в голову: присевший противник (высота 96) под этим проходит
      y0 = y - 150;
      y1 = y - 100;
    }
    return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0, y1 };
  }

  update(dtMs: number, raw: Intent, env: FighterEnv) {
    const now = env.now;
    const dt = dtMs / 1000;

    // какая клавиша нажата последней — для «залипшей клавиши»
    for (const a of ACTIONS) {
      if (a === 'shift' ? raw.shiftPressed : raw[a] && !this.prev[a]) this.lastAction = a;
    }
    this.prev = { left: raw.left, right: raw.right, up: raw.up, down: raw.down };

    const it: Intent = { ...raw };
    if (now < this.stickyUntil && this.stickyAction) {
      if (this.stickyAction === 'shift') {
        it.shift = true;
        it.shiftReleased = false;
        if (!this.holding) it.shiftPressed = true;
      } else {
        it[this.stickyAction] = true;
      }
    }
    if (env.mirror) [it.left, it.right] = [it.right, it.left];

    // отрава
    if (now < this.poisonUntil) this.hp -= ITEMS.poisonDps * dt;

    // --- Shift: тап или удержание ---
    if (this.holding && it.shiftReleased) this.releaseShift(now, env);
    if (it.shiftPressed && !this.holding) {
      this.holding = true;
      this.pressStart = now;
    }
    if (this.holding && !it.shift) this.releaseShift(now, env);

    let free = this.isFree(now);
    if (this.holding && !this.blocking && free && now - this.pressStart >= COMBAT.tapMaxMs) {
      this.blocking = true;
      this.taps = 0; // удержание отменяет серию
      this.chainLevel = 0;
    }
    if (this.blocking && !free) this.blocking = false;

    // тап → удар сразу. В восстановлении после обычного удара следующий тап его отменяет
    // и продолжает цепочку; во время замаха тап ждёт в очереди.
    const a0 = this.attack;
    const cancelable = !a0 || (a0.hitIndex >= a0.move.hits.length && a0.move.id !== 'power');
    if (this.taps > 0 && cancelable && now >= this.stunUntil && !this.blocking) {
      this.taps--;
      this.startAttack(now, env);
    }
    free = this.isFree(now);

    this.crouching = it.down && this.onGround && !this.blocking;
    if (!this.attack) this.facing = env.foe.x >= this.x ? 1 : -1;

    // --- движение ---
    let dir = (it.right ? 1 : 0) - (it.left ? 1 : 0);
    if (!free || this.blocking) dir = 0;
    const speed = FIGHTER.speed * env.speedMult * (now < this.speedUntil ? ITEMS.speedMult : 1) * (now < this.slowUntil ? 0.6 : 1) * (this.crouching ? FIGHTER.crouchSpeedMult : 1);
    const accel = !this.onGround ? FIGHTER.airAccel : env.ice ? FIGHTER.iceAccel : FIGHTER.groundAccel;
    this.vx = approach(this.vx, dir * speed, accel * dt);

    if (it.up && this.onGround && free && !this.blocking && !this.crouching) {
      this.vy = -FIGHTER.jumpVel * env.jumpMult;
      this.onGround = false;
      env.onJump(this);
    }
    this.vy += FIGHTER.gravity * env.gravityMult * dt * (this.parachute ? 0.25 : 1);
    if (this.parachute) this.vy = Math.min(this.vy, 320);
    this.kbx *= Math.exp(-dt * (env.ice && this.onGround ? FIGHTER.iceKnockbackDecay : FIGHTER.knockbackDecay));

    // ветер: в блоке упираешься и сносит вдвое слабее
    const wind = env.wind * (this.blocking ? 0.5 : 1);
    // конвейер тащит только стоящих на полу; магнит тянет к врагу, пока вы не вплотную
    const belt = this.onGround ? env.floorVx : 0;
    const dxFoe = env.foe.x - this.x;
    const pull = env.pull && Math.abs(dxFoe) > FIGHTER.width + 24 ? Math.sign(dxFoe) * env.pull : 0;
    this.x += (this.vx + this.kbx + wind + belt + pull) * dt;
    const prevY = this.y;
    this.y += this.vy * dt;
    this.walls = !env.edges;
    this.clampToArena();
    // на крыле пол есть только между краями: сошёл с края — падаешь
    const overFloor = !env.edges || (this.x >= env.edges[0] && this.x <= env.edges[1]);
    const canLand = !env.edges || (overFloor && prevY <= GROUND_Y + 0.5);
    if (this.y >= GROUND_Y && canLand && env.bounce > 0 && !this.onGround && this.vy > 260) {
      // батут: отскакиваем, теряя часть скорости
      const impact = this.vy;
      this.y = GROUND_Y;
      this.vy = -impact * env.bounce;
      this.parachute = false;
      env.onBounce(this, impact);
    } else if (this.y >= GROUND_Y && canLand) {
      if (!this.onGround) env.onLand(this, this.vy);
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      this.parachute = false;
    } else {
      this.onGround = false;
    }

    // --- атака идёт ---
    const a = this.attack;
    if (a) {
      while (this.attack === a && a.hitIndex < a.move.hits.length && now >= a.nextHitAt) {
        a.lastHitAt = now;
        env.onAttackHit(this, a.hitIndex);
        a.hitIndex++;
        a.nextHitAt += a.move.gapMs;
        if (a.hitIndex >= a.move.hits.length) {
          a.endAt = now + a.move.recoveryMs * Math.sqrt(env.attackSlow);
          // после удара есть окно, чтобы продолжить цепочку; после мощного — всё заново
          this.chainLevel = a.level >= MOVES.length ? 0 : a.level;
          this.chainUntil = now + COMBAT.comboWindowMs;
          if (a.move.id === 'power') this.dizzyUntil = a.endAt;
        }
      }
      if (this.attack === a && a.hitIndex >= a.move.hits.length && now >= a.endAt) this.attack = null;
    }

    this.walkPhase += Math.abs(this.vx) * dt * 0.045;
  }

  clampToArena() {
    const hw = FIGHTER.width / 2;
    if (!this.walls) {
      // без стен держим только в разумных пределах, чтобы упавший не улетал бесконечно
      this.x = Math.max(-300, Math.min(W + 300, this.x));
      return;
    }
    if (this.x < WALL_L + hw) {
      this.x = WALL_L + hw;
      if (this.kbx < 0) this.kbx = 0;
    }
    if (this.x > WALL_R - hw) {
      this.x = WALL_R - hw;
      if (this.kbx > 0) this.kbx = 0;
    }
  }

  private releaseShift(now: number, env: FighterEnv) {
    if (!this.blocking && now - this.pressStart < COMBAT.tapMaxMs) {
      const a = this.attack;
      // какой уровень цепочки уже «занят»: удар в замахе или последний нанесённый
      const base = a && a.hitIndex < a.move.hits.length ? a.level : now < this.chainUntil ? this.chainLevel : 0;
      if (base === 0 && this.taps === 0) this.tapSeq++; // новая серия — бот это видит
      if (base + this.taps < MOVES.length) this.taps++;
      this.lastTapLevel = Math.min(MOVES.length, base + this.taps);
      env.onTap(this);
    }
    this.holding = false;
    this.blocking = false;
  }

  private startAttack(now: number, env: FighterEnv) {
    const continues = now < this.chainUntil && this.chainLevel > 0 && this.chainLevel < MOVES.length;
    // особые удары ногами: в прыжке — удар в полёте, присев (не посреди серии) — подсечка
    const special = !this.onGround ? AIR_KICK : this.crouching && !continues ? SWEEP : null;
    const level = special ? 0 : continues ? this.chainLevel + 1 : 1;
    if (level <= 1) {
      // бонус урона действует на всю цепочку
      this.chainMult = this.dmgBoost ? 2 : 1;
      this.dmgBoost = false;
    }
    const move = special ?? MOVES[level - 1];
    this.attack = {
      move,
      level,
      hitIndex: 0,
      startAt: now,
      nextHitAt: now + move.windupMs * env.attackSlow,
      lastHitAt: -1e9,
      endAt: Infinity,
      mult: this.chainMult,
    };
    if (move.id === 'power') this.kbx += this.facing * 480; // рывок вперёд
    else if (level > 1) this.kbx += this.facing * 70; // шаг вперёд, чтобы цепочка не «отлипала»
    env.onAttackStart(this);
  }

  /** Новый раунд: полное HP, стартовая позиция, все эффекты сброшены */
  resetForRound() {
    this.hp = FIGHTER.hp;
    this.x = this.index === 0 ? 360 : 920;
    this.y = GROUND_Y;
    this.vx = this.vy = this.kbx = 0;
    this.onGround = true;
    this.facing = this.index === 0 ? 1 : -1;
    this.attack = null;
    this.taps = 0;
    this.chainLevel = 0;
    this.chainUntil = 0;
    this.holding = this.blocking = this.crouching = false;
    this.stunUntil = this.dizzyUntil = this.flashUntil = 0;
    this.speedUntil = this.poisonUntil = this.slowUntil = this.stickyUntil = 0;
    this.stickyAction = null;
    this.dmgBoost = false;
    this.parachute = false;
  }

  /** Получить попадание без блока: оглушение, сбивает свою атаку. */
  stun(now: number, ms: number) {
    this.stunUntil = Math.max(this.stunUntil, now + ms);
    this.attack = null;
    this.blocking = false;
    this.taps = 0;
    this.chainLevel = 0;
  }

  // ------------------------------------------------------------------ рисование

  /** Какую позу спрайта показать сейчас */
  private pickPose(now: number): Pose {
    if (now < this.stunUntil || now < this.dizzyUntil) return 'hurt';
    if (this.blocking) return 'block';
    const atk = this.attack;
    if (atk) {
      if (atk.move.id === 'power') return atk.hitIndex === 0 ? 'kickWindup' : 'roundhouse';
      const near = Math.min(Math.abs(now - atk.lastHitAt), atk.hitIndex < atk.move.hits.length ? Math.abs(atk.nextHitAt - now) : 1e9);
      if (near < 110) {
        if (atk.move.id === 'sweep') return 'sweep';
        if (atk.move.id === 'air') return 'airKick';
        if (atk.move.id === 'combo') return 'kickMid';
        if (this.crouching) return 'crouchPunch';
        const alt = atk.level % 2 === 1; // 1-й и 3-й удар — передней рукой, 2-й — задней
        if (atk.move.zone === 'high') return alt ? 'punchHigh' : 'punchHigh2';
        return alt ? 'punchMid' : 'punchMid2';
      }
      if (atk.move.id === 'sweep') return 'crouch';
      if (atk.move.id === 'air') return 'jump';
      if (atk.move.kick && atk.hitIndex === 0) return 'kickWindup'; // замах коленом
      return this.crouching ? 'crouch' : 'idle0';
    }
    if (!this.onGround) return 'jump';
    if (this.crouching) return 'crouch';
    if (Math.abs(this.vx) > 30) return Math.sin(this.walkPhase) > 0 ? 'walk0' : 'walk1';
    return Math.floor(now / 420) % 2 === 0 ? 'idle0' : 'idle1';
  }

  draw(now: number) {
    const g = this.g;
    const fx = this.fxG;
    g.clear();
    fx.clear();
    // позиция по сетке игровых пикселей — чтобы картинка оставалась чёткой
    this.view.position.set(Math.round(this.x / PIX) * PIX, Math.round(this.y / PIX) * PIX);

    const h = this.height;
    const S = PIX;
    const snap = (v: number) => Math.round(v / S) * S;

    // тень (пиксельный «эллипс» из двух прямоугольников)
    const air = Math.max(0, GROUND_Y - this.y);
    const k = Math.max(0.35, 1 - air / 400);
    const sy = snap(GROUND_Y - this.y);
    g.rect(snap(-30 * k), sy - S, snap(60 * k), S * 2, ).fill({ color: 0x000000, alpha: 0.35 });
    g.rect(snap(-20 * k), sy - S * 2, snap(40 * k), S * 4).fill({ color: 0x000000, alpha: 0.2 });

    // спрайт
    const pose = this.pickPose(now);
    const flash = now < this.flashUntil;
    this.sprite.texture = (flash ? this.tex.flash : this.tex.normal)[pose];
    this.sprite.scale.set(S * this.facing, S);
    // бонус урона: спрайт пульсирует красным
    this.sprite.tint = this.dmgBoost && Math.sin(now / 90) > 0 ? 0xff8080 : now < this.poisonUntil && Math.sin(now / 150) > 0 ? 0xa0ffa0 : now < this.slowUntil ? 0xc8a070 : this.baseTint;

    // следы скорости
    if (now < this.speedUntil && Math.abs(this.vx) > 50) {
      const back = -Math.sign(this.vx);
      for (let i = 0; i < 3; i++) {
        const yy = snap(-h * (0.3 + i * 0.22));
        const len = snap(30 + i * 12 + Math.sin(now / 40 + i) * 6);
        fx.rect(back > 0 ? 36 : -36 - len, yy, len, S).fill({ color: 0xffe14d, alpha: 0.8 });
      }
    }
    // пиксельный «пузырь» блока
    if (this.blocking) {
      const x0 = this.facing > 0 ? 40 : -46;
      for (let y = -h - 3; y < -6; y += S) {
        const a = 0.35 + 0.25 * Math.sin(now / 60 + y / 9);
        fx.rect(x0, y, S * 2, S).fill({ color: 0x9fe8ff, alpha: a });
      }
    }
    // звёздочки
    if (now < this.dizzyUntil) {
      for (let i = 0; i < 3; i++) {
        const ang = now / 160 + (i * Math.PI * 2) / 3;
        const sx = snap(Math.cos(ang) * 30);
        const syy = snap(-h - 12 + Math.sin(ang) * 6);
        fx.rect(sx - S, syy, S * 3, S).fill(0xffe14d);
        fx.rect(sx, syy - S, S, S * 3).fill(0xffe14d);
      }
    }
    // пузыри отравы
    if (now < this.poisonUntil) {
      for (let i = 0; i < 3; i++) {
        const ph = (now / 600 + i / 3) % 1;
        fx.rect(snap(Math.sin(i * 2.3 + now / 200) * 16), snap(-h - 6 - ph * 40), S * (1 + (i % 2)), S * (1 + (i % 2))).fill({ color: 0x7bff4d, alpha: 1 - ph });
      }
    }

    // номер удара цепочки над головой + полоска: сколько осталось, чтобы продолжить серию
    let tagY = -h - 26;
    const chainNow = this.attack ? this.attack.level : now < this.chainUntil ? this.chainLevel : 0;
    if (chainNow + this.taps > 0) {
      const n = Math.min(chainNow + this.taps, 4);
      const left = this.attack && this.attack.hitIndex < this.attack.move.hits.length ? 1 : Math.max(0, (this.chainUntil - now) / COMBAT.comboWindowMs);
      for (let i = 0; i < n; i++) {
        const px = snap(-((n - 1) * 15) / 2 + i * 15) - S;
        fx.rect(px - S, -h - 24, S * 4, S * 4).fill(PAL.outline);
        fx.rect(px, -h - 21, S * 2, S * 2).fill(n >= 4 ? 0xff2e63 : 0xffe14d);
      }
      fx.rect(-24, -h - 9, snap(48 * (this.holding ? 1 : left)), S).fill({ color: 0xffffff, alpha: 0.85 });
      tagY = -h - 42;
    }
    // залипшая клавиша
    const stuck = now < this.stickyUntil && !!this.stickyAction;
    this.stickyTag.visible = stuck;
    if (stuck) {
      fx.rect(-36, tagY - 54, 72, 33).fill(PAL.outline);
      fx.rect(-33, tagY - 51, 66, 27).fill(0x9a9ab0);
      fx.rect(-33, tagY - 51, 66, 21).fill(0xe6e6f2);
      const sym = STICKY_SYMBOL[this.index][this.stickyAction!];
      if (this.stickyTag.text !== sym) this.stickyTag.text = sym;
      this.stickyTag.position.set(0, tagY - 41);
    }
    if (this.parachute) tagY -= 66; // подпись над куполом парашюта
    this.nameTag.position.set(0, tagY);
    this.chute.visible = this.parachute;
    if (this.parachute) {
      this.chute.position.set(0, -h - 6);
      this.chute.rotation = Math.round(Math.sin(now / 300) * 2) * 0.04;
    }
  }
}
