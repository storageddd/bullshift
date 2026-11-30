import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { FRAME_H, FRAME_W, fighterTextures, getSkin, POSES, SKINS } from '../art/fighters';
import { chuteCanvasArt, chuteTexture, itemCanvas, itemTexture } from '../art/items';
import { PixelCanvas } from '../art/pixel';
import { H, W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { FONT_BODY, label } from '../core/ui';
import { t } from '../i18n';
import { ITEM_KINDS } from '../battle/items';
import { MenuScene } from './menu';

/**
 * Лист текстур: все сгенерированные спрайты. Открывается по адресу ?sheet.
 * ← / → — сменить бойца, Shift — альт-палитра, P — скачать PNG-атлас, Esc — в меню.
 */
export class SheetScene implements Scene {
  view = new Container();
  private poseSprites: Sprite[] = [];
  private title: Text;
  private skinIdx = 0;
  private alt = false;

  constructor() {
    const bg = new Graphics().rect(-700, -500, W + 1400, H + 1000).fill(0x15122e);
    for (let y = 0; y < H; y += 24) for (let x = (y / 24) % 2 ? 24 : 0; x < W; x += 48) bg.rect(x, y, 24, 24).fill(0x1b1738);
    this.view.addChild(bg);
    this.title = label('', 26, 0xffe14d, { anchorX: 0, stroke: 5 });
    this.title.position.set(20, 24);
    const help = label('← / → skin · SHIFT alt colors · P download PNG atlas · Esc menu', 16, 0xccccdd, { anchorX: 1, font: FONT_BODY, stroke: 3 });
    help.position.set(W - 20, 24);
    this.view.addChild(this.title, help);

    const perRow = 8;
    POSES.forEach((p, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const sp = new Sprite();
      sp.scale.set(2);
      sp.position.set(12 + col * 157, 50 + row * 160);
      this.view.addChild(sp);
      this.poseSprites.push(sp);
      const l = label(p, 13, 0xccccdd, { font: FONT_BODY, stroke: 3 });
      l.position.set(12 + col * 157 + 50, 50 + row * 160 + FRAME_H * 2 + 8);
      this.view.addChild(l);
    });

    ITEM_KINDS.forEach((k, i) => {
      for (let f = 0; f < 2; f++) {
        const sp = new Sprite(itemTexture(k, f));
        sp.scale.set(4);
        sp.position.set(30 + i * 150 + f * 70, 400 - 40 + 230);
        this.view.addChild(sp);
      }
    });
    const chute = new Sprite(chuteTexture());
    chute.scale.set(4);
    chute.position.set(1100, 590);
    this.view.addChild(chute);
    this.refresh();
  }

  private refresh() {
    const skin = getSkin(SKINS[this.skinIdx].id, this.alt);
    const tex = fighterTextures(skin);
    POSES.forEach((p, i) => (this.poseSprites[i].texture = tex.normal[p]));
    this.title.text = `${this.skinIdx + 1}/${SKINS.length}  ${skin.name}${this.alt ? ' (alt)' : ''} — ${t(skin.bio)}`;
  }

  /** Собрать все кадры всех скинов (и альт-палитр) в один PNG без масштабирования и скачать */
  private exportPng() {
    const rows = SKINS.length * 2;
    const atlas = new PixelCanvas(FRAME_W * POSES.length, FRAME_H * rows + 16 * 2);
    const blit = (src: PixelCanvas, ox: number, oy: number) => {
      for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c !== -1) atlas.set(ox + x, oy + y, c);
      }
    };
    SKINS.forEach((s, i) => {
      for (let a = 0; a < 2; a++) {
        const tex = fighterTextures(getSkin(s.id, a === 1));
        POSES.forEach((p, k) => blit(tex.canvases[p], k * FRAME_W, (i * 2 + a) * FRAME_H));
      }
    });
    const iy = FRAME_H * rows;
    ITEM_KINDS.forEach((k, i) => {
      blit(itemCanvas(k, 0), i * 16, iy);
      blit(itemCanvas(k, 1), i * 16, iy + 16);
    });
    blit(chuteCanvasArt(), ITEM_KINDS.length * 16 + 4, iy);
    const a = document.createElement('a');
    a.download = 'bullshift-atlas.png';
    a.href = atlas.toCanvas().toDataURL('image/png');
    a.click();
  }

  update() {
    if (input.pressed('Escape')) game.go(() => new MenuScene());
    if (input.pressed('KeyP')) this.exportPng();
    if (input.anyPressed('ArrowRight', 'KeyD')) {
      this.skinIdx = (this.skinIdx + 1) % SKINS.length;
      this.refresh();
    }
    if (input.anyPressed('ArrowLeft', 'KeyA')) {
      this.skinIdx = (this.skinIdx - 1 + SKINS.length) % SKINS.length;
      this.refresh();
    }
    if (input.anyPressed('ShiftLeft', 'ShiftRight')) {
      this.alt = !this.alt;
      this.refresh();
    }
  }
}
