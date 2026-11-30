import { Container, Graphics, Sprite } from 'pixi.js';
import { game } from '../core/game';
import { itemFrame, ITEM_KINDS, ItemKind, makeItemSprite } from '../battle/items';

/** Фон для меню: полосы и падающий «хлам». */
export class Backdrop {
  view = new Container();
  private bg = new Graphics();
  private junk: Array<{ g: Sprite; kind: ItemKind; x: number; y: number; vy: number; rot: number; vr: number }> = [];
  private time = 0;

  constructor(private tint = 0x1a0f2e) {
    this.view.addChild(this.bg);
    const v = game.view;
    for (let i = 0; i < 18; i++) this.add(v.y + Math.random() * v.height);
  }

  private add(y = -60) {
    const kind = ITEM_KINDS[Math.floor(Math.random() * ITEM_KINDS.length)];
    const g = makeItemSprite(kind);
    g.alpha = 0.35;
    g.scale.set(2 + Math.floor(Math.random() * 3));
    this.view.addChild(g);
    const v = game.view;
    this.junk.push({ g, kind, x: v.x + Math.random() * v.width, y: y === -60 ? v.y - 60 : y, vy: 40 + Math.random() * 80, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2 });
  }

  update(dt: number) {
    this.time += dt;
    const g = this.bg;
    g.clear();
    // заливка и диагональные полосы — на всё видимое окно
    const v = game.view;
    g.rect(v.x, v.y, v.width, v.height).fill(this.tint);
    const off = (this.time / 20) % 120;
    const top = v.y;
    const bot = v.bottom;
    const hh = bot - top;
    for (let x = v.x - hh - 120; x < v.right + 120; x += 120) {
      g.poly([x + off, bot, x + off + 60, bot, x + off + 60 + hh, top, x + off + hh, top], true).fill({ color: 0xffffff, alpha: 0.03 });
    }
    for (const j of this.junk) {
      j.y += (j.vy * dt) / 1000;
      j.rot += (j.vr * dt) / 1000;
      j.g.texture = itemFrame(j.kind, this.time);
      j.g.position.set(Math.round(j.x), Math.round(j.y));
      j.g.rotation = Math.round(j.rot / (Math.PI / 2)) * (Math.PI / 2); // поворот ступеньками по 90°
    }
    const gone = this.junk.filter((j) => j.y > game.view.bottom + 80);
    for (const j of gone) {
      this.view.removeChild(j.g);
      j.g.destroy();
      this.add();
    }
    this.junk = this.junk.filter((j) => j.y <= game.view.bottom + 80);
  }
}
