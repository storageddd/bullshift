// Клавиатура. Работаем по event.code — так различаются левый и правый Shift.

const GAME_CODES = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'Escape', 'Tab',
]);

class Input {
  private down = new Set<string>();
  private pressedSet = new Set<string>();
  private releasedSet = new Set<string>();
  private listeners: Array<() => void> = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      this.syncShift(e);
      for (const l of this.listeners) l();
      if (e.repeat) return;
      if (!this.down.has(e.code)) {
        this.down.add(e.code);
        this.pressedSet.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      this.release(e.code);
      this.syncShift(e);
    });
    window.addEventListener('blur', () => {
      for (const c of [...this.down]) this.release(c);
    });
    window.addEventListener('pointermove', (e) => this.syncShift(e));
    window.addEventListener('pointerdown', (e) => {
      this.syncShift(e);
      for (const l of this.listeners) l();
    });
  }

  /** Вызывается при первом действии пользователя (нужно, чтобы разблокировать звук). */
  onAnyInput(fn: () => void) {
    this.listeners.push(fn);
  }

  private release(code: string) {
    if (this.down.delete(code)) this.releasedSet.add(code);
  }

  /**
   * Windows не присылает keyup для первого отпущенного Shift, если оба Shift были зажаты.
   * Страхуемся: если в любом событии shiftKey === false, значит ни один Shift не нажат.
   */
  private syncShift(e: { shiftKey: boolean }) {
    if (!e.shiftKey) {
      this.release('ShiftLeft');
      this.release('ShiftRight');
    }
  }

  isDown(code: string) {
    return this.down.has(code);
  }
  pressed(code: string) {
    return this.pressedSet.has(code);
  }
  released(code: string) {
    return this.releasedSet.has(code);
  }
  anyPressed(...codes: string[]) {
    return codes.some((c) => this.pressedSet.has(c));
  }

  /** Вызывается в конце каждого кадра. */
  endFrame() {
    this.pressedSet.clear();
    this.releasedSet.clear();
  }
}

export const input = new Input();
