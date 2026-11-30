import { Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import { music } from '../core/music';
import { markTutorialSeen, tutorialSeen } from '../core/settings';
import { PIX } from '../art/pixel';
import { GlitchFilter } from 'pixi-filters';
import { ARENA, COMBAT, FIGHTER, GROUND_Y, H, ROUND, W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { sfx } from '../core/sound';
import { COLORS, FONT_BODY, fit, label, pixelBox } from '../core/ui';
import { t } from '../i18n';
import { ArenaDef, ARENAS, BG, drawArena, WING_EDGES } from './arenas';
import { getSkin, SkinId } from '../art/fighters';
import { BotController, ControlContext, Controller, HumanController } from './controllers';
import { Fighter, FighterEnv, overlap } from './fighter';
import { Fx } from './fx';
import { emptyIntent, Intent } from './intent';
import { ItemSystem } from './items';
import { ResultScene } from '../scenes/result';
import { MenuScene } from '../scenes/menu';

export type Mode = 'bot' | 'pvp';

export interface FightStats {
  hits: number;
  damage: number;
  bestCombo: number;
  blocked: number;
}

export interface BattleResult {
  mode: Mode;
  /** выиграно раундов каждым */
  rounds: [number, number];
  stats: [FightStats, FightStats];
  skins: [SkinId, SkinId];
  winner: 0 | 1 | -1;
  byKo: boolean;
  hp: [number, number];
}

type Phase = 'intro' | 'fight' | 'end';

/** Матч до 2 побед в раундах; при ничьих — не больше 5 раундов */
const ROUNDS_TO_WIN = 2;
const MAX_ROUNDS = 5;

/** Казино: возможные множители урона (повторы = вероятность) */
const LUCK_TABLE = [0.5, 0.5, 1, 1, 1, 1.5, 1.5, 2, 2, 3];
/** Вулкан: урон и подброс гейзера, предупреждение до извержения */
const GEYSER_DAMAGE = 12;
const GEYSER_WARN_MS = 900;
/** Неон-пляж: спорткар — предупреждение, скорость, урон, размеры */
const CAR_WARN_MS = 1000;
const CAR_SPEED = 1500;
const CAR_DAMAGE = 15;
const CAR_W = 150;
const CAR_H = 54;
/** Бычья ферма: лепёшки, птица, «подарок» */
const FARM_MAX_DUNG = 7;
const FARM_BIRD_SPEED = 320;
const FARM_BIRD_Y = 120;
const FARM_GIFT_DAMAGE = 6;
const FARM_SLOW_MS = 2500;

/** Крыло: урон за падение, сила и длительность порыва ветра */
const RING_OUT_DAMAGE = 25;
const GUST_SPEED = 150;
const GUST_MS = 1600;
/** Рокировка: первая через 12–20 с, дальше каждые 18–30 с, предупреждение за 0.7 с */
const SWAP_FIRST_MIN = 12000;
const SWAP_FIRST_MAX = 20000;
const SWAP_MIN = 18000;
const SWAP_MAX = 30000;
const SWAP_WARN_MS = 700;

export class BattleScene implements Scene {
  view = new Container();
  /** арена рисуется векторно, а показывается уменьшенной в PIX раз с nearest — получается пиксель-арт */
  private bgSrc = new Graphics();
  private bg = new Sprite();
  private bgTex: Texture | null = null;
  private world = new Container();
  private fx = new Fx();
  private items: ItemSystem;
  private fighters: [Fighter, Fighter];
  private controllers: [Controller, Controller];

  private now = 0;
  private phase: Phase = 'intro';
  private roundLeft = ROUND.timeSec * 1000;
  private hitstop = 0;
  private fightSfx = false;
  private tutorial: Text | null = null;
  private lastTickSec = 99;
  private paused = false;
  private endResult: BattleResult | null = null;
  private endRealMs = 0;

  // каждый бой начинается на случайной арене
  private arena: ArenaDef = ARENAS[Math.floor(Math.random() * ARENAS.length)];
  private nextArenaAt: number;
  private transition: { start: number; next: ArenaDef; swapped: boolean; oldTex: Texture; newTex: Texture; nextFlick: number } | null = null;
  /** глич-артефакты поверх экрана во время SHIFT арены */
  private wipe = new Graphics();
  /** фон + мир: на этот слой вешается глич-фильтр на время перехода */
  private stageLayer = new Container();
  private glitch = new GlitchFilter({ slices: 10, offset: 60, fillMode: 2, red: [0, 0], green: [0, 0], blue: [0, 0] });
  private bannerGlitch = new GlitchFilter({ slices: 6, offset: 24, fillMode: 0, red: [-6, 0], blue: [6, 0] });
  private bannerGlitchUntil = 0;
  private glitchTick = 0;

  private darkA = new Graphics();
  private darkB = new Graphics();
  private maskA = new Graphics();
  private maskB = new Graphics();
  private darkAlpha = 0;

  private flash = new Graphics();
  private flashAlpha = 0;

  private hud = new Container();
  private hudG = new Graphics();
  private chip: [number, number] = [FIGHTER.hp, FIGHTER.hp];
  private timerText: Text;
  private arenaText: Text;
  /** правило арены под её названием */
  private arenaRule: Text;
  private statusText: [Text, Text];
  private banner: Text;
  private bannerSub: Text;
  private bannerUntil = 0;
  private bannerAt = 0;
  private bannerFit = 1;
  private pauseLayer = new Container();

  constructor(private mode: Mode, private skinIds: [SkinId, SkinId] = ['shifty', 'bully']) {
    const p1Name = mode === 'bot' ? t('you') : t('p1');
    const p2Name = mode === 'bot' ? t('bot') : t('p2');
    const skin1 = getSkin(skinIds[0]);
    const skin2 = getSkin(skinIds[1], skinIds[0] === skinIds[1]); // зеркальный матч — другая палитра
    this.skinNames = [skin1.name, skin2.name];
    this.fighters = [new Fighter(0, COLORS.p1, COLORS.p1Dark, p1Name, skin1), new Fighter(1, COLORS.p2, COLORS.p2Dark, p2Name, skin2)];
    this.controllers = [new HumanController(0), mode === 'bot' ? new BotController() : new HumanController(1)];

    const scene = this;
    const host = {
      fighters: this.fighters,
      get now() {
        return scene.now;
      },
      popText: (x: number, y: number, s: string, c: number, size?: number) => this.fx.text(x, y, s, c, size),
      explode: (x: number, y: number, r: number, d: number) => this.explode(x, y, r, d),
      heal: (f: Fighter, a: number) => {
        f.hp = Math.min(FIGHTER.hp, f.hp + a);
      },
    };
    this.items = new ItemSystem(host, 900);
    this.nextArenaAt = ARENA.firstChangeMinMs + Math.random() * (ARENA.firstChangeMaxMs - ARENA.firstChangeMinMs);

    this.bgTex = this.renderArena();
    this.bg.texture = this.bgTex;
    music.play(this.arena.id);
    // фон рисуется с запасом за края сцены, чтобы закрывать всё окно
    this.bg.position.set(BG.x0, BG.y0);
    // порядок: фон → глич-артефакты → бойцы (глич не трогает бойцов, их всегда видно)
    this.stageLayer.addChild(this.bg, this.skyFx, this.arenaFxG, this.wipe, this.world);
    this.view.addChild(this.stageLayer);
    this.world.addChild(this.items.layer);
    for (const f of this.fighters) this.world.addChild(f.view);
    this.world.addChild(this.carG); // машина — перед бойцами
    this.world.addChildAt(this.farmG, this.world.getChildIndex(this.items.layer) + 1); // лепёшки — под бойцами
    this.world.addChild(this.birdG); // птицы и «подарки» — над бойцами
    this.world.addChild(this.fx.layer);

    // темнота: два слоя с «дырками» вокруг бойцов (мягкий край)
    this.darkA.rect(BG.x0, BG.y0, BG.x1 - BG.x0, BG.y1 - BG.y0).fill({ color: 0x000000, alpha: 0.55 });
    this.darkB.rect(BG.x0, BG.y0, BG.x1 - BG.x0, BG.y1 - BG.y0).fill({ color: 0x000000, alpha: 0.82 });
    this.world.addChild(this.maskA, this.maskB, this.darkA, this.darkB);
    this.darkA.setMask({ mask: this.maskA, inverse: true });
    this.darkB.setMask({ mask: this.maskB, inverse: true });
    this.darkA.visible = this.darkB.visible = false;

    // HUD
    this.view.addChild(this.hud);
    this.hud.addChild(this.hudG);
    this.timerText = label('99', 46, 0xffffff, { stroke: 6 });
    this.timerText.position.set(W / 2, 50);
    this.arenaText = label('', 18, this.arena.accent, { stroke: 4 });
    this.arenaText.position.set(W / 2, 98);
    this.arenaRule = label('', 15, 0xffffff, { stroke: 4, font: FONT_BODY });
    this.arenaRule.position.set(W / 2, 120);
    this.hud.addChild(this.arenaRule);
    const n1 = label(`${p1Name} · ${skin1.name}`, 24, COLORS.p1, { anchorX: 0, stroke: 5 });
    n1.position.set(42, 84);
    const n2 = label(`${skin2.name} · ${p2Name}`, 24, COLORS.p2, { anchorX: 1, stroke: 5 });
    n2.position.set(W - 42, 84);
    this.statusText = [
      label('', 20, 0xffffff, { anchorX: 0, stroke: 4, font: FONT_BODY }),
      label('', 20, 0xffffff, { anchorX: 1, stroke: 4, font: FONT_BODY }),
    ];
    this.statusText[0].position.set(42 + n1.width + 14, 85);
    this.statusText[1].position.set(W - 42 - n2.width - 14, 85);
    this.hud.addChild(this.timerText, this.arenaText, n1, n2, ...this.statusText);

    this.flash.rect(BG.x0, BG.y0, BG.x1 - BG.x0, BG.y1 - BG.y0).fill(0xffffff);
    this.flash.alpha = 0;
    this.view.addChild(this.flash);

    this.banner = label('', 110, COLORS.accent, { stroke: 12 });
    this.banner.position.set(W / 2, H / 2 - 40);
    this.bannerSub = label('', 30, 0xffffff, { stroke: 6 });
    this.bannerSub.position.set(W / 2, H / 2 + 40);
    this.view.addChild(this.banner, this.bannerSub);

    // подсказка новичку — только в самом первом бою
    if (!tutorialSeen()) {
      this.tutorial = label(t('tutorial'), 24, COLORS.accent, { stroke: 6, maxWidth: 1180 });
      this.tutorial.position.set(W / 2, GROUND_Y + 50);
      this.view.addChild(this.tutorial);
    }

    this.buildPause();
    this.updateArenaLabel();
    this.showBanner(`${t('round')} 1`, t('fight'), COLORS.accent, 1300);
  }

  /** Отрисовать арену в маленькую текстуру (пиксель-арт). Старую текстуру уничтожает вызывающий. */
  private renderArena(def: ArenaDef = this.arena): Texture {
    drawArena(this.bgSrc, def);
    // scaleMode задаём сразу при создании: если поставить потом, GPU-текстура остаётся
    // со сглаживанием и фон при растяжении в 3 раза получается мутным
    const tex = game.app.renderer.generateTexture({
      target: this.bgSrc,
      frame: new Rectangle(BG.x0, BG.y0, BG.x1 - BG.x0, BG.y1 - BG.y0),
      resolution: 1 / PIX,
      antialias: false,
      textureSourceOptions: { scaleMode: 'nearest' },
    });
    return tex;
  }

  destroy() {
    this.bgTex?.destroy(true);
    if (this.transition && this.transition.newTex !== this.bgTex) this.transition.newTex.destroy(true);
    if (this.transition && this.transition.oldTex !== this.bgTex) this.transition.oldTex.destroy(true);
    this.glitch.destroy();
    this.fighterGlitch.destroy();
    this.bannerGlitch.destroy();
    this.bgSrc.destroy();
  }

  private randArenaDelay() {
    return this.now + ARENA.changeMinMs + Math.random() * (ARENA.changeMaxMs - ARENA.changeMinMs);
  }

  private buildPause() {
    const g = new Graphics().rect(BG.x0, BG.y0, BG.x1 - BG.x0, BG.y1 - BG.y0).fill({ color: 0x000000, alpha: 0.7 });
    const a = label(t('paused'), 90, COLORS.accent, { stroke: 10 });
    a.position.set(W / 2, H / 2 - 30);
    const b = label(t('pauseHint'), 28, 0xffffff, { stroke: 5 });
    b.position.set(W / 2, H / 2 + 50);
    this.pauseLayer.addChild(g, a, b);
    this.pauseLayer.visible = false;
    this.view.addChild(this.pauseLayer);
  }

  private showBanner(text: string, sub: string, color: number, ms: number) {
    this.banner.text = text;
    fit(this.banner, 1200);
    this.bannerFit = this.banner.scale.x;
    this.banner.style.fill = color;
    this.bannerSub.text = sub;
    this.bannerAt = performance.now();
    this.bannerUntil = this.bannerAt + ms;
  }

  private updateArenaLabel() {
    this.arenaText.text = t(this.arena.name);
    this.arenaText.style.fill = this.arena.accent;
    this.arenaRule.text = t(this.arena.desc);
    fit(this.arenaRule, 560);
  }

  // ------------------------------------------------------------------ цикл

  update(dtReal: number) {
    if (input.pressed('Escape') && this.phase !== 'end') {
      this.paused = !this.paused;
      this.pauseLayer.visible = this.paused;
      sfx.muffle(this.paused);
    }
    if (this.paused) {
      if (input.pressed('KeyQ')) {
        sfx.muffle(false);
        game.go(() => new MenuScene());
      }
      return;
    }

    let dt = dtReal;
    if (this.phase === 'end') {
      dt *= 0.3; // слоу-мо на нокауте
      this.endRealMs += dtReal;
      if (this.endRealMs > 1900 && this.endResult) {
        const r = this.endResult;
        this.endResult = null;
        game.go(() => new ResultScene(r));
      } else if (this.endRealMs > 1900 && this.nextRoundPending) {
        this.startNextRound();
      }
    }

    if (this.hitstop > 0) {
      this.hitstop -= dtReal;
      // игра «замерла» на удар, но нажатия Shift в этот момент не должны теряться
      if (this.phase === 'fight') this.fighters.forEach((_, i) => this.bufferEdges(i, this.controllers[i].getIntent(this.controlCtx(i))));
    } else {
      this.step(dt);
    }

    this.fx.update(dt);
    this.world.position.set(this.fx.shakeX, this.fx.shakeY);
    for (const f of this.fighters) {
      f.baseTint = this.arena.mods.tint ?? 0xffffff;
      f.draw(this.now);
    }
    if (this.phase !== 'fight') for (const f of this.fighters) if (f.view.filters) f.view.filters = null;
    this.drawSky(dt);
    this.drawArenaFx(dt);
    this.drawCar();
    this.drawFarm();
    this.drawDarkness(dt);
    this.drawTransition();
    // панель HP прижата к настоящему верху окна (если окно выше, чем 16:9)
    this.hud.y = Math.round(game.view.y);
    this.drawHud(dt);
    this.flashAlpha = Math.max(0, this.flashAlpha - dtReal / 250);
    this.flash.alpha = this.flashAlpha;
    this.drawBanner();
    // подсказка мигает, пока игрок не освоится (9 с или 3 попадания)
    if (this.tutorial) {
      this.tutorial.alpha = 0.85 + 0.15 * Math.sin(performance.now() / 180);
      if (this.now > 9000 || this.stats[0].hits >= 3 || this.phase === 'end') {
        this.view.removeChild(this.tutorial);
        this.tutorial.destroy();
        this.tutorial = null;
        markTutorialSeen();
      }
    }
  }

  private step(dt: number) {
    this.now += dt;
    const now = this.now;
    const [a, b] = this.fighters;

    if (this.phase === 'intro' && !this.fightSfx && now > this.introAt + 120) {
      this.fightSfx = true;
      sfx.fight();
      sfx.say('Round one... Fight!', 4, { pitch: 0.25, rate: 1.0 });
    }
    if (this.phase === 'intro' && now > this.introAt + 900) this.phase = 'fight';

    const env = (foe: Fighter, self: Fighter): FighterEnv => ({
      now,
      gravityMult: this.arena.gravityMult,
      jumpMult: this.arena.jumpMult,
      ice: this.arena.ice || this.onDung(self) || now < this.slipUntil[self.index], // лепёшка скользкая, и ещё 0.6 с после неё
      mirror: this.arena.mirror,
      edges: this.arena.edges ?? null,
      wind: this.gust && now < this.gust.until ? this.gust.dir * GUST_SPEED : 0,
      attackSlow: this.arena.mods.attackSlow ?? 1,
      speedMult: this.arena.mods.speedMult ?? 1,
      floorVx: this.arena.mods.conveyor ? this.beltDir * this.arena.mods.conveyor : 0,
      pull: this.arena.mods.magnet ?? 0,
      bounce: this.arena.mods.bounce ?? 0,
      onBounce: (f, impact) => sfx.bounce(f.x, impact),
      foe,
      onAttackStart: (f) => this.onAttackStart(f),
      onAttackHit: (f, i) => this.onAttackHit(f, i),
      onTap: (f) => sfx.tap(f.lastTapLevel, f.x),
      onJump: (f) => sfx.jump(f.x),
      onLand: (f, impact) => {
        if (impact > 250) sfx.land(f.x, impact > 900);
      },
    });

    const intents = this.fighters.map((_, i) => {
      if (this.phase !== 'fight') return emptyIntent();
      const it = this.controllers[i].getIntent(this.controlCtx(i));
      // добавляем нажатия, сделанные во время стоп-кадра удара
      const b = this.edgeBuf[i];
      it.shiftPressed ||= b.pressed;
      it.shiftReleased ||= b.released;
      b.pressed = b.released = false;
      return it;
    });
    a.update(dt, intents[0], env(b, a));
    b.update(dt, intents[1], env(a, b));
    this.separate();
    for (const f of this.fighters) if (f.y > GROUND_Y + 280) this.ringOut(f);

    if (this.phase === 'fight') {
      this.items.rateMult = this.arena.mods.itemRate ?? 1;
      this.items.update(dt);
      this.updateArena(now);
      this.updateGusts(now);
      this.updateArenaEvents(now);
      this.updateDrain(dt);
      this.updateCar(now, dt);
      this.updateFarm(now, dt);
      this.updateSwap(now);
      this.roundLeft -= dt;
      // напряжение: у кого-то мало HP или кончается время
      music.setIntensity(this.roundLeft < 15000 || this.fighters.some((f) => f.hp < 30));
      const sec = Math.ceil(this.roundLeft / 1000);
      if (sec <= 5 && sec >= 1 && sec !== this.lastTickSec) sfx.tick(sec <= 3);
      if (sec === 10 && this.lastTickSec === 11) sfx.say('Ten seconds!', 2);
      this.lastTickSec = sec;
      this.checkEnd();
    }
  }

  // ------------------------------------------------------------------ крыло: падение и ветер

  private gust: { dir: number; until: number } | null = null;
  private nextGustAt = Infinity;
  private skyFx = new Graphics();
  private skyClouds: Array<{ x: number; y: number; w: number; v: number }> = [];

  /** Упал с крыла: −25 HP, спуск на парашюте с другой стороны от врага */
  private ringOut(f: Fighter) {
    const foe = this.fighters[1 - f.index];
    const onWing = !!this.arena.edges;
    if (onWing && this.phase === 'fight') {
      this.damage(f, RING_OUT_DAMAGE);
      this.fx.text(f.x < 0 ? 120 : f.x > W ? W - 120 : f.x, GROUND_Y - 60, `${t('popOverboard')} -${RING_OUT_DAMAGE}`, COLORS.hot, 40);
      sfx.fallOff(f.x);
      sfx.say('Overboard!', 3);
      this.fx.shake(10);
    }
    const [L, R] = this.arena.edges ?? [200, W - 200];
    f.x = foe.x < W / 2 ? Math.min(R - 120, W / 2 + 220) : Math.max(L + 120, W / 2 - 220);
    f.y = onWing ? game.view.y - 40 : GROUND_Y;
    f.vx = f.vy = f.kbx = 0;
    f.attack = null;
    f.parachute = onWing;
    f.onGround = !onWing;
  }

  private updateGusts(now: number) {
    if (!this.arena.edges || this.transition) {
      this.gust = null;
      return;
    }
    if (this.nextGustAt === Infinity) this.nextGustAt = now + 3500;
    if (!this.gust && now >= this.nextGustAt) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.gust = { dir, until: now + GUST_MS };
      this.nextGustAt = now + GUST_MS + 6000 + Math.random() * 3000;
      this.fx.text(W / 2, 175, `${dir < 0 ? '← ' : ''}${t('popGust')}${dir > 0 ? ' →' : ''}`, 0xffffff, 34);
      sfx.gust(dir);
      sfx.say('Wind!', 2, { cooldown: 4000 });
    }
    if (this.gust && now >= this.gust.until) this.gust = null;
  }

  /** Облака проносятся мимо, при порыве — полосы ветра, на концах крыла мигают огни */
  private drawSky(dt: number) {
    const g = this.skyFx;
    g.clear();
    if (this.arena.id !== 'wing' || (this.transition && !this.transition.swapped)) return;
    const v = game.view;
    const q = (n: number) => Math.round(n / 3) * 3;
    if (this.skyClouds.length === 0) {
      for (let i = 0; i < 9; i++) this.skyClouds.push({ x: v.x + Math.random() * v.width, y: v.y + 60 + Math.random() * (GROUND_Y + 300 - v.y), w: 60 + Math.random() * 140, v: 500 + Math.random() * 700 });
    }
    const windX = this.gust && this.now < this.gust.until ? this.gust.dir : 0;
    for (const c of this.skyClouds) {
      c.y += (c.v * dt) / 1000; // летим вперёд — облака уносятся вниз-назад
      c.x += windX * 0.4 * c.v * (dt / 1000);
      if (c.y > v.bottom + 60 || c.x < v.x - 300 || c.x > v.right + 300) {
        c.y = v.y - 60;
        c.x = v.x + Math.random() * v.width;
      }
      const a = c.y > GROUND_Y - 20 && c.y < GROUND_Y + 40 ? 0.25 : 0.55;
      g.rect(q(c.x - c.w / 2), q(c.y), q(c.w), 9).fill({ color: 0xffffff, alpha: a });
      g.rect(q(c.x - c.w / 3), q(c.y - 6), q(c.w / 1.6), 6).fill({ color: 0xffffff, alpha: a });
    }
    if (windX) {
      for (let i = 0; i < 16; i++) {
        const y = q(v.y + Math.random() * v.height);
        const len = q(80 + Math.random() * 200);
        g.rect(q(v.x + Math.random() * v.width), y, len, 3).fill({ color: 0xffffff, alpha: 0.5 });
      }
    }
    const [L, R] = WING_EDGES;
    const blink = Math.floor(this.now / 400) % 2 === 0;
    g.rect(L - 30, GROUND_Y - 3, 9, 9).fill(blink ? 0xff2e2e : 0x661111);
    g.rect(R + 21, GROUND_Y - 3, 9, 9).fill(blink ? 0x2eff6a : 0x116622);
  }

  // ------------------------------------------------------------------ события арен

  private arenaFxG = new Graphics();
  private beltDir = 1;
  private nextBeltFlip = 0;
  private geyser: { x: number; at: number; hit: boolean } | null = null;
  private nextGeyserAt = 0;
  private bubbles: Array<{ x: number; y: number; v: number; s: number }> = [];
  private confetti: Array<{ x: number; y: number; vx: number; vy: number; c: number }> = [];

  /** Канализация: ядовитая вонь — у всех потихоньку уходят жизни (не ниже 1 HP) */
  private drainAcc = [0, 0];
  private updateDrain(dt: number) {
    const rate = this.arena.mods.drain;
    if (!rate || (this.transition && !this.transition.swapped)) return;
    for (const f of this.fighters) {
      if (f.hp <= 1) continue;
      const d = Math.min(f.hp - 1, (rate * dt) / 1000);
      f.hp -= d;
      this.drainAcc[f.index] += d;
      if (this.drainAcc[f.index] >= 3) {
        this.drainAcc[f.index] = 0;
        this.fx.text(f.x + (f.index ? 20 : -20), f.y - f.height - 50, '-3', 0x8fdc4a, 22);
        this.fx.burst(f.x, f.y - f.height, 5, 0x8fdc4a, 120, 5, -200);
        sfx.stink(f.x);
      }
    }
  }

  private drips: Array<{ x: number; y: number; vy: number }> = [];

  // ------------------------------------------------------------------ бычья ферма: лепёшки и птицы

  private farmG = new Graphics();
  private birdG = new Graphics();
  private dung: Array<{ x: number; w: number; born: number }> = [];
  private inDung = [false, false];
  private slipUntil = [0, 0];
  private farmSeeded = false;
  private bird: { x: number; dir: number; targetX: number; dropped: boolean } | null = null;
  private nextBirdAt = 0;
  private gifts: Array<{ x: number; y: number; vy: number }> = [];

  private onDung(f: Fighter) {
    return !!this.arena.mods.farm && f.onGround && this.dung.some((p) => Math.abs(f.x - p.x) < p.w / 2);
  }

  private addDung(x: number, now: number) {
    this.dung.push({ x: Math.round(x / 3) * 3, w: 66 + Math.round(Math.random() * 4) * 6, born: now });
    if (this.dung.length > FARM_MAX_DUNG) this.dung.shift();
  }

  private updateFarm(now: number, dt: number) {
    if (!this.arena.mods.farm || (this.transition && !this.transition.swapped)) {
      this.dung = [];
      this.bird = null;
      this.gifts = [];
      this.nextBirdAt = now + 2000;
      this.farmSeeded = false;
      return;
    }
    // при попадании на ферму — сразу пара лепёшек (не под бойцами)
    if (!this.farmSeeded) {
      this.farmSeeded = true;
      for (let k = 0; k < 3; k++) {
        let x = 0;
        for (let t = 0; t < 20; t++) {
          x = 120 + Math.random() * (W - 240);
          if (this.fighters.every((f) => Math.abs(f.x - x) > 110)) break;
        }
        this.addDung(x, now);
      }
    }
    // наступил в лепёшку: «ФУ!» и проносит вперёд
    for (const f of this.fighters) {
      const inside = this.onDung(f);
      if (inside && !this.inDung[f.index]) {
        if (Math.abs(f.vx) > 40) f.kbx += Math.sign(f.vx) * 340;
        this.fx.text(f.x, f.y - f.height - 50, t('popDung'), 0x9a6a3a, 26);
        this.fx.burst(f.x, GROUND_Y - 6, 8, 0x6b4220, 220, 5, 900);
        sfx.splat(f.x);
        sfx.say('Disgusting!', 1, { cooldown: 5000 });
      }
      if (inside) this.slipUntil[f.index] = now + 600;
      this.inDung[f.index] = inside;
    }
    // птица пролетает и роняет «подарок» над одним из бойцов
    const v = game.view;
    if (!this.bird && now >= this.nextBirdAt) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const target = this.fighters[Math.random() < 0.5 ? 0 : 1];
      this.bird = { x: dir > 0 ? v.x - 40 : v.right + 40, dir, targetX: target.x, dropped: false };
      sfx.bird();
    }
    const b = this.bird;
    if (b) {
      b.x += b.dir * FARM_BIRD_SPEED * (dt / 1000);
      if (!b.dropped && Math.abs(b.x - b.targetX) < 12) {
        b.dropped = true;
        this.gifts.push({ x: b.x, y: FARM_BIRD_Y + 12, vy: 0 });
        sfx.say('Bombs away!', 1, { cooldown: 6000 });
      }
      if ((b.dir > 0 && b.x > v.right + 60) || (b.dir < 0 && b.x < v.x - 60)) {
        this.bird = null;
        this.nextBirdAt = now + 2500 + Math.random() * 2500;
      }
    }
    for (const g of this.gifts) {
      g.vy += 1500 * (dt / 1000);
      g.y += g.vy * (dt / 1000);
      const box = { x0: g.x - 9, x1: g.x + 9, y0: g.y - 9, y1: g.y + 9 };
      for (const f of this.fighters) {
        if (g.y < 0 || !overlap(box, f.hurtbox())) continue;
        // попало по голове!
        this.damage(f, FARM_GIFT_DAMAGE);
        f.slowUntil = now + FARM_SLOW_MS;
        this.fx.text(f.x, f.y - f.height - 60, `${t('popSplat')} -${FARM_GIFT_DAMAGE}`, 0x9a6a3a, 30);
        this.fx.burst(f.x, f.y - f.height, 14, 0x6b4220, 300, 6, 900);
        sfx.splat(f.x);
        sfx.say('Bullseye!', 2, { cooldown: 4000 });
        g.y = 1e9;
      }
      if (g.y >= GROUND_Y - 6 && g.y < 1e8) {
        this.addDung(g.x, now);
        sfx.splat(g.x);
        g.y = 1e9;
      }
    }
    this.gifts = this.gifts.filter((g) => g.y < 1e8);
  }

  /** Лепёшки с мухами (под бойцами), птица и падающий «подарок» (над бойцами) */
  private drawFarm() {
    const g = this.farmG;
    const bg = this.birdG;
    g.clear();
    bg.clear();
    if (!this.arena.mods.farm || (this.transition && !this.transition.swapped)) return;
    const now = this.now;
    const q = (n: number) => Math.round(n / 3) * 3;
    for (const p of this.dung) {
      const age = Math.min(1, (now - p.born) / 200); // свежая «растекается»
      const w = q(p.w * age);
      // три яруса + блик: видно издалека
      g.rect(p.x - w / 2, GROUND_Y - 9, w, 12).fill(0x3e2410);
      g.rect(p.x - w / 2 + 6, GROUND_Y - 18, Math.max(0, w - 12), 9).fill(0x5a3418);
      g.rect(p.x - w / 3, GROUND_Y - 27, q(w * 0.66), 9).fill(0x6b4220);
      g.rect(p.x - 6, GROUND_Y - 33, 12, 6).fill(0x7a4e28);
      g.rect(p.x - w / 3 + 6, GROUND_Y - 24, 9, 3).fill(0x9a6a3a);
      // мухи кружат
      for (let k = 0; k < 3; k++) {
        const a = now / 170 + k * 2.1 + p.x;
        g.rect(q(p.x + Math.cos(a) * 30), q(GROUND_Y - 48 + Math.sin(a * 1.7) * 12), 6, 3).fill(0x111111);
      }
    }
    const b = this.bird;
    if (b) {
      // чайка покрупнее, чтобы видеть, откуда «прилетит»
      const flap = Math.floor(now / 110) % 2 === 0;
      const x = q(b.x);
      const y = FARM_BIRD_Y;
      const d = b.dir;
      const R = (dx: number, dy: number, w: number, h: number, c: number) => bg.rect(d > 0 ? x + dx : x - dx - w, y + dy, w, h).fill(c);
      R(-18, -6, 36, 15, 0xf4f4f4); // тело
      R(18, -12, 15, 15, 0xf4f4f4); // голова
      R(33, -6, 12, 6, 0xffa62e); // клюв
      R(24, -9, 6, 6, 0x111111); // глаз
      R(-27, -3, 12, 9, 0xd8d8d8); // хвост
      if (flap) R(-12, -27, 24, 21, 0xd0d0d0);
      else R(-12, 9, 24, 15, 0xd0d0d0);
    }
    for (const gf of this.gifts) {
      bg.rect(q(gf.x) - 9, q(gf.y) - 9, 18, 18).fill(0xf0f0e0);
      bg.rect(q(gf.x) - 3, q(gf.y) - 3, 9, 9).fill(0x6b4220);
    }
  }

  // ------------------------------------------------------------------ неон-пляж: спорткары

  private carG = new Graphics();
  private car: { dir: number; x: number; at: number; hit: Set<number>; color: number } | null = null;
  private nextCarAt = 0;

  private updateCar(now: number, dt: number) {
    if (!this.arena.mods.cars || (this.transition && !this.transition.swapped)) {
      this.car = null;
      this.nextCarAt = now + 2500;
      return;
    }
    const v = game.view;
    if (!this.car && now >= this.nextCarAt) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.car = { dir, x: dir > 0 ? v.x - CAR_W - 60 : v.right + 60, at: now + CAR_WARN_MS, hit: new Set(), color: [0xff4fb8, 0x4dffea, 0xffd34d][Math.floor(Math.random() * 3)] };
      sfx.carHorn(dir > 0 ? 100 : W - 100);
      sfx.say('Car incoming!', 2, { cooldown: 5000 });
      this.fx.text(dir > 0 ? 160 : W - 160, GROUND_Y - 150, `${dir < 0 ? '← ' : ''}${t('popCar')}${dir > 0 ? ' →' : ''}`, 0xffd34d, 30);
    }
    const c = this.car;
    if (!c) return;
    if (now < c.at) return; // ещё сигналит
    if (c.x === (c.dir > 0 ? v.x - CAR_W - 60 : v.right + 60)) sfx.carPass();
    c.x += c.dir * CAR_SPEED * (dt / 1000);
    const box = { x0: c.x, x1: c.x + CAR_W, y0: GROUND_Y - CAR_H, y1: GROUND_Y };
    for (const f of this.fighters) {
      if (c.hit.has(f.index) || !overlap(box, f.hurtbox())) continue;
      c.hit.add(f.index);
      const blocked = f.blocking;
      const d = blocked ? CAR_DAMAGE * (1 - COMBAT.blockReduction) : CAR_DAMAGE;
      this.damage(f, d);
      f.kbx = c.dir * (blocked ? 600 : 1100);
      f.vy = blocked ? -300 : -650;
      f.onGround = false;
      if (!blocked) {
        f.stun(now, 420);
        f.flashUntil = now + 120;
      }
      this.fx.text(f.x, f.y - f.height - 50, `-${Math.ceil(d)}`, 0xff4fb8, 36);
      this.fx.burst(f.x, f.y - f.height / 2, 20, c.color, 600, 7, 900);
      this.fx.shake(12);
      this.hitstop = Math.max(this.hitstop, 70);
      sfx.carHit(f.x);
      sfx.say('Hit and run!', 3, { cooldown: 3000 });
    }
    if ((c.dir > 0 && c.x > v.right + 80) || (c.dir < 0 && c.x + CAR_W < v.x - 80)) {
      this.car = null;
      this.nextCarAt = now + 3500 + Math.random() * 3500;
    }
  }

  /** Спорткар: пиксельный кузов, стёкла, фары, колёса; перед выездом — мигающее предупреждение */
  private drawCar() {
    const g = this.carG;
    g.clear();
    const c = this.car;
    if (!c || this.arena.id !== 'beach') return;
    const now = this.now;
    if (now < c.at) {
      // предупреждение у края, откуда выедет машина
      if (Math.floor(now / 120) % 2 === 0) {
        const ex = c.dir > 0 ? Math.max(game.view.x, 0) + 30 : Math.min(game.view.right, W) - 90;
        g.poly([ex + 30, GROUND_Y - 120, ex + 60, GROUND_Y - 66, ex, GROUND_Y - 66], true).fill(0xffd34d).stroke({ width: 3, color: 0x111111 });
        g.rect(ex + 27, GROUND_Y - 105, 6, 21).fill(0x111111);
        g.rect(ex + 27, GROUND_Y - 78, 6, 6).fill(0x111111);
        // свет фар по дороге
        const lx = c.dir > 0 ? game.view.x : game.view.right - 200;
        g.rect(lx, GROUND_Y - 30, 200, 24).fill({ color: 0xfff6c0, alpha: 0.35 });
      }
      return;
    }
    const q = (n: number) => Math.round(n / 3) * 3;
    const x = q(c.x);
    const y = GROUND_Y;
    const f = (dx: number, w: number) => (c.dir > 0 ? x + dx : x + CAR_W - dx - w); // зеркалим по направлению
    g.rect(f(0, CAR_W), y - 36, CAR_W, 24).fill(c.color); // кузов
    g.rect(f(30, 72), y - 54, 72, 21).fill(c.color); // кабина
    g.rect(f(36, 30), y - 51, 30, 15).fill(0x2a1a4a); // стёкла
    g.rect(f(72, 24), y - 51, 24, 15).fill(0x2a1a4a);
    g.rect(f(0, CAR_W), y - 15, CAR_W, 6).fill(0x111111); // порог
    g.rect(f(CAR_W - 9, 9), y - 33, 9, 9).fill(0xfff6c0); // фары
    g.rect(f(0, 6), y - 33, 6, 9).fill(0xff2e2e); // стопы
    g.rect(f(0, CAR_W), y - 30, CAR_W, 3).fill({ color: 0xffffff, alpha: 0.5 }); // блик
    for (const wx of [24, CAR_W - 48]) {
      g.rect(f(wx, 27), y - 18, 27, 18).fill(0x111111);
      g.rect(f(wx + 9, 9), y - 12, 9, 9).fill(0x9aa4b8);
    }
    // полосы скорости позади
    const back = c.dir > 0 ? x - 10 : x + CAR_W + 10;
    for (let k = 0; k < 4; k++) g.rect(c.dir > 0 ? back - 60 - k * 20 : back + k * 20, y - 48 + k * 12, 60, 3).fill({ color: 0xffffff, alpha: 0.5 });
  }


  private updateArenaEvents(now: number) {
    const mods = this.arena.mods;
    // конвейер: раз в 5–7 с разворачивается
    if (!mods.conveyor || this.transition) {
      this.nextBeltFlip = now + 5000 + Math.random() * 2000;
    } else if (now >= this.nextBeltFlip) {
      this.beltDir *= -1;
      this.nextBeltFlip = now + 5000 + Math.random() * 2000;
      this.fx.text(W / 2, 175, `${this.beltDir < 0 ? '← ' : ''}${t('popReverse')}${this.beltDir > 0 ? ' →' : ''}`, 0xffc21a, 34);
      sfx.beltFlip();
      sfx.say('Reverse!', 2, { cooldown: 3000 });
    }
    // вулкан: гейзер под случайным бойцом, предупреждение 0.9 с
    if (!mods.geysers || this.transition) {
      this.geyser = null;
      this.nextGeyserAt = now + 1500;
      return;
    }
    if (!this.geyser && now >= this.nextGeyserAt) {
      const target = this.fighters[Math.random() < 0.5 ? 0 : 1];
      const x = Math.round(Math.max(90, Math.min(W - 90, target.x + (Math.random() * 2 - 1) * 110)) / 3) * 3;
      this.geyser = { x, at: now + GEYSER_WARN_MS, hit: false };
      sfx.geyserWarn(x);
    }
    const gz = this.geyser;
    if (gz && !gz.hit && now >= gz.at) {
      gz.hit = true;
      for (const f of this.fighters) {
        if (Math.abs(f.x - gz.x) > 62 || f.y < GROUND_Y - 220) continue;
        const blocked = f.blocking;
        const d = blocked ? GEYSER_DAMAGE * (1 - COMBAT.blockReduction) : GEYSER_DAMAGE;
        this.damage(f, d);
        f.vy = blocked ? -380 : -980;
        f.onGround = false;
        if (!blocked) {
          f.stun(now, 320);
          f.flashUntil = now + 120;
        }
        this.fx.text(f.x, f.y - f.height - 50, `-${Math.ceil(d)}`, 0xff8c1a, 32);
      }
      this.fx.burst(gz.x, GROUND_Y - 10, 30, 0xff6a1f, 700, 9, 1100);
      this.fx.burst(gz.x, GROUND_Y - 10, 16, 0xffd34d, 500, 7, 1100);
      this.fx.text(gz.x, GROUND_Y - 260, t('popEruption'), 0xff8c1a, 30);
      this.fx.shake(10);
      sfx.geyser(gz.x);
      sfx.say('Eruption!', 2, { cooldown: 4000 });
    }
    if (gz && now > gz.at + 650) {
      this.geyser = null;
      this.nextGeyserAt = now + 1800 + Math.random() * 1600;
    }
  }

  /** Анимации поверх фона: гейзеры, лента, пузыри, электродуга, конфетти, огни казино */
  private drawArenaFx(dt: number) {
    const g = this.arenaFxG;
    g.clear();
    if (this.transition && !this.transition.swapped) return;
    const v = game.view;
    const now = this.now;
    const q = (n: number) => Math.round(n / 3) * 3;
    switch (this.arena.id) {
      case 'volcano': {
        const gz = this.geyser;
        if (gz && !gz.hit) {
          // предупреждение: пол раскаляется и пузырится
          const k = 1 - (gz.at - now) / GEYSER_WARN_MS;
          const pulse = 0.4 + 0.4 * Math.sin(now / 50);
          g.rect(gz.x - 48, GROUND_Y - 3, 96, 9).fill({ color: 0xff6a1f, alpha: 0.5 + 0.5 * k * pulse });
          for (let i = 0; i < 4; i++) g.rect(q(gz.x - 40 + Math.random() * 80), q(GROUND_Y - 6 - Math.random() * 40 * k), 6, 6).fill(0xffa62e);
        } else if (gz && gz.hit) {
          // столб лавы
          const age = now - gz.at;
          const h = Math.min(1, age / 120) * (1 - Math.max(0, (age - 350) / 300)) * 330;
          for (let y = 0; y < h; y += 12) {
            const w = 66 - (y / 330) * 24 + Math.random() * 12;
            g.rect(q(gz.x - w / 2), q(GROUND_Y - y - 12), q(w), 12).fill(y % 24 === 0 ? 0xff6a1f : 0xffa62e);
          }
          if (h > 30) g.rect(q(gz.x - 18), q(GROUND_Y - h), 36, 18).fill(0xffd34d);
        }
        break;
      }
      case 'factory': {
        // бегущие стрелки на ленте
        const step = 90;
        const off = ((now * this.beltDir * 0.13) % step + step) % step;
        for (let x = q(v.x) - step; x < v.right + step; x += step) {
          const ax = q(x + off);
          const d = this.beltDir;
          g.poly([ax, GROUND_Y + 9, ax + 18 * d, GROUND_Y + 18, ax, GROUND_Y + 27], true).fill({ color: 0xffc21a, alpha: 0.7 });
        }
        break;
      }
      case 'water': {
        if (this.bubbles.length === 0) for (let i = 0; i < 28; i++) this.bubbles.push({ x: v.x + Math.random() * v.width, y: v.y + Math.random() * v.height, v: 40 + Math.random() * 80, s: 3 + Math.floor(Math.random() * 3) * 3 });
        for (const b of this.bubbles) {
          b.y -= (b.v * dt) / 1000;
          b.x += Math.sin(now / 400 + b.v) * 0.4;
          if (b.y < v.y - 20) {
            b.y = v.bottom + 10;
            b.x = v.x + Math.random() * v.width;
          }
          g.rect(q(b.x), q(b.y), b.s, b.s).stroke({ width: 2, color: 0xbfefff, alpha: 0.7 });
        }
        break;
      }
      case 'magnet': {
        const [a, b] = this.fighters;
        if (Math.abs(a.x - b.x) > 90) {
          // электрическая дуга между бойцами
          const ax = a.x, ay = a.y - a.height * 0.55, bx = b.x, by = b.y - b.height * 0.55;
          const n = 10;
          let px = ax, py = ay;
          for (let i = 1; i <= n; i++) {
            const k = i / n;
            const nx = ax + (bx - ax) * k;
            const ny = ay + (by - ay) * k + (i < n ? (Math.random() * 2 - 1) * 18 : 0);
            g.moveTo(q(px), q(py)).lineTo(q(nx), q(ny)).stroke({ width: 3, color: 0x7af0ff, alpha: 0.5 + Math.random() * 0.4 });
            px = nx;
            py = ny;
          }
        }
        break;
      }
      case 'circus': {
        if (Math.random() < 0.3) this.confetti.push({ x: v.x + Math.random() * v.width, y: v.y - 10, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 60, c: [0xff2e63, 0xffd34d, 0x4dffea, 0x9b4dff][Math.floor(Math.random() * 4)] });
        for (const c of this.confetti) {
          c.x += (c.vx * dt) / 1000;
          c.y += (c.vy * dt) / 1000;
          g.rect(q(c.x), q(c.y), 6, 3).fill(c.c);
        }
        this.confetti = this.confetti.filter((c) => c.y < GROUND_Y);
        break;
      }
      case 'sewer': {
        // капли с труб и всплески
        if (Math.random() < 0.06) {
          const pipes = [180, 640, 1100];
          this.drips.push({ x: pipes[Math.floor(Math.random() * pipes.length)], y: 204, vy: 0 });
        }
        for (const d of this.drips) {
          d.vy += 1800 * (dt / 1000);
          d.y += d.vy * (dt / 1000);
          g.rect(q(d.x - 3), q(d.y), 6, 9).fill(0x9fdc6a);
          if (d.y >= GROUND_Y - 6) {
            for (let k = -1; k <= 1; k += 2) g.rect(q(d.x + k * 12), GROUND_Y - 9, 6, 3).fill(0x9fdc6a);
            if (Math.random() < 0.3) sfx.drip(d.x);
          }
        }
        this.drips = this.drips.filter((d) => d.y < GROUND_Y - 6);
        // зелёная вонь над бойцами — волнистые «струйки»
        for (const f of this.fighters) {
          for (let k = 0; k < 3; k++) {
            const ph = ((now / 900 + k / 3) % 1);
            const y = f.y - f.height - 10 - ph * 70;
            const x = f.x + Math.sin(now / 200 + k * 2) * 12 + (k - 1) * 14;
            g.rect(q(x), q(y), 6, 6).fill({ color: 0x8fdc4a, alpha: 0.7 * (1 - ph) });
          }
        }
        // испарения над стоком
        for (let i = 0; i < 6; i++) {
          const ph = ((now / 2600 + i / 6) % 1);
          const x = v.x + ((i * 233 + now * 0.02) % v.width);
          g.rect(q(x), q(GROUND_Y + 40 - ph * 120), q(60 + 20 * Math.sin(i)), 12).fill({ color: 0x7ab83a, alpha: 0.18 * (1 - ph) });
        }
        break;
      }
      case 'casino': {
        // бегущие огни гирлянды
        const phase = Math.floor(now / 140);
        for (let x = q(v.x), i = 0; x < v.right; x += 30, i++) {
          g.rect(x, 36, 12, 12).fill((i + phase) % 3 === 0 ? 0xffd700 : 0x5a3a10);
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------------ рокировка

  private nextSwapAt = SWAP_FIRST_MIN + Math.random() * (SWAP_FIRST_MAX - SWAP_FIRST_MIN);
  private swapWarned = false;
  private fighterGlitch = new GlitchFilter({ slices: 8, offset: 18, fillMode: 0, red: [-6, 0], blue: [6, 0] });

  /** В случайный момент бойцы меняются местами (с предупреждением за 0.7 с) */
  private updateSwap(now: number) {
    if (this.transition) {
      if (now > this.nextSwapAt - SWAP_WARN_MS) this.nextSwapAt = now + SWAP_WARN_MS + 1500;
      return;
    }
    const [a, b] = this.fighters;
    if (!this.swapWarned && now >= this.nextSwapAt - SWAP_WARN_MS) {
      this.swapWarned = true;
      sfx.swapWarn();
      for (const f of this.fighters) this.fx.text(f.x, f.y - f.height - 70, '⇄', 0xff4dd2, 40);
    }
    if (now >= this.nextSwapAt) {
      this.swapWarned = false;
      this.nextSwapAt = now + SWAP_MIN + Math.random() * (SWAP_MAX - SWAP_MIN);
      const keys = ['x', 'y', 'vx', 'vy', 'kbx', 'onGround', 'parachute'] as const;
      for (const k of keys) {
        const tmp = a[k];
        (a as unknown as Record<string, unknown>)[k] = b[k];
        (b as unknown as Record<string, unknown>)[k] = tmp;
      }
      for (const f of this.fighters) {
        this.fx.burst(f.x, f.y - f.height / 2, 18, 0xff4dd2, 420, 6, 600);
        this.fx.burst(f.x, f.y - f.height / 2, 12, 0x2fd4ff, 320, 6, 600);
        this.fx.ring(f.x, f.y - f.height / 2, 110, 0xff4dd2);
      }
      this.showBanner(t('popSwap'), '', 0xff4dd2, 900);
      this.bannerGlitchUntil = performance.now() + 400;
      this.flashAlpha = Math.max(this.flashAlpha, 0.25);
      this.fx.shake(9);
      sfx.swap(b.x, a.x);
      sfx.say('Swap!', 4, { pitch: 0.2 });
      this.lastSwapGlitchUntil = now + 250;
    }
    // бойцы «глючат» перед рокировкой и сразу после — но остаются видны
    const glitching = this.swapWarned || now < this.lastSwapGlitchUntil;
    for (const f of this.fighters) {
      const want = glitching ? [this.fighterGlitch] : null;
      if ((f.view.filters?.length ?? 0) !== (want?.length ?? 0)) f.view.filters = want;
    }
    if (glitching && this.glitchTick++ % 3 === 0) {
      this.fighterGlitch.seed = Math.random();
      this.fighterGlitch.refresh();
    }
  }
  private lastSwapGlitchUntil = 0;

  /** статистика боя для экрана результата */
  private stats: [FightStats, FightStats] = [
    { hits: 0, damage: 0, bestCombo: 0, blocked: 0 },
    { hits: 0, damage: 0, bestCombo: 0, blocked: 0 },
  ];

  private edgeBuf = [
    { pressed: false, released: false },
    { pressed: false, released: false },
  ];

  private bufferEdges(i: number, it: Intent) {
    this.edgeBuf[i].pressed ||= it.shiftPressed;
    this.edgeBuf[i].released ||= it.shiftReleased;
  }

  private controlCtx(i: number): ControlContext {
    return {
      now: this.now,
      self: this.fighters[i],
      foe: this.fighters[1 - i],
      items: this.items.pickables(),
      mines: this.items.mines(),
      dynamiteHolder: this.items.dynamite?.holder ?? null,
      mirror: this.arena.mirror,
      edges: this.arena.edges ?? null,
      // гейзер вот-вот ударит здесь — бот отходит
      danger: this.geyser && !this.geyser.hit ? this.geyser.x : null,
      // где сейчас машина и куда едет (бот прыгает)
      car: this.car && this.now >= this.car.at ? { x: this.car.x + (this.car.dir > 0 ? CAR_W : 0), dir: this.car.dir } : null,
    };
  }

  /** Бойцы не проходят друг сквозь друга (но можно перепрыгнуть). */
  private separate() {
    const [a, b] = this.fighters;
    const minD = FIGHTER.width - 6;
    const vOverlap = a.y - a.height < b.y - 10 && b.y - b.height < a.y - 10;
    const dx = b.x - a.x;
    if (!vOverlap || Math.abs(dx) >= minD) return;
    const s = Math.sign(dx) || (a.index === 0 ? 1 : -1);
    const push = (minD - Math.abs(dx)) / 2;
    a.x -= s * push;
    b.x += s * push;
    a.clampToArena();
    b.clampToArena();
    // если один упёрся в стену — двигаем второго
    const left = Math.abs(b.x - a.x);
    if (left < minD) {
      const atWall = (f: Fighter) => f.x <= 40 + FIGHTER.width / 2 + 1 || f.x >= W - 40 - FIGHTER.width / 2 - 1;
      if (atWall(a)) b.x = a.x + s * minD;
      else a.x = b.x - s * minD;
      a.clampToArena();
      b.clampToArena();
    }
  }

  // ------------------------------------------------------------------ бой

  private onAttackStart(f: Fighter) {
    const m = f.attack!.move;
    sfx.swing(m.id, f.x);
    // лёд: замёрзшие руки — из кулака сыплется иней
    if (this.arena.mods.attackSlow) this.fx.burst(f.x + f.facing * 30, f.y - f.height + 40, 6, 0xdff6ff, 160, 4, 300);
    if (m.id === 'combo') this.fx.text(f.x, f.y - f.height - 70, t('popCombo'), COLORS.accent, 26);
    if (m.id === 'power') this.fx.text(f.x, f.y - f.height - 70, t('popPower'), COLORS.hot, 34);
  }

  private onAttackHit(att: Fighter, idx: number) {
    const atk = att.attack!;
    const m = atk.move;
    const def = this.fighters[1 - att.index];
    const hb = att.hitbox(m);
    if (!overlap(hb, def.hurtbox())) {
      // промах из-за приседа — подсветим
      if (idx === 0 && def.crouching && m.zone === 'high' && Math.abs(def.x - att.x) < FIGHTER.width + m.range) {
        this.fx.text(def.x, def.y - def.height - 50, t('popDodge'), 0x9fe8ff, 24);
        sfx.dodge(def.x);
        sfx.say('Dodged!', 1, { cooldown: 3000 });
      }
      return;
    }
    const now = this.now;
    const mods = this.arena.mods;
    // правила арены: темнота больнее, луна и крыло отбрасывают сильнее
    let dmg = m.hits[idx] * atk.mult * (mods.damage ?? 1);
    // казино: каждый удар — лотерея
    if (mods.luck) {
      const roll = LUCK_TABLE[Math.floor(Math.random() * LUCK_TABLE.length)];
      dmg *= roll;
      if (roll !== 1) {
        const big = roll >= 3;
        this.fx.text(def.x, def.y - def.height - 80, big ? t('popJackpot') : `×${roll}`, roll < 1 ? 0x9a9ab0 : 0xffd700, big ? 40 : 28);
        sfx.casino(roll, def.x);
        if (big) {
          sfx.say('Jackpot!', 3, { pitch: 0.25 });
          this.fx.burst(def.x, def.y - def.height / 2, 24, 0xffd700, 500, 6, 900);
        }
      }
    }
    // сильно отбрасывает только последний удар серии, иначе комбо «теряет» удары
    const last = idx === m.hits.length - 1;
    const kb = (last ? m.knockback : 50) * (mods.knockback ?? 1);
    const hx = def.x - att.facing * 20;
    const hy = (hb.y0 + hb.y1) / 2;
    const st = this.stats[att.index];
    st.hits++;
    st.bestCombo = Math.max(st.bestCombo, atk.level);
    if (def.blocking) {
      this.stats[def.index].blocked++;
      dmg *= 1 - COMBAT.blockReduction;
      def.kbx = att.facing * kb * 0.35;
      st.damage += Math.min(dmg, def.hp); // считаем реально снятые HP
      this.damage(def, dmg);
      sfx.block(def.x);
      sfx.say('Blocked!', 1, { cooldown: 3500 });
      this.fx.burst(hx, hy, 10, 0x9fe8ff, 300, 5);
      this.fx.text(def.x, def.y - def.height - 40, `-${Math.ceil(dmg)}`, 0x9fe8ff, 24);
      this.fx.shake(m.shake * 0.4);
    } else {
      st.damage += Math.min(dmg, def.hp);
      this.damage(def, dmg);
      def.kbx = att.facing * kb;
      if (!last) att.kbx = att.facing * 60; // дожимаем вплотную
      if (m.id === 'power') {
        def.vy = -560;
        def.onGround = false;
      } else if (mods.launch && def.onGround) {
        // луна: даже обычный удар подбрасывает
        def.vy = -mods.launch;
        def.onGround = false;
      }
      def.flashUntil = now + 90;
      def.stun(now, m.id === 'power' ? COMBAT.powerHitstunMs : m.id === 'sweep' ? 520 : COMBAT.hitstunMs);
      sfx.hit(m.id === 'power' ? 3 : m.id === 'combo' || m.id === 'sweep' || m.id === 'air' ? 2 : 1, def.x, atk.mult > 1);
      if (m.id === 'sweep') {
        // подсечка: сбивает с ног — подбрасывает и дольше оглушает
        def.vy = -260;
        def.onGround = false;
        this.fx.text(def.x, def.y - def.height - 80, t('popSweep'), 0xffd34d, 28);
        sfx.say('Sweep!', 2, { cooldown: 3000 });
      } else if (m.id === 'air') {
        this.fx.text(def.x, def.y - def.height - 80, t('popAirKick'), 0xffd34d, 28);
        sfx.say('Flying kick!', 2, { cooldown: 3000 });
      }
      // диктор: только на попавших сериях (промахи не хвалим)
      if (m.id === 'power') sfx.say(atk.mult > 1 ? 'Mega power!' : 'POWER!', 3, { pitch: 0.2, rate: 0.95 });
      else if (m.id === 'combo') sfx.say(atk.mult > 1 ? 'Double damage combo!' : 'Combo!', 2, { cooldown: 1500 });
      else if (m.id === 'double') sfx.say('Double!', 1, { cooldown: 2500 });
      this.fx.burst(hx, hy, m.id === 'power' ? 28 : 12, atk.mult > 1 ? 0xff3030 : 0xffffff, m.id === 'power' ? 700 : 380, 7);
      this.fx.text(def.x, def.y - def.height - 40, `-${Math.ceil(dmg)}`, atk.mult > 1 ? 0xff4040 : 0xffffff, m.id === 'power' ? 44 : 30);
      this.fx.shake(m.shake * (atk.mult > 1 ? 1.5 : 1));
      this.hitstop = Math.max(this.hitstop, m.hitstopMs);
      if (m.id === 'power') this.fx.ring(hx, hy, 90, 0xffffff);
    }
    // зеркало: часть урона отражается в атакующего (и в блок тоже)
    if (mods.reflect) {
      const back = dmg * mods.reflect;
      this.damage(att, back);
      this.fx.text(att.x, att.y - att.height - 40, `↩ -${back.toFixed(1)}`, 0xff4dd2, 22);
      this.fx.burst(att.x, att.y - att.height / 2, 6, 0xff4dd2, 220, 5, 400);
    }
  }

  private damage(f: Fighter, dmg: number) {
    f.hp = Math.max(0, f.hp - dmg);
  }

  private explode(x: number, y: number, radius: number, dmg: number) {
    const now = this.now;
    for (const f of this.fighters) {
      const cx = f.x;
      const cy = f.y - f.height / 2;
      const d = Math.hypot(cx - x, cy - y);
      if (d > radius) continue;
      const blocked = f.blocking;
      this.damage(f, blocked ? dmg * (1 - COMBAT.blockReduction) : dmg);
      const s = Math.sign(cx - x) || (f.index === 0 ? -1 : 1);
      f.kbx = s * (blocked ? 400 : 950);
      if (!blocked) {
        f.vy = -720;
        f.onGround = false;
        f.stun(now, 450);
        f.flashUntil = now + 120;
      }
      this.fx.text(f.x, f.y - f.height - 40, `-${Math.ceil(blocked ? dmg * (1 - COMBAT.blockReduction) : dmg)}`, 0xff8c1a, 40);
    }
    sfx.explosion(x);
    sfx.say('Boom!', 3, { pitch: 0.15, cooldown: 800 });
    this.fx.burst(x, y, 40, 0xff8c1a, 800, 10, 900);
    this.fx.burst(x, y, 25, 0xffe14d, 500, 8, 900);
    this.fx.burst(x, y, 15, 0x555555, 300, 14, -200);
    this.fx.ring(x, y, radius, 0xffd54d);
    this.fx.shake(22);
    this.flashAlpha = 0.7;
    this.hitstop = Math.max(this.hitstop, 90);
  }

  private checkEnd() {
    const [a, b] = this.fighters;
    const hp: [number, number] = [Math.ceil(a.hp), Math.ceil(b.hp)];
    let winner: 0 | 1 | -1;
    let byKo: boolean;
    if (a.hp <= 0 || b.hp <= 0) {
      winner = a.hp <= 0 && b.hp <= 0 ? -1 : a.hp <= 0 ? 1 : 0;
      byKo = true;
    } else if (this.roundLeft <= 0) {
      this.roundLeft = 0;
      winner = Math.abs(a.hp - b.hp) < 0.5 ? -1 : a.hp > b.hp ? 0 : 1;
      byKo = false;
    } else {
      return;
    }
    // очко за раунд; матч — до ROUNDS_TO_WIN побед (ничья в раунде — переигровка, но не бесконечно)
    if (winner !== -1) this.roundsWon[winner]++;
    const champ = this.roundsWon[0] >= ROUNDS_TO_WIN ? 0 : this.roundsWon[1] >= ROUNDS_TO_WIN ? 1 : -1;
    const matchOver = champ !== -1 || this.roundNo >= MAX_ROUNDS;
    const sub = winner === -1 ? t('draw') : `${this.skinNames[winner]} ${t('takesRound')}`;
    this.showBanner(byKo ? t('ko') : t('timeUp'), matchOver ? '' : sub, byKo ? COLORS.hot : COLORS.accent, 1900);
    sfx.ko();
    sfx.say(byKo ? 'K.O.!' : 'Time!', 5, { pitch: 0.1, rate: 0.8 });
    this.phase = 'end';
    music.stop(0.6);
    this.endRealMs = 0;
    this.fx.shake(18);
    if (matchOver) {
      const w = champ !== -1 ? champ : this.roundsWon[0] === this.roundsWon[1] ? -1 : this.roundsWon[0] > this.roundsWon[1] ? 0 : 1;
      this.endResult = { mode: this.mode, skins: this.skinIds, winner: w, byKo, hp, stats: this.stats, rounds: [this.roundsWon[0], this.roundsWon[1]] };
    } else {
      this.nextRoundPending = true;
    }
  }

  // ------------------------------------------------------------------ раунды

  private roundsWon = [0, 0];
  private skinNames: [string, string] = ['', ''];
  private roundNo = 1;
  private nextRoundPending = false;
  private introAt = 0;

  /** Следующий раунд: HP и позиции заново, поле чистое, новая случайная арена */
  private startNextRound() {
    const now = this.now;
    this.nextRoundPending = false;
    this.roundNo++;
    this.phase = 'intro';
    this.introAt = now;
    this.fightSfx = true;
    this.roundLeft = ROUND.timeSec * 1000;
    this.lastTickSec = 99;
    this.chip = [FIGHTER.hp, FIGHTER.hp];
    for (const f of this.fighters) {
      f.resetForRound();
      f.view.filters = null;
    }
    this.items.clear(now);
    // все события арен — с нуля
    this.transition = null;
    this.bg.filters = null;
    this.gust = null;
    this.nextGustAt = Infinity;
    this.geyser = null;
    this.car = null;
    this.bird = null;
    this.gifts = [];
    this.dung = [];
    this.farmSeeded = false;
    this.swapWarned = false;
    this.nextSwapAt = now + SWAP_FIRST_MIN + Math.random() * (SWAP_FIRST_MAX - SWAP_FIRST_MIN);
    // новая случайная арена (не та же самая)
    const options = ARENAS.filter((a) => a.id !== this.arena.id);
    this.arena = options[Math.floor(Math.random() * options.length)];
    const old = this.bgTex;
    this.bgTex = this.renderArena();
    this.bg.texture = this.bgTex;
    old?.destroy(true);
    this.updateArenaLabel();
    this.nextArenaAt = now + ARENA.firstChangeMinMs + Math.random() * (ARENA.firstChangeMaxMs - ARENA.firstChangeMinMs);
    music.play(this.arena.id);
    const final = this.roundsWon[0] === ROUNDS_TO_WIN - 1 && this.roundsWon[1] === ROUNDS_TO_WIN - 1;
    this.showBanner(final ? t('finalRound') : `${t('round')} ${this.roundNo}`, t('fight'), final ? COLORS.hot : COLORS.accent, 1300);
    sfx.fight();
    sfx.say(final ? 'Final round... Fight!' : `Round ${['one', 'two', 'three', 'four', 'five'][this.roundNo - 1] ?? this.roundNo}... Fight!`, 4, { pitch: 0.25, rate: 1.0 });
  }

  // ------------------------------------------------------------------ арены

  private updateArena(now: number) {
    if (!this.transition && now >= this.nextArenaAt) {
      const options = ARENAS.filter((a) => a.id !== this.arena.id);
      const next = options[Math.floor(Math.random() * options.length)];
      // новую арену рисуем заранее, чтобы старый и новый фон успели «побороться»
      this.transition = { start: now, next, swapped: false, oldTex: this.bgTex!, newTex: this.renderArena(next), nextFlick: now };
      this.bg.filters = [this.glitch]; // глич только на фоне
      sfx.shift();
      sfx.announce(); // «Bull... SHIFT!» низким голосом
    }
    const tr = this.transition;
    if (tr) {
      const p = (now - tr.start) / ARENA.transitionMs;
      if (!tr.swapped && p >= 0.5) {
        tr.swapped = true;
        this.arena = tr.next;
        // попали на крыло, стоя у стены, — мягко переносим на крыло, падать «без вины» нечестно
        if (this.arena.edges) {
          const [L, R] = this.arena.edges;
          for (const f of this.fighters) f.x = Math.max(L + 50, Math.min(R - 50, f.x));
        }
        music.play(this.arena.id);
        this.updateArenaLabel();
        this.showBanner(`SHIFT → ${t(this.arena.name)}`, t(this.arena.desc), this.arena.accent, 1600);
        this.bannerGlitchUntil = performance.now() + 500;
        this.fx.shake(12);
        this.flashAlpha = Math.max(this.flashAlpha, 0.3);
      }
      // мигание: старый и новый фон перебивают друг друга, после 65% остаётся новый
      if (p < 0.65 && now >= tr.nextFlick) {
        const showNew = p > 0.2 && Math.random() < (p < 0.5 ? 0.4 : 0.75);
        this.bg.texture = showNew ? tr.newTex : tr.oldTex;
        tr.nextFlick = now + 40 + Math.random() * 70;
      } else if (p >= 0.65) {
        this.bg.texture = tr.newTex;
      }
      if (p >= 1) {
        this.bg.texture = tr.newTex;
        tr.oldTex.destroy(true);
        this.bgTex = tr.newTex;
        this.transition = null;
        this.bg.filters = null; // без фильтра пиксели снова чёткие
        this.nextArenaAt = this.randArenaDelay();
      }
    }
  }

  /** Глич-переход: сдвиг полос и RGB (фильтр), цифровые блоки, полосы-разрывы, сканлайны, дрожь HUD */
  private drawTransition() {
    const g = this.wipe;
    g.clear();
    const tr = this.transition;
    if (!tr) return;
    const p = Math.min(1, (this.now - tr.start) / ARENA.transitionMs);
    // сила глича: пик в середине + случайные всплески
    const k = Math.min(1, Math.sin(p * Math.PI) * 1.15 + (Math.random() < 0.15 ? 0.3 : 0));
    const q = (v: number) => Math.round(v / 3) * 3;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const v = game.view; // артефакты — на всё видимое окно

    // фильтр: новые полосы каждые 2 кадра, каналы цвета разъезжаются
    if (this.glitchTick++ % 2 === 0) {
      this.glitch.slices = 4 + Math.floor(k * 16);
      this.glitch.offset = 10 + k * 110;
      this.glitch.seed = Math.random();
      this.glitch.refresh();
      const ch = () => [q(rand(-1, 1) * 18 * k), q(rand(-1, 1) * 6 * k)];
      this.glitch.red = ch();
      this.glitch.green = ch();
      this.glitch.blue = ch();
    }

    const colors = [tr.next.accent, this.arena === tr.next ? 0xffffff : 0x000000, 0xff2e63, 0x2fd4ff, 0x000000, 0xffffff];
    // цифровые блоки-артефакты
    const blocks = Math.floor(k * 14);
    for (let i = 0; i < blocks; i++) {
      const w = q(rand(12, 160));
      const h = q(rand(3, 36));
      g.rect(q(rand(v.x, v.right - w)), q(rand(v.y, v.bottom - h)), w, h).fill({ color: colors[i % colors.length], alpha: rand(0.45, 0.9) });
    }
    // горизонтальные разрывы на всю ширину
    const tears = Math.floor(k * 4);
    for (let i = 0; i < tears; i++) {
      g.rect(v.x, q(rand(v.y, v.bottom)), v.width, q(rand(3, 9))).fill({ color: colors[(i * 2) % colors.length], alpha: rand(0.25, 0.6) });
    }
    // сканлайны
    for (let y = q(v.y); y < v.bottom; y += 6) g.rect(v.x, y, v.width, 3).fill({ color: 0x000000, alpha: 0.18 * k });
    this.fx.shake(2 * k);
  }

  private drawDarkness(dt: number) {
    const target = this.arena.dark ? 1 : 0;
    this.darkAlpha += (target - this.darkAlpha) * Math.min(1, dt / 200);
    const vis = this.darkAlpha > 0.02;
    this.darkA.visible = this.darkB.visible = vis;
    if (!vis) return;
    this.darkA.alpha = this.darkB.alpha = this.darkAlpha;
    const ma = this.maskA;
    const mb = this.maskB;
    ma.clear();
    mb.clear();
    for (const f of this.fighters) {
      const cy = f.y - f.height / 2 - 10;
      ma.circle(f.x, cy, 150).fill(0xffffff);
      mb.circle(f.x, cy, 200).fill(0xffffff);
    }
    // предметы слегка видно
    for (const it of this.items.pickables()) {
      ma.circle(it.x, it.y, 34).fill(0xffffff);
      mb.circle(it.x, it.y, 56).fill(0xffffff);
    }
    for (const m of this.items.mines()) mb.circle(m.x, GROUND_Y - 10, 26).fill(0xffffff);
  }

  // ------------------------------------------------------------------ HUD

  private drawHud(dt: number) {
    const g = this.hudG;
    g.clear();
    const barW = 500;
    const barH = 30;
    const y = 26;
    for (const f of this.fighters) {
      const i = f.index;
      this.chip[i] += (Math.max(0, f.hp) - this.chip[i]) * Math.min(1, dt / 350);
      if (this.chip[i] < f.hp) this.chip[i] = f.hp;
      const x = i === 0 ? 40 : W - 40 - barW;
      const k = Math.max(0, f.hp) / FIGHTER.hp;
      const kc = this.chip[i] / FIGHTER.hp;
      pixelBox(g, x - 6, y - 6, barW + 12, barH + 12, 0x000000, 0xffffff, 3);
      g.rect(x, y, barW, barH).fill(0x3a1020);
      const low = k < 0.25 && Math.sin(this.now / 90) > 0;
      if (i === 0) {
        g.rect(x + barW * (1 - kc), y, barW * kc, barH).fill(0xffffff);
        g.rect(x + barW * (1 - k), y, barW * k, barH).fill(low ? 0xff2e63 : f.color);
      } else {
        g.rect(x, y, barW * kc, barH).fill(0xffffff);
        g.rect(x, y, barW * k, barH).fill(low ? 0xff2e63 : f.color);
      }
      g.rect(x, y, barW, 6).fill({ color: 0xffffff, alpha: 0.3 });
      for (let sx = x + 50; sx < x + barW; sx += 50) g.rect(sx, y, 3, barH).fill({ color: 0x000000, alpha: 0.35 }); // деления по 10 HP

      // статусы
      const st: string[] = [];
      const sec = (until: number) => Math.ceil((until - this.now) / 1000);
      if (f.dmgBoost) st.push('x2');
      if (this.now < f.speedUntil) st.push(`⚡${sec(f.speedUntil)}`);
      if (this.now < f.poisonUntil) st.push(`☠${sec(f.poisonUntil)}`);
      if (this.now < f.stickyUntil) st.push(`⌨${sec(f.stickyUntil)}`);
      if (this.items.dynamite?.holder === f) st.push('🧨');
      const s = st.join('  ');
      if (this.statusText[i].text !== s) this.statusText[i].text = s;
    }
    // выигранные раунды — квадратики у внутренних концов полосок HP
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k < ROUNDS_TO_WIN; k++) {
        const x = i === 0 ? 40 + 500 - 18 - k * 24 : W - 40 - 500 + k * 24;
        const won = k < this.roundsWon[i];
        g.rect(x, 64, 18, 18).fill(0x0c0a1f);
        g.rect(x + 3, 67, 12, 12).fill(won ? (i === 0 ? COLORS.p1 : COLORS.p2) : 0x2a2a3a);
      }
    }
    // таймер
    pixelBox(g, W / 2 - 48, 14, 96, 72, 0x0c0a1f, this.arena.accent, 3);
    const secLeft = String(Math.max(0, Math.ceil(this.roundLeft / 1000)));
    if (this.timerText.text !== secLeft) this.timerText.text = secLeft;
    this.timerText.style.fill = this.roundLeft < 10000 ? COLORS.hot : 0xffffff;
  }

  private drawBanner() {
    const now = performance.now();
    const vis = now < this.bannerUntil;
    this.banner.visible = this.bannerSub.visible = vis;
    // надпись «SHIFT → …» первые полсекунды тоже глючит
    const glitching = vis && now < this.bannerGlitchUntil;
    const want = glitching ? [this.bannerGlitch] : null;
    if ((this.banner.filters?.length ?? 0) !== (want?.length ?? 0)) this.banner.filters = this.bannerSub.filters = want;
    if (glitching && Math.floor(now / 33) % 2 === 0) {
      const k = (this.bannerGlitchUntil - now) / 500;
      this.bannerGlitch.offset = 6 + 30 * k;
      this.bannerGlitch.seed = Math.random();
      this.bannerGlitch.refresh();
      this.bannerGlitch.red = [Math.round((Math.random() * 2 - 1) * 10 * k), 0];
      this.bannerGlitch.blue = [Math.round((Math.random() * 2 - 1) * 10 * k), 0];
    }
    if (!vis) return;
    const age = now - this.bannerAt;
    const left = this.bannerUntil - now;
    const s = age < 150 ? 2 - age / 150 : 1;
    this.banner.scale.set(s * this.bannerFit);
    const a = left < 250 ? left / 250 : 1;
    this.banner.alpha = this.bannerSub.alpha = a;
    this.banner.rotation = Math.sin(age / 60) * 0.02;
  }
}
