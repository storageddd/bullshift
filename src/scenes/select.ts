import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { music } from '../core/music';
import { FRAME_H, FRAME_W, fighterTextures, getSkin, ORIGIN_X, ORIGIN_Y, Pose, SkinId, SKINS } from '../art/fighters';
import { H, W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { sfx } from '../core/sound';
import { Button, COLORS, FONT_BODY, fit, label, pixelBox } from '../core/ui';
import { t } from '../i18n';
import { BOT_LEVELS } from '../config';
import { getBotLevel, setBotLevel } from '../core/settings';
import { BattleScene, Mode } from '../battle/battleScene';
import { Backdrop } from './backdrop';
import { ModeScene } from './mode';

const KEYS = [
  { left: 'KeyA', right: 'KeyD', shift: 'ShiftLeft', keys: 'A / D', shiftName: 'L-SHIFT' },
  { left: 'ArrowLeft', right: 'ArrowRight', shift: 'ShiftRight', keys: '← / →', shiftName: 'R-SHIFT' },
];

interface Side {
  index: number;
  ready: boolean;
  readyAt: number;
  sprite: Sprite;
  name: Text;
  bio: Text;
  alt: Text;
  stamp: Text;
  dots: Graphics;
  x: number;
  color: number;
}

/** Выбор бойца: у каждого игрока своя панель, свои клавиши. В режиме с ботом бот выбирает сам. */
export class SelectScene implements Scene {
  view = new Container();
  private back = new Backdrop(0x120f26);
  private sides: Side[] = [];
  private time = 0;
  private lockUntil = performance.now() + 300;
  private botRollUntil = 0;
  private startAt = 0;

  constructor(private mode: Mode, initial: [SkinId, SkinId] = ['shifty', 'bully']) {
    music.play('select');
    sfx.say('Choose your fighter!', 2, { cooldown: 4000 });
    const v = this.view;
    v.addChild(this.back.view);
    const title = label(t('chooseFighter'), 60, COLORS.accent, { stroke: 9, maxWidth: 900 });
    title.position.set(W / 2, 56);
    v.addChild(title);

    const panelW = 560;
    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? 40 : W - 40 - panelW;
      const color = i === 0 ? COLORS.p1 : COLORS.p2;
      v.addChild(pixelBox(new Graphics(), x, 100, panelW, 540, 0x0c0a1f, color, 4, 0.85));
      const who = label(i === 0 ? (mode === 'bot' ? t('you') : t('p1')) : mode === 'bot' ? t('bot') : t('p2'), 28, color, { stroke: 6 });
      who.position.set(x + panelW / 2, 132);
      v.addChild(who);

      const sprite = new Sprite();
      sprite.anchor.set(ORIGIN_X / FRAME_W, (ORIGIN_Y + 1) / FRAME_H);
      sprite.position.set(x + panelW / 2 - (i === 0 ? 30 : -30), 470);
      v.addChild(sprite);

      const name = label('', 40, 0xffffff, { stroke: 7 });
      name.position.set(x + panelW / 2, 505);
      const bio = label('', 19, 0xccccdd, { font: FONT_BODY, stroke: 4 });
      bio.position.set(x + panelW / 2, 545);
      const alt = label(`(${t('altColors')})`, 16, 0x9fe8ff, { font: FONT_BODY, stroke: 3 });
      alt.position.set(x + panelW / 2, 470 - 300);
      const dots = new Graphics();
      dots.position.set(x + panelW / 2, 575);
      const hintText = i === 1 && mode === 'bot' ? t('botPicks') : t('selectHint').replace('{keys}', KEYS[i].keys).replace('{shift}', KEYS[i].shiftName);
      const hint = label(hintText, 17, 0xaaaacc, { font: FONT_BODY, stroke: 3, maxWidth: panelW - 30 });
      hint.position.set(x + panelW / 2, 612);
      const stamp = label(t('ready'), 64, COLORS.accent, { stroke: 10, maxWidth: panelW - 40 });
      stamp.position.set(x + panelW / 2, 300);
      stamp.rotation = -0.15;
      v.addChild(name, bio, alt, dots, hint);
      // у бота вместо подсказки — выбор сложности (стрелки ← / → или клик)
      if (i === 1 && mode === 'bot') {
        hint.visible = false;
        this.levelBtn = new Button('', 420, 44, () => this.changeLevel(1), COLORS.p2);
        this.levelBtn.position.set(x + panelW / 2, 610);
        v.addChild(this.levelBtn);
        this.refreshLevel();
      }

      const side: Side = { index: SKINS.findIndex((s) => s.id === initial[i]), ready: false, readyAt: 0, sprite, name, bio, alt, stamp, dots, x, color };
      this.sides.push(side);

      // стрелки мышью
      if (!(i === 1 && mode === 'bot')) {
        const l = new Button('◀', 56, 72, () => this.change(i, -1), color);
        l.position.set(x + 50, 330);
        const r = new Button('▶', 56, 72, () => this.change(i, 1), color);
        r.position.set(x + panelW - 50, 330);
        v.addChild(l, r);
      }
      v.addChild(stamp);
    }

    const backBtn = new Button(t('back'), 200, 54, () => game.go(() => new ModeScene()), 0xffffff);
    backBtn.position.set(W / 2, H - 38);
    v.addChild(backBtn);
    // клик по спрайту = готов
    this.sides.forEach((s, i) => {
      if (i === 1 && mode === 'bot') return;
      s.sprite.eventMode = 'static';
      s.sprite.cursor = 'pointer';
      s.sprite.on('pointertap', () => this.toggleReady(i));
    });
    this.refresh();
  }

  private levelBtn: Button | null = null;

  private changeLevel(d: number) {
    const i = BOT_LEVELS.indexOf(getBotLevel());
    setBotLevel(BOT_LEVELS[(i + d + BOT_LEVELS.length) % BOT_LEVELS.length]);
    sfx.select();
    this.refreshLevel();
  }

  private refreshLevel() {
    if (!this.levelBtn) return;
    const names = { easy: t('lvlEasy'), normal: t('lvlNormal'), hard: t('lvlHard') };
    this.levelBtn.setText(`${t('botLevel')}: ◀ ${names[getBotLevel()]} ▶`);
  }

  private change(i: number, d: number) {
    const s = this.sides[i];
    if (s.ready) {
      s.ready = false;
      this.startAt = 0;
    }
    s.index = (s.index + d + SKINS.length) % SKINS.length;
    sfx.voice(SKINS[s.index].id, i === 0 ? 300 : 980);
    sfx.say(SKINS[s.index].name.replace('-', ' '), 1, { interrupt: true, pitch: 0.3 });
    this.refresh();
  }

  private toggleReady(i: number) {
    const s = this.sides[i];
    s.ready = !s.ready;
    s.readyAt = this.time;
    if (s.ready) sfx.confirm();
    else this.startAt = 0;
    // бот «думает», когда игрок готов
    if (this.mode === 'bot' && i === 0 && s.ready) {
      this.botRollUntil = this.time + 900;
      this.sides[1].ready = false;
    }
  }

  private skinIds(): [SkinId, SkinId] {
    return [SKINS[this.sides[0].index].id, SKINS[this.sides[1].index].id];
  }

  private refresh() {
    const same = this.sides[0].index === this.sides[1].index;
    this.sides.forEach((s, i) => {
      const skin = getSkin(SKINS[s.index].id, i === 1 && same);
      s.name.text = skin.name;
      s.bio.text = t(skin.bio);
      fit(s.bio, 520);
      s.alt.visible = i === 1 && same;
      s.dots.clear();
      const n = SKINS.length;
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * 24;
        s.dots.rect(x - 6, -6, 12, 12).fill(k === s.index ? s.color : 0x3a3550);
      }
    });
  }

  update(dt: number) {
    this.time += dt;
    this.back.update(dt);
    const now = this.time;
    const unlocked = performance.now() > this.lockUntil;

    if (unlocked) {
      for (let i = 0; i < 2; i++) {
        if (i === 1 && this.mode === 'bot') {
          if (input.pressed('ArrowLeft')) this.changeLevel(-1);
          if (input.pressed('ArrowRight')) this.changeLevel(1);
          continue;
        }
        const k = KEYS[i];
        if (input.pressed(k.left)) this.change(i, -1);
        if (input.pressed(k.right)) this.change(i, 1);
        if (input.pressed(k.shift)) this.toggleReady(i);
      }
      if (this.mode === 'pvp' && input.pressed('Enter')) {
        for (let i = 0; i < 2; i++) if (!this.sides[i].ready) this.toggleReady(i);
      }
      if (this.mode === 'bot' && input.pressed('Enter') && !this.sides[0].ready) this.toggleReady(0);
      if (input.pressed('Escape')) game.go(() => new ModeScene());
    }

    // бот перебирает бойцов и останавливается на случайном
    if (this.mode === 'bot') {
      const bot = this.sides[1];
      if (this.botRollUntil > now) {
        if (Math.floor(now / 90) !== Math.floor((now - dt) / 90)) {
          bot.index = (bot.index + 1) % SKINS.length;
          sfx.tap();
          this.refresh();
        }
      } else if (this.botRollUntil > 0 && !bot.ready && this.sides[0].ready) {
        bot.index = Math.floor(Math.random() * SKINS.length);
        bot.ready = true;
        bot.readyAt = now;
        sfx.voice(SKINS[bot.index].id, 980);
        sfx.say(SKINS[bot.index].name.replace('-', ' '), 2, { interrupt: true, pitch: 0.3 });
        sfx.confirm();
        this.refresh();
      }
    }

    // анимация спрайтов
    const same = this.sides[0].index === this.sides[1].index;
    this.sides.forEach((s, i) => {
      const skin = getSkin(SKINS[s.index].id, i === 1 && same);
      const tex = fighterTextures(skin);
      let pose: Pose = Math.floor(now / 420) % 2 === 0 ? 'idle0' : 'idle1';
      if (s.ready) {
        const since = now - s.readyAt;
        pose = since < 200 ? 'windup' : since < 600 ? 'power' : pose;
      } else if (Math.floor(now / 2400 + i * 0.5) % 3 === 2 && (now / 300) % 1 < 0.5) {
        pose = 'punchHigh';
      }
      s.sprite.texture = tex.normal[pose];
      s.sprite.scale.set(i === 0 ? 5 : -5, 5);
      s.stamp.visible = s.ready;
      s.stamp.scale.set(s.ready && now - s.readyAt < 150 ? 1.6 - (now - s.readyAt) / 375 : 1);
    });

    if (this.sides[0].ready && this.sides[1].ready) {
      if (!this.startAt) {
        this.startAt = now + 900;
        sfx.say("Let's go!", 3, { pitch: 0.25 });
      }
      else if (now >= this.startAt) {
        const ids = this.skinIds();
        const mode = this.mode;
        game.go(() => new BattleScene(mode, ids));
        this.startAt = Infinity;
      }
    }
  }
}
