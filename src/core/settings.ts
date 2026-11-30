import { applyBotLevel, BOT_LEVELS, BotLevel } from '../config';

/** Сохраняемые настройки игрока (localStorage может быть недоступен — тогда просто не запоминаем) */
function load(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ignore */
  }
}

let botLevel: BotLevel = (BOT_LEVELS as string[]).includes(load('bullshift.botLevel') ?? '') ? (load('bullshift.botLevel') as BotLevel) : 'normal';
applyBotLevel(botLevel);

export function getBotLevel() {
  return botLevel;
}

export function setBotLevel(level: BotLevel) {
  botLevel = level;
  applyBotLevel(level);
  save('bullshift.botLevel', level);
}

/** Подсказку новичку показываем только в самом первом бою */
export function tutorialSeen() {
  return load('bullshift.tutorial') === '1';
}
export function markTutorialSeen() {
  save('bullshift.tutorial', '1');
}

/** Полный экран (F или кнопка в меню) */
export function toggleFullscreen() {
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (document.fullscreenElement || d.webkitFullscreenElement) {
    (document.exitFullscreen?.bind(document) ?? d.webkitExitFullscreen?.bind(d))?.();
  } else {
    (el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el))?.();
  }
}
