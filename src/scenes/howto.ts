import { Container, Graphics, Sprite } from 'pixi.js';
import { music } from '../core/music';
import { W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { Button, ButtonList, COLORS, FONT_BODY, label, pixelBox } from '../core/ui';
import { StrKey, t } from '../i18n';
import { itemFrame, ITEM_KINDS, ITEM_TEXT, ItemKind, makeItemSprite } from '../battle/items';
import { Backdrop } from './backdrop';
import { MenuScene } from './menu';

function keycap(text: string, w = 44, color = 0xe6e6ee) {
  const c = new Container();
  const g = new Graphics();
  pixelBox(g, -w / 2 - 3, -25, w + 6, 52, 0x77778a, 0x0c0a1f, 3);
  g.rect(-w / 2, -22, w, 37).fill(color);
  const l = label(text, 18, 0x111122, { stroke: 0, font: 'Arial, sans-serif' });
  l.y = -2;
  c.addChild(g, l);
  return c;
}

function panel(x: number, y: number, w: number, h: number, color: number) {
  return pixelBox(new Graphics(), x, y, w, h, 0x0c0a1f, color, 3, 0.85);
}

export class HowToScene implements Scene {
  view = new Container();
  private back = new Backdrop(0x101826);
  private icons: Array<{ sp: Sprite; kind: ItemKind }> = [];
  private list: ButtonList;
  private time = 0;

  constructor() {
    music.play('menu');
    const v = this.view;
    v.addChild(this.back.view);
    const title = label(t('howto'), 52, COLORS.accent, { stroke: 8, maxWidth: 900 });
    title.position.set(W / 2, 42);
    v.addChild(title);

    // --- управление ---
    v.addChild(panel(30, 82, 610, 250, 0xffffff));
    const sides: Array<{ title: StrKey; color: number; x: number; keys: string[][]; shift: string }> = [
      { title: 'howLeft', color: COLORS.p1, x: 60, keys: [['A', 'D'], ['W'], ['S']], shift: 'L SHIFT' },
      { title: 'howRight', color: COLORS.p2, x: 345, keys: [['←', '→'], ['↑'], ['↓']], shift: 'R SHIFT' },
    ];
    const actions: StrKey[] = ['howMove', 'howJump', 'howCrouch'];
    for (const s of sides) {
      const h = label(t(s.title), 24, s.color, { anchorX: 0, stroke: 5, maxWidth: 270 });
      h.position.set(s.x, 108);
      v.addChild(h);
      s.keys.forEach((ks, row) => {
        ks.forEach((k, i) => {
          const kc = keycap(k);
          kc.position.set(s.x + 22 + i * 50, 152 + row * 44);
          v.addChild(kc);
        });
        const a = label(t(actions[row]), 18, 0xffffff, { anchorX: 0, font: FONT_BODY, stroke: 4, maxWidth: 150 });
        a.position.set(s.x + 122, 150 + row * 44);
        v.addChild(a);
      });
      const sk = keycap(s.shift, 120, COLORS.accent);
      sk.position.set(s.x + 60, 292);
      v.addChild(sk);
      const tap = label(t('howTap'), 15, 0xffffff, { anchorX: 0, font: FONT_BODY, stroke: 3, maxWidth: 152 });
      tap.position.set(s.x + 128, 280);
      const hold = label(t('howHold'), 15, 0x9fe8ff, { anchorX: 0, font: FONT_BODY, stroke: 3, maxWidth: 152 });
      hold.position.set(s.x + 128, 302);
      v.addChild(tap, hold);
    }

    // --- комбо ---
    v.addChild(panel(660, 82, 590, 250, COLORS.accent));
    const ch = label(t('howCombos'), 24, COLORS.accent, { anchorX: 0, stroke: 5, maxWidth: 540 });
    ch.position.set(686, 108);
    v.addChild(ch);
    (['howCombo1', 'howCombo2', 'howCombo3', 'howCombo4'] as StrKey[]).forEach((k, i) => {
      const pips = new Graphics();
      for (let p = 0; p <= i; p++) pips.circle(694 + p * 16, 152 + i * 36, 6).fill(i === 3 ? COLORS.hot : COLORS.accent).stroke({ width: 2, color: 0x000000 });
      v.addChild(pips);
      const l = label(t(k), 19, 0xffffff, { anchorX: 0, font: FONT_BODY, stroke: 4, maxWidth: 470 });
      l.position.set(766, 152 + i * 36);
      v.addChild(l);
    });
    const tip = label(t('howTip'), 16, 0x9fe8ff, { anchorX: 0, font: FONT_BODY, stroke: 3, wrap: 540, align: 'left' });
    tip.anchor.set(0, 0);
    tip.position.set(686, 286);
    v.addChild(tip);

    // --- предметы ---
    v.addChild(panel(30, 346, 1220, 250, COLORS.p1));
    const ih = label(t('howItems'), 24, COLORS.p1, { anchorX: 0, stroke: 5, maxWidth: 600 });
    ih.position.set(56, 372);
    v.addChild(ih);
    ITEM_KINDS.forEach((kind, i) => {
      const row = i < 4 ? 0 : 1;
      const col = i < 4 ? i : i - 4;
      const x = 80 + col * 300 + (row === 1 ? 150 : 0);
      const y = 440 + row * 96;
      const sp = makeItemSprite(kind);
      sp.position.set(x, y);
      this.icons.push({ sp, kind });
      v.addChild(sp);
      const [nk, dk] = ITEM_TEXT[kind];
      const n = label(t(nk), 20, 0xffffff, { anchorX: 0, stroke: 4, maxWidth: 210 });
      n.position.set(x + 40, y - 14);
      const d = label(t(dk), 14, 0xccccdd, { anchorX: 0, font: FONT_BODY, stroke: 3, wrap: 205, align: 'left' });
      d.anchor.set(0, 0);
      d.position.set(x + 40, y + 2);
      v.addChild(n, d);
    });

    // --- карты и предупреждение ---
    const maps = label(t('howMaps'), 13, 0xffffff, { font: FONT_BODY, stroke: 3, wrap: 1060 });
    maps.position.set(W / 2 - 90, 628);
    const win = label(t('howWin'), 13, 0xff9db3, { font: FONT_BODY, stroke: 3, wrap: 1000, maxWidth: 1040 });
    win.position.set(W / 2 - 90, 690);
    v.addChild(maps, win);

    const backBtn = new Button(t('back'), 170, 56, () => game.go(() => new MenuScene()), 0xffffff);
    backBtn.position.set(W - 120, 660);
    v.addChild(backBtn);
    this.list = new ButtonList([backBtn]);
  }

  update(dt: number) {
    this.time += dt;
    this.back.update(dt);
    for (const { sp, kind } of this.icons) sp.texture = itemFrame(kind, this.time, kind === 'mine');
    this.list.update();
    if (input.pressed('Escape')) game.go(() => new MenuScene());
  }
}
