import { Container, Sprite } from 'pixi.js';
import { music } from '../core/music';
import { fighterTextures, FRAME_H, FRAME_W, getSkin, ORIGIN_X, ORIGIN_Y } from '../art/fighters';
import { SelectScene } from './select';
import { H, W } from '../config';
import { game, Scene } from '../core/game';
import { input } from '../core/input';
import { sfx } from '../core/sound';
import { Button, ButtonList, COLORS, FONT_BODY, label } from '../core/ui';
import { t } from '../i18n';
import { BattleResult, BattleScene } from '../battle/battleScene';
import { Backdrop } from './backdrop';
import { MenuScene } from './menu';

export class ResultScene implements Scene {
  view = new Container();
  private back: Backdrop;
  private list: ButtonList;
  private title;
  private time = 0;
  private titleFit = 1;

  constructor(r: BattleResult) {
    let text: string;
    let color: number;
    if (r.winner === -1) {
      text = t('draw');
      color = 0xffffff;
    } else if (r.mode === 'bot') {
      text = r.winner === 0 ? t('youWin') : t('youLose');
      color = r.winner === 0 ? COLORS.accent : COLORS.hot;
    } else {
      text = r.winner === 0 ? t('p1wins') : t('p2wins');
      color = r.winner === 0 ? COLORS.p1 : COLORS.p2;
    }
    const lost = r.mode === 'bot' && r.winner === 1;
    this.back = new Backdrop(lost ? 0x2a0a14 : 0x0f2a1a);
    this.view.addChild(this.back.view);

    this.title = label(text, 110, color, { stroke: 12, maxWidth: 1180 });
    this.title.position.set(W / 2, 200);
    this.titleFit = this.title.scale.x;
    this.view.addChild(this.title);

    const how = r.winner === -1 ? '' : r.byKo ? t('byKo') : t('byTime');
    const rounds = r.rounds ? `${t('roundsScore')}: ${r.rounds[0]} — ${r.rounds[1]}  ·  ` : '';
    const sub = label(`${how}${how ? '  ·  ' : ''}${rounds}${t('hpLeft')}: ${r.hp[0]} — ${r.hp[1]}`, 26, 0xffffff, { font: FONT_BODY, stroke: 5, maxWidth: 760 });
    sub.position.set(W / 2, 300);
    this.view.addChild(sub);

    const buttons = [
      new Button(t('again'), 340, 72, () => game.go(() => new BattleScene(r.mode, r.skins)), COLORS.accent),
      new Button(t('toMenu'), 340, 72, () => game.go(() => new MenuScene()), 0xffffff),
    ];
    buttons[0].position.set(W / 2, 430);
    buttons[1].position.set(W / 2, 525);
    // кнопка «сменить бойца» — третьей
    const pick = new Button(t('chooseFighter'), 340, 60, () => game.go(() => new SelectScene(r.mode, r.skins)), COLORS.p2);
    pick.position.set(W / 2, 610);
    buttons.push(pick);

    // статистика боя над портретами
    const comboNames = ['—', 'Jab', 'Double', 'Combo', 'POWER'];
    for (let i = 0; i < 2; i++) {
      const st = r.stats?.[i];
      if (!st) continue;
      const lines = [`${t('statHits')}: ${st.hits}`, `${t('statDamage')}: ${Math.round(st.damage)}`, `${t('statCombo')}: ${comboNames[st.bestCombo]}`, `${t('statBlocks')}: ${st.blocked}`];
      lines.forEach((ln, k) => {
        const l = label(ln, 17, i === 0 ? COLORS.p1 : COLORS.p2, { font: FONT_BODY, stroke: 4, maxWidth: 300 });
        l.position.set(i === 0 ? 200 : W - 200, 300 + k * 23);
        this.view.addChild(l);
      });
    }

    // портреты: победитель позирует, проигравший страдает
    for (let i = 0; i < 2; i++) {
      const skin = getSkin(r.skins[i], i === 1 && r.skins[0] === r.skins[1]);
      const sp = new Sprite(fighterTextures(skin).normal[r.winner === -1 ? 'block' : r.winner === i ? 'power' : 'hurt']);
      sp.anchor.set(ORIGIN_X / FRAME_W, (ORIGIN_Y + 1) / FRAME_H);
      sp.scale.set(i === 0 ? 4 : -4, 4);
      sp.position.set(i === 0 ? 200 : W - 200, 690);
      this.view.addChild(sp);
    }
    this.view.addChild(...buttons);
    // длинная блокировка: игроки ещё долбят Shift после нокаута
    this.list = new ButtonList(buttons, 900);

    music.stop(0.2);
    if (!lost) sfx.win();
    else sfx.lose();
    // диктор объявляет исход; «Perfect!» — если победитель не потерял ни одного HP
    const call = r.winner === -1 ? 'Draw!' : r.mode === 'bot' ? (r.winner === 0 ? 'You win!' : 'You lose!') : r.winner === 0 ? 'Player one wins!' : 'Player two wins!';
    const perfect = r.winner !== -1 && r.hp[r.winner] >= 100;
    sfx.say(perfect ? `${call} Perfect!` : call, 5, { pitch: 0.2, rate: 0.95 });

    const hint = label('ENTER / SHIFT', 18, 0xaaaacc, { font: FONT_BODY, stroke: 4 });
    hint.position.set(W / 2, H - 30);
    this.view.addChild(hint);
  }

  update(dt: number) {
    this.time += dt;
    this.back.update(dt);
    this.title.scale.set(this.titleFit * (1 + Math.sin(this.time / 200) * 0.03));
    if (this.time > 2200) music.play('menu');
    this.list.update();
    if (input.pressed('Escape')) game.go(() => new MenuScene());
  }
}
