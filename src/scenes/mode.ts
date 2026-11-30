import { Container } from 'pixi.js';
import { music } from '../core/music';
import { W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { sfx } from '../core/sound';
import { Button, ButtonList, COLORS, label } from '../core/ui';
import { t } from '../i18n';
import { SelectScene } from './select';
import { Backdrop } from './backdrop';
import { MenuScene } from './menu';

export class ModeScene implements Scene {
  view = new Container();
  private back = new Backdrop(0x0f1a2e);
  private list: ButtonList;

  constructor() {
    music.play('menu');
    // заставка-«тайтл дроп» при входе в игру из меню (не чаще раза в 20 с)
    sfx.say('Bull... SHIFT!', 3, { pitch: 0.1, rate: 0.72, cooldown: 20000 });
    this.view.addChild(this.back.view);
    const title = label(t('chooseMode'), 72, COLORS.accent, { stroke: 10, maxWidth: 1100 });
    title.position.set(W / 2, 130);
    this.view.addChild(title);

    const buttons = [
      new Button(t('vsBot'), 520, 100, () => game.go(() => new SelectScene('bot')), COLORS.p1, t('vsBotSub')),
      new Button(t('pvp'), 520, 100, () => game.go(() => new SelectScene('pvp')), COLORS.p2, t('pvpSub')),
      new Button(t('back'), 260, 64, () => game.go(() => new MenuScene()), 0xffffff),
    ];
    buttons[0].position.set(W / 2, 290);
    buttons[1].position.set(W / 2, 420);
    buttons[2].position.set(W / 2, 560);
    this.view.addChild(...buttons);
    this.list = new ButtonList(buttons);
  }

  update(dt: number) {
    this.back.update(dt);
    this.list.update();
    if (input.pressed('Escape')) game.go(() => new MenuScene());
  }
}
