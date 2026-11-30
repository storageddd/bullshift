import '@fontsource/tiny5/400.css';
import { music } from './core/music';
import { game } from './core/game';
import { input } from './core/input';
import { sfx } from './core/sound';
import { MenuScene } from './scenes/menu';
import { toggleFullscreen } from './core/settings';
import { SheetScene } from './scenes/sheet';

// по символу из каждого подмножества шрифта: латиница, кириллица (вкл. укр.), расширенная латиница
const SAMPLE = 'bullSHIFT Играть Ґїєі ÄÖÜß éèçàÉ ñáó ãõ ąłś';

async function start() {
  // шрифт должен быть загружен до первого Text, иначе Pixi нарисует запасной
  try {
    await Promise.all([
      document.fonts.load('32px "Tiny5"', SAMPLE),
    ]);
  } catch {
    /* не критично */
  }
  await game.init();
  // звук в браузере можно включить только после действия пользователя
  input.onAnyInput(() => sfx.unlock());
  sfx.initVoices();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) sfx.toggleMute();
    if (e.code === 'KeyN' && !e.repeat) sfx.toggleMusic();
    if (e.code === 'KeyV' && !e.repeat) sfx.toggleVoice();
    if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
  });
  // ?sheet — посмотреть весь пак текстур
  const sheet = new URLSearchParams(location.search).has('sheet');
  game.go(() => (sheet ? new SheetScene() : new MenuScene()));
  if (import.meta.env.DEV) Object.assign(window, { game, sfx, music }); // для отладки из консоли
}

void start();
