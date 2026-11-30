import { Container, Text } from 'pixi.js';
import { music } from '../core/music';
import { toggleFullscreen } from '../core/settings';
import { H, W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { sfx } from '../core/sound';
import { Button, ButtonList, COLORS, FONT_BODY, label } from '../core/ui';
import { getLang, LANG_NAMES, nextLang, t } from '../i18n';
import { Backdrop } from './backdrop';
import { HowToScene } from './howto';
import { ModeScene } from './mode';

/** Логотип bullSHIFT с «глитчем» — буквы SHIFT разъезжаются по RGB. */
export class Logo extends Container {
  private parts: Text[] = [];
  private time = 0;
  constructor(size = 150) {
    super();
    const bull = label('bull', size * 0.42, 0xffffff, { stroke: 8 });
    bull.anchor.set(1, 0.5);
    bull.position.set(0, size * 0.12);
    bull.style.fontStyle = 'italic';
    for (const c of [0xff2e63, 0x2fd4ff, COLORS.accent]) {
      const s = label('SHIFT', size, c, { stroke: c === COLORS.accent ? 10 : 0 });
      this.parts.push(s);
      this.addChild(s);
    }
    this.addChild(bull);
    bull.x = -this.parts[2].width / 2 - 8;
  }
  update(dt: number) {
    this.time += dt;
    const glitch = Math.sin(this.time / 900) > 0.85 ? 10 : 3;
    const j = () => (Math.random() * 2 - 1) * glitch;
    this.parts[0].position.set(-4 + j(), j() * 0.4);
    this.parts[1].position.set(4 + j(), j() * 0.4);
    this.parts[2].position.set(0, 0);
    this.parts[2].skew.x = Math.sin(this.time / 300) * 0.05;
  }
}

export class MenuScene implements Scene {
  view = new Container();
  private back = new Backdrop();
  private logo = new Logo();
  private list: ButtonList;

  constructor() {
    music.play('menu');
    this.view.addChild(this.back.view);
    this.logo.position.set(W / 2 + 90, 170);
    this.view.addChild(this.logo);

    const tag = label(t('tagline'), 24, 0xffffff, { font: FONT_BODY, stroke: 5, maxWidth: 1180 });
    tag.position.set(W / 2, 285);
    this.view.addChild(tag);

    const buttons = [
      new Button(t('play'), 380, 72, () => game.go(() => new ModeScene()), COLORS.accent),
      new Button(t('howto'), 380, 72, () => game.go(() => new HowToScene()), COLORS.p2),
    ];
    buttons.forEach((b, i) => {
      b.position.set(W / 2, 400 + i * 96);
      this.view.addChild(b);
    });
    this.list = new ButtonList(buttons);

    const hint = label(t('menuHint'), 18, 0xaaaacc, { font: FONT_BODY, stroke: 4, maxWidth: 820 });
    hint.position.set(W / 2, H - 30);
    this.view.addChild(hint);

    const langBtn = new Button(`◀ ${LANG_NAMES[getLang()]} ▶`, 250, 48, () => {
      nextLang();
      game.go(() => new MenuScene());
    }, 0xffffff);
    langBtn.position.set(W - 150, 50);
    this.view.addChild(langBtn);

    const fsBtn = new Button(t('fullscreen'), 250, 48, () => toggleFullscreen(), 0xffffff);
    fsBtn.position.set(150, 50);
    this.view.addChild(fsBtn);

    const credit = label('Game Off 2026 · theme: SHIFT', 16, 0x8888aa, { font: FONT_BODY, stroke: 3, anchorX: 0 });
    credit.position.set(26, 92); // под кнопкой полного экрана, чтобы не налезать на подсказку внизу
    this.view.addChild(credit);
  }

  update(dt: number) {
    this.back.update(dt);
    this.logo.update(dt);
    this.list.update();
    if (input.pressed('KeyL')) {
      sfx.select();
      nextLang();
      game.go(() => new MenuScene());
    }
  }
}
