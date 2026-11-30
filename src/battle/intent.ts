/**
 * То, что «нажато» у бойца в этом кадре. Его выдаёт контроллер — человек, бот или (потом) сеть.
 * Боец не знает, кто им управляет: так онлайн можно прикрутить без переписывания боя.
 */
export interface Intent {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  shift: boolean;
  /** Shift нажали в этом кадре (ловит даже тапы короче одного кадра) */
  shiftPressed: boolean;
  shiftReleased: boolean;
}

export type Action = 'left' | 'right' | 'up' | 'down' | 'shift';
export const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'shift'];

export function emptyIntent(): Intent {
  return { left: false, right: false, up: false, down: false, shift: false, shiftPressed: false, shiftReleased: false };
}
