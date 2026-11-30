import { Application, Container, Rectangle } from 'pixi.js';
import { H, W } from '../config';
import { input } from './input';

export interface Scene {
  view: Container;
  /** dt — миллисекунды с прошлого кадра (уже обрезанные сверху) */
  update(dt: number): void;
  destroy?(): void;
}

/** Держит Pixi-приложение, масштабирует логический экран 1280×720 и переключает сцены. */
export class Game {
  app = new Application();
  /** Всё рисуется сюда, в координатах 1280×720 */
  root = new Container();
  /**
   * Видимая часть экрана в координатах игры. Поле боя и интерфейс живут в 1280×720,
   * а фоны рисуются до краёв окна (view), поэтому чёрных полос нет при любом соотношении сторон.
   */
  view = new Rectangle(0, 0, W, H);
  private scene: Scene | null = null;
  private pending: (() => Scene) | null = null;

  async init() {
    await this.app.init({
      resizeTo: window,
      background: 0x0d0d14,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    document.body.appendChild(this.app.canvas);

    this.app.stage.addChild(this.root);

    const layout = () => {
      const sw = this.app.screen.width;
      const sh = this.app.screen.height;
      const s = Math.min(sw / W, sh / H);
      this.root.scale.set(s);
      this.root.position.set(Math.round((sw - W * s) / 2), Math.round((sh - H * s) / 2));
      this.view.x = -this.root.x / s;
      this.view.y = -this.root.y / s;
      this.view.width = sw / s;
      this.view.height = sh / s;
    };
    layout();
    this.app.renderer.on('resize', layout);

    this.app.ticker.add((ticker) => {
      if (this.pending) {
        const make = this.pending;
        this.pending = null;
        this.swap(make());
      }
      const dt = Math.min(ticker.deltaMS, 50);
      this.scene?.update(dt);
      input.endFrame();
    });
  }

  /** Сменить сцену в начале следующего кадра (безопасно вызывать из update). */
  go(make: () => Scene) {
    this.pending = make;
  }

  private swap(next: Scene) {
    if (this.scene) {
      this.root.removeChild(this.scene.view);
      this.scene.destroy?.();
      this.scene.view.destroy({ children: true });
    }
    this.scene = next;
    this.root.addChild(next.view);
  }
}

export const game = new Game();
