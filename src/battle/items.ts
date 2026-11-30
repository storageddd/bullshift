import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { chuteTexture, itemTexture } from '../art/items';
import { PIX } from '../art/pixel';
import { FIGHTER, GROUND_Y, ITEMS, W } from '../config';
import { sfx } from '../core/sound';
import { label } from '../core/ui';
import { StrKey, t } from '../i18n';
import { Fighter, overlap } from './fighter';

export type ItemKind = 'medkit' | 'damage' | 'speed' | 'dynamite' | 'mine' | 'poison' | 'sticky';
export const ITEM_KINDS: ItemKind[] = ['medkit', 'damage', 'speed', 'poison', 'dynamite', 'mine', 'sticky'];

export const ITEM_TEXT: Record<ItemKind, [StrKey, StrKey]> = {
  medkit: ['itemMedkit', 'itemMedkitD'],
  damage: ['itemDamage', 'itemDamageD'],
  speed: ['itemSpeed', 'itemSpeedD'],
  dynamite: ['itemDynamite', 'itemDynamiteD'],
  mine: ['itemMine', 'itemMineD'],
  poison: ['itemPoison', 'itemPoisonD'],
  sticky: ['itemSticky', 'itemStickyD'],
};

/** Текстура предмета с учётом мигания. Используется и в бою, и в меню, и на экране «Как играть». */
export function itemFrame(kind: ItemKind, now: number, armed = false): Texture {
  let frame = 0;
  if (kind === 'dynamite') frame = Math.floor(now / 90) % 2;
  else if (kind === 'mine') frame = (armed ? Math.sin(now / 70) > 0 : Math.sin(now / 250) > 0.6) ? 1 : 0;
  else if (kind === 'damage') frame = Math.floor(now / 300) % 2;
  return itemTexture(kind, frame);
}

export function makeItemSprite(kind: ItemKind) {
  const sp = new Sprite(itemFrame(kind, 0));
  sp.anchor.set(0.5);
  sp.scale.set(PIX);
  return sp;
}

interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  landed: boolean;
  landedAt: number;
  view: Container;
  sprite: Sprite;
  chute: Sprite;
  dead: boolean;
  armed?: boolean;
}

interface Dynamite {
  holder: Fighter;
  explodeAt: number;
  lastPassAt: number;
  nextFuseSfx: number;
  view: Sprite;
  count: Text;
}

export interface ItemHost {
  now: number;
  fighters: [Fighter, Fighter];
  popText(x: number, y: number, text: string, color: number, size?: number): void;
  explode(x: number, y: number, radius: number, damage: number): void;
  heal(f: Fighter, amount: number): void;
}

function pickWeighted(): ItemKind {
  const w = ITEMS.weights;
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const k of Object.keys(w) as ItemKind[]) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'medkit';
}

export class ItemSystem {
  layer = new Container();
  items: Item[] = [];
  dynamite: Dynamite | null = null;
  private markers = new Graphics();
  private nextSpawn: number;
  /** во сколько раз чаще падают предметы (город — час пик) */
  rateMult = 1;

  constructor(private host: ItemHost, startAt: number) {
    this.layer.addChild(this.markers);
    this.nextSpawn = startAt + 2500;
  }

  /** Новый раунд: убрать всё с поля, следующий предмет — через 3.4 с */
  clear(now: number) {
    for (const it of this.items) if (!it.dead) this.kill(it);
    this.items = [];
    if (this.dynamite) {
      this.layer.removeChild(this.dynamite.view, this.dynamite.count);
      this.dynamite.view.destroy();
      this.dynamite.count.destroy();
      this.dynamite = null;
    }
    this.nextSpawn = now + 3400;
  }

  /** Для бота: где сейчас лежит/падает что-то полезное */
  pickables() {
    return this.items.filter((i) => !i.dead && i.kind !== 'mine');
  }
  mines() {
    return this.items.filter((i) => !i.dead && i.kind === 'mine' && i.landed);
  }

  update(dtMs: number) {
    const now = this.host.now;
    const dt = dtMs / 1000;

    if (now >= this.nextSpawn) {
      const onField = this.items.filter((i) => !i.dead && i.kind !== 'mine').length;
      if (onField < ITEMS.maxOnField + (this.rateMult > 1 ? 1 : 0)) {
        this.spawn();
        this.nextSpawn = now + (ITEMS.spawnMinMs + Math.random() * (ITEMS.spawnMaxMs - ITEMS.spawnMinMs)) / this.rateMult;
      } else {
        this.nextSpawn = now + 1000;
      }
    }

    this.markers.clear();
    const half = ITEMS.size / 2;
    for (const it of this.items) {
      if (it.dead) continue;
      if (!it.landed) {
        it.y += ITEMS.fallSpeed * dt;
        if (it.y >= GROUND_Y - half) {
          it.y = GROUND_Y - half;
          it.landed = true;
          it.landedAt = now;
          sfx.itemLand(it.x);
        }
        // метка на земле, куда упадёт
        if (Math.sin(now / 90) > -0.3) {
          this.markers.poly([it.x - 14, GROUND_Y + 22, it.x + 14, GROUND_Y + 22, it.x, GROUND_Y + 6], true).fill({ color: 0xffe14d, alpha: 0.9 });
        }
      }

      const life = it.kind === 'mine' ? ITEMS.mineLifetimeMs : ITEMS.lifetimeMs;
      if (it.landed && now - it.landedAt > life) {
        this.kill(it);
        continue;
      }

      if (it.kind === 'mine') {
        if (it.landed && !it.armed && now - it.landedAt > ITEMS.mineArmMs) {
          it.armed = true;
          sfx.mineArm(it.x);
          sfx.say('Mine!', 1, { cooldown: 5000 });
        }
        if (it.landed && now - it.landedAt > ITEMS.mineArmMs) {
          for (const f of this.host.fighters) {
            if (f.onGround && Math.abs(f.x - it.x) < FIGHTER.width / 2 + 10) {
              this.kill(it);
              this.host.explode(it.x, GROUND_Y - 20, ITEMS.mineRadius, ITEMS.mineDamage);
              break;
            }
          }
        }
      } else {
        const box = { x0: it.x - half, x1: it.x + half, y0: it.y - half, y1: it.y + half };
        // если оба касаются — достаётся тому, кто ближе
        const touching = this.host.fighters.filter((f) => overlap(f.hurtbox(), box));
        if (touching.length) {
          touching.sort((a, b) => Math.abs(a.x - it.x) - Math.abs(b.x - it.x));
          if (it.kind !== 'dynamite' || !this.dynamite) {
            this.pickup(touching[0], it);
            this.kill(it);
          }
        }
      }

      if (!it.dead) this.drawItem(it, now);
    }
    this.items = this.items.filter((i) => !i.dead);

    this.updateDynamite(now);
  }

  private spawn() {
    let kind = pickWeighted();
    if (kind === 'dynamite' && (this.dynamite || this.items.some((i) => i.kind === 'dynamite'))) kind = 'medkit';
    const view = new Container();
    const chute = new Sprite(chuteTexture());
    chute.anchor.set(0.5, 1);
    chute.scale.set(PIX);
    chute.y = -18;
    const sprite = makeItemSprite(kind);
    view.addChild(chute, sprite);
    this.layer.addChild(view);
    this.items.push({
      kind,
      x: W / 2 + Math.round(((Math.random() * 2 - 1) * 50) / PIX) * PIX,
      y: -60,
      landed: false,
      landedAt: 0,
      view,
      sprite,
      chute,
      dead: false,
    });
  }

  private kill(it: Item) {
    it.dead = true;
    this.layer.removeChild(it.view);
    it.view.destroy({ children: true });
  }

  private drawItem(it: Item, now: number) {
    const v = it.view;
    v.position.set(it.x, Math.round(it.y / PIX) * PIX);
    const life = it.kind === 'mine' ? ITEMS.mineLifetimeMs : ITEMS.lifetimeMs;
    const age = it.landed ? now - it.landedAt : 0;
    v.alpha = it.landed && life - age < 2000 && Math.sin(now / 60) > 0 ? 0.35 : 1;
    it.chute.visible = !it.landed;
    // покачивание на парашюте — ступеньками по пикселю
    v.x += it.landed ? 0 : Math.round(Math.sin(now / 300 + it.x) * 2) * PIX;
    it.sprite.texture = itemFrame(it.kind, now, it.kind === 'mine' && it.landed && age > ITEMS.mineArmMs);
  }

  private pickup(f: Fighter, it: Item) {
    const now = this.host.now;
    const foe = this.host.fighters[f.index === 0 ? 1 : 0];
    const px = f.x;
    const py = f.y - f.height - 60;
    switch (it.kind) {
      case 'medkit':
        this.host.heal(f, ITEMS.medkitHp);
        this.host.popText(px, py, t('popHp'), 0x6dff6d);
        sfx.pickup(px);
        sfx.say('Health!', 2);
        break;
      case 'damage':
        f.dmgBoost = true;
        this.host.popText(px, py, t('popDamage'), 0xff4d4d);
        sfx.pickup(px);
        sfx.say('Double damage!', 2);
        break;
      case 'speed':
        f.speedUntil = now + ITEMS.speedMs;
        this.host.popText(px, py, t('popSpeed'), 0xffe14d);
        sfx.pickup(px);
        sfx.say('Speed up!', 2);
        break;
      case 'poison':
        f.poisonUntil = now + ITEMS.poisonMs;
        this.host.popText(px, py, t('popPoison'), 0x7bff4d);
        sfx.poison(px);
        sfx.say('Poisoned!', 2, { pitch: 0.15 });
        break;
      case 'sticky':
        foe.stickyUntil = now + ITEMS.stickyMs;
        foe.stickyAction = foe.lastAction ?? 'shift';
        this.host.popText(foe.x, foe.y - foe.height - 60, t('popSticky'), 0xff2e63);
        sfx.sticky(foe.x);
        sfx.say('Sticky keys!', 2);
        break;
      case 'dynamite': {
        const view = makeItemSprite('dynamite');
        const count = label('3', 28, 0xffe14d, { stroke: 6 });
        this.layer.addChild(view, count);
        this.dynamite = { holder: f, explodeAt: now + ITEMS.dynamiteFuseMs, lastPassAt: now, nextFuseSfx: now, view, count };
        this.host.popText(px, py, t('popDynamite'), 0xff8c1a);
        sfx.dynamite(px);
        sfx.say('Hot potato!', 2);
        break;
      }
    }
  }

  private updateDynamite(now: number) {
    const d = this.dynamite;
    if (!d) return;
    const holder = d.holder;
    const other = this.host.fighters[holder.index === 0 ? 1 : 0];
    // горячая картошка: коснулся врага — передал
    const hb = holder.hurtbox();
    hb.x0 -= 8;
    hb.x1 += 8;
    if (now - d.lastPassAt > 450 && overlap(hb, other.hurtbox())) {
      d.holder = other;
      d.lastPassAt = now;
      this.host.popText(other.x, other.y - other.height - 60, t('popPass'), 0xff8c1a);
      sfx.pass(other.x);
      sfx.say('Pass!', 1, { cooldown: 1500, interrupt: true });
    }
    if (now >= d.nextFuseSfx) {
      sfx.fuse(holder.x);
      d.nextFuseSfx = now + Math.max(80, (d.explodeAt - now) / 8);
    }
    const h = d.holder;
    const x = h.x;
    const y = h.y - h.height - 70;
    d.view.position.set(Math.round(x / PIX) * PIX, Math.round((y + Math.sin(now / 60) * 3) / PIX) * PIX);
    d.view.texture = itemFrame('dynamite', now);
    const left = Math.max(0, Math.ceil((d.explodeAt - now) / 1000));
    if (d.count.text !== String(left)) d.count.text = String(left);
    d.count.position.set(x + 30, y - 22);
    d.count.scale.set(1 + 0.15 * Math.sin(now / 50));

    if (now >= d.explodeAt) {
      this.layer.removeChild(d.view, d.count);
      d.view.destroy();
      d.count.destroy();
      this.dynamite = null;
      this.host.explode(h.x, h.y - h.height / 2, ITEMS.dynamiteRadius, ITEMS.dynamiteDamage);
    }
  }
}
