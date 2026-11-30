import { Container, Graphics, Text, TextStyleFontWeight } from 'pixi.js';
import { input } from './input';
import { sfx } from './sound';

// Пиксельный шрифт Tiny5 (OFL): полная кириллица (рус/укр) и расширенная латиница. Грузится в main.ts до старта.
// Pixelify Sans заменён: у него кривая кириллица (С→О, в→е, ь→b) и нет части жирных заглавных.
export const FONT = '"Tiny5", "Arial Black", sans-serif';
export const FONT_BODY = FONT;
/** Tiny5 визуально мельче большинства шрифтов при том же кегле — подтягиваем */
const PIXEL_FONT_SCALE = 1.15;

/** Рамка в пиксельном стиле: срезанные углы, толстая обводка (как окна в старых RPG) */
export function pixelBox(g: Graphics, x: number, y: number, w: number, h: number, fill: number, border: number, s = 3, fillAlpha = 1) {
  g.rect(x + s, y, w - 2 * s, h).fill(border);
  g.rect(x, y + s, w, h - 2 * s).fill(border);
  g.rect(x + s, y + 2 * s, w - 2 * s, h - 4 * s).fill({ color: fill, alpha: fillAlpha });
  g.rect(x + 2 * s, y + s, w - 4 * s, h - 2 * s).fill({ color: fill, alpha: fillAlpha });
  return g;
}

export const COLORS = {
  p1: 0xff7a1a,
  p1Dark: 0xc23a00,
  p2: 0x2fd4ff,
  p2Dark: 0x0066cc,
  accent: 0xffe14d,
  hot: 0xff2e63,
  panel: 0x1b1b2b,
  white: 0xffffff,
};

export function label(
  text: string,
  size: number,
  color: number = COLORS.white,
  opts: { stroke?: number; font?: string; weight?: TextStyleFontWeight; anchorX?: number; wrap?: number; align?: 'left' | 'center' | 'right'; maxWidth?: number } = {},
) {
  const tx = new Text({
    text,
    style: {
      fontFamily: opts.font ?? FONT,
      fontSize: Math.round(size * ((opts.font ?? FONT) === FONT ? PIXEL_FONT_SCALE : 1)),
      fill: color,
      // у Tiny5 одно начертание: искусственный жирный размазывает пиксели
      fontWeight: opts.weight ?? 'normal',
      align: opts.align ?? 'center',
      stroke: opts.stroke === 0 ? undefined : { color: 0x000000, width: opts.stroke ?? Math.max(2, size / 9), join: 'miter' },
      wordWrap: !!opts.wrap,
      wordWrapWidth: opts.wrap ?? 0,
      lineHeight: size * 1.2,
    },
  });
  tx.anchor.set(opts.anchorX ?? 0.5, 0.5);
  if (opts.maxWidth) fit(tx, opts.maxWidth);
  return tx;
}

/** Ужать текст по ширине (длинные немецкие/французские строки) */
export function fit(tx: Text, maxWidth: number) {
  tx.scale.set(1);
  if (tx.width > maxWidth) tx.scale.set(maxWidth / tx.width);
  return tx;
}

export class Button extends Container {
  private bg = new Graphics();
  private txt: Text;
  private sub?: Text;
  selected = false;
  hovered = false;

  constructor(
    text: string,
    public w: number,
    public h: number,
    public onPress: () => void,
    public color: number = COLORS.accent,
    subtitle?: string,
    public disabled = false,
  ) {
    super();
    this.addChild(this.bg);
    this.txt = label(text, subtitle ? 34 : 38, disabled ? 0x777788 : COLORS.white, { maxWidth: w - 36 });
    this.txt.y = subtitle ? -12 : 0;
    this.addChild(this.txt);
    if (subtitle) {
      this.sub = label(subtitle, 18, 0xccccdd, { font: FONT_BODY, stroke: 3, maxWidth: w - 36 });
      this.sub.y = 24;
      this.addChild(this.sub);
    }
    if (!disabled) {
      this.eventMode = 'static';
      this.cursor = 'pointer';
      this.on('pointerover', () => {
        this.hovered = true;
        this.redraw();
      });
      this.on('pointerout', () => {
        this.hovered = false;
        this.redraw();
      });
      this.on('pointertap', () => {
        sfx.confirm();
        this.onPress();
      });
    }
    this.redraw();
  }

  /** Сменить надпись (и снова ужать по ширине кнопки) */
  setText(text: string) {
    this.txt.text = text;
    fit(this.txt, this.w - 36);
  }

  redraw() {
    const on = (this.selected || this.hovered) && !this.disabled;
    const g = this.bg;
    g.clear();
    g.rect(-this.w / 2 + 6, -this.h / 2 + 6, this.w, this.h).fill({ color: 0x000000, alpha: 0.5 });
    pixelBox(g, -this.w / 2, -this.h / 2, this.w, this.h, this.disabled ? 0x1a1a26 : on ? this.color : 0x0c0a1f, this.disabled ? 0x444455 : on ? 0xffffff : this.color, 4);
    // «сердечко»-курсор слева от выбранной кнопки, как в RPG-меню
    if (on) {
      const cx = -this.w / 2 - 26;
      g.rect(cx - 6, -9, 6, 6).fill(0xff2e63);
      g.rect(cx + 3, -9, 6, 6).fill(0xff2e63);
      g.rect(cx - 9, -6, 21, 6).fill(0xff2e63);
      g.rect(cx - 6, 0, 15, 3).fill(0xff2e63);
      g.rect(cx - 3, 3, 9, 3).fill(0xff2e63);
      g.rect(cx, 6, 3, 3).fill(0xff2e63);
    }
    this.txt.style.fill = this.disabled ? 0x777788 : on ? 0x111111 : COLORS.white;
    this.txt.style.stroke = on ? { color: 0xffffff, width: 0 } : { color: 0x000000, width: 4, join: 'round' };
    if (this.sub) this.sub.style.fill = on ? 0x222222 : 0xccccdd;
    if (this.sub) this.sub.style.stroke = on ? { color: 0xffffff, width: 0 } : { color: 0x000000, width: 3, join: 'round' };
  }
}

/** Вертикальный список кнопок с навигацией стрелками / WS и подтверждением Enter / Space / Shift. */
export class ButtonList {
  index = 0;
  private lockUntil: number;

  constructor(public buttons: Button[], lockMs = 350) {
    this.lockUntil = performance.now() + lockMs;
    this.index = buttons.findIndex((b) => !b.disabled);
    this.refresh();
  }

  private refresh() {
    this.buttons.forEach((b, i) => {
      b.selected = i === this.index;
      b.redraw();
    });
  }

  private move(d: number) {
    const n = this.buttons.length;
    let i = this.index;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (!this.buttons[i].disabled) break;
    }
    if (i !== this.index) {
      this.index = i;
      sfx.select();
      this.refresh();
    }
  }

  update() {
    if (performance.now() < this.lockUntil) return;
    if (input.anyPressed('ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA')) this.move(-1);
    if (input.anyPressed('ArrowDown', 'KeyS', 'ArrowRight', 'KeyD', 'Tab')) this.move(1);
    if (input.anyPressed('Enter', 'Space', 'ShiftLeft', 'ShiftRight')) {
      const b = this.buttons[this.index];
      if (b && !b.disabled) {
        sfx.confirm();
        b.onPress();
      }
    }
  }
}
