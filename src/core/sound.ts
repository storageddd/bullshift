// Звук — процедурный синтез через WebAudio, без файлов и зависимостей.
// Каждый эффект собран из слоёв (щелчок + тело + шум), с разбросом высоты,
// стерео-панорамой по позиции на арене и лёгкой реверберацией.
// Цепочка: голоса → панорама → [сухой + посыл в ревер] → компрессор → выход.

import { W } from '../config';

interface ToneOpts {
  f: number;
  /** частота в конце (глиссандо) */
  f2?: number;
  type?: OscillatorType;
  /** атака, с */
  a?: number;
  /** затухание, с */
  d: number;
  g: number;
  /** позиция на арене в пикселях (для панорамы) */
  x?: number;
  delay?: number;
  /** доля в ревер, 0..1 */
  wet?: number;
  /** вибрато: [частота Гц, глубина в центах] */
  vib?: [number, number];
}

interface NoiseOpts {
  f: number;
  f2?: number;
  q?: number;
  type?: BiquadFilterType;
  a?: number;
  d: number;
  g: number;
  x?: number;
  delay?: number;
  wet?: number;
}

/** Случайный разброс частоты ± cents */
const vary = (f: number, cents = 50) => f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200);

/** «Голоса» бойцов для блипов на экране выбора (в духе текстовых звуков старых RPG) */
const VOICES: Record<string, { f: number; type: OscillatorType; n: number; slide?: number; vib?: [number, number] }> = {
  shifty: { f: 560, type: 'square', n: 4 },
  bully: { f: 120, type: 'sawtooth', n: 2, slide: 0.7 },
  jarona: { f: 300, type: 'triangle', n: 3, slide: 0.85 },
  robo: { f: 900, type: 'square', n: 5 },
  granny: { f: 720, type: 'sine', n: 4, vib: [9, 60] },
};

function loadFlag(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
function saveFlag(key: string, v: boolean) {
  try {
    localStorage.setItem(key, v ? '1' : '0');
  } catch {
    /* ignore */
  }
}

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private duckGain: GainNode | null = null;
  muted = loadFlag('bullshift.muted');
  musicOn = !loadFlag('bullshift.nomusic');
  volume = 0.8;
  musicVolume = 0.32;

  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      // Только лимитер у самого порога: обычный компрессор в Chrome добавляет авто-усиление
      // и выравнивает всё по громкости — тогда треск фитиля звучит как удар.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -2;
      comp.knee.value = 0;
      comp.ratio.value = 20;
      comp.attack.value = 0.001;
      comp.release.value = 0.12;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      comp.connect(this.master).connect(ctx.destination);

      this.bus = ctx.createGain();
      this.bus.connect(comp);

      // канал музыки: громкость → «приглушение» (под взрывы) → фильтр (пауза) → лимитер
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? this.musicVolume : 0;
      this.duckGain = ctx.createGain();
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 20000;
      this.musicGain.connect(this.duckGain).connect(this.musicFilter).connect(comp);

      // ревер: свёртка с затухающим стерео-шумом (импульс генерируем сами)
      this.reverb = ctx.createConvolver();
      const len = Math.floor(ctx.sampleRate * 1.3);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      this.reverb.buffer = ir;
      const revOut = ctx.createGain();
      revOut.gain.value = 0.55;
      this.reverb.connect(revOut).connect(comp);

      const nlen = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    saveFlag('bullshift.muted', this.muted);
    return this.muted;
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this.musicOn ? this.musicVolume : 0, this.ctx.currentTime, 0.05);
    saveFlag('bullshift.nomusic', !this.musicOn);
    return this.musicOn;
  }

  /** Контекст и вход канала музыки — для секвенсора (null, пока звук не разблокирован) */
  get context() {
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }
  get musicInput() {
    return this.musicGain;
  }

  /** Приглушить музыку на время громкого события */
  duck(level = 0.35, seconds = 0.6) {
    const ctx = this.context;
    if (!ctx || !this.duckGain) return;
    const g = this.duckGain.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + 0.03);
    g.linearRampToValueAtTime(1, t + seconds);
  }

  /** Пауза: музыка «как из-за стены» */
  muffle(on: boolean) {
    const ctx = this.context;
    if (!ctx || !this.musicFilter) return;
    this.musicFilter.frequency.setTargetAtTime(on ? 650 : 20000, ctx.currentTime, 0.08);
  }

  // ------------------------------------------------------------------ примитивы

  private ready() {
    return this.ctx && this.bus && this.ctx.state === 'running' ? this.ctx : null;
  }

  /** Не играть один и тот же звук чаще, чем раз в ms (защита от «пулемёта») */
  private throttle(key: string, ms: number) {
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? -1e9) < ms) return true;
    this.lastPlayed.set(key, now);
    return false;
  }

  /** Выход голоса: панорама + сухой сигнал + посыл в ревер */
  private out(ctx: AudioContext, x: number | undefined, wet: number) {
    const g = ctx.createGain();
    let node: AudioNode = g;
    if (x !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, ((x / W) * 2 - 1) * 0.75));
      g.connect(p);
      node = p;
    }
    node.connect(this.bus!);
    if (wet > 0 && this.reverb) {
      const s = ctx.createGain();
      s.gain.value = wet;
      node.connect(s).connect(this.reverb);
    }
    return g;
  }

  private env(g: GainNode, t: number, a: number, d: number, peak: number) {
    // по умолчанию gain = 1: без этого первый сэмпл шума после фильтра даёт громкий щелчок
    g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private tone(o: ToneOpts) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01 + (o.delay ?? 0); // +10 мс: событие не должно попасть «в прошлое»
    const a = o.a ?? 0.004;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + a + o.d * 0.9);
    if (o.vib) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = o.vib[0];
      depth.gain.value = o.vib[1];
      lfo.connect(depth).connect(osc.detune);
      lfo.start(t);
      lfo.stop(t + a + o.d + 0.05);
    }
    const g = this.out(ctx, o.x, o.wet ?? 0.08);
    this.env(g, t, a, o.d, o.g);
    osc.connect(g);
    osc.start(t + 0.001);
    osc.stop(t + a + o.d + 0.05);
  }

  private noise(o: NoiseOpts) {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime + 0.01 + (o.delay ?? 0); // +10 мс: событие не должно попасть «в прошлое»
    const a = o.a ?? 0.002;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + a + o.d);
    const g = this.out(ctx, o.x, o.wet ?? 0.08);
    this.env(g, t, a, o.d, o.g);
    src.connect(f).connect(g);
    src.start(t + 0.001, Math.random() * 1.5);
    src.stop(t + a + o.d + 0.05);
  }

  // ------------------------------------------------------------------ бой

  /** Взмах: свист, у мощного удара — длиннее и ниже */
  swing(kind: string = 'jab', x?: number) {
    if (kind === 'power') {
      this.noise({ f: 250, f2: 1800, type: 'bandpass', q: 1.5, a: 0.12, d: 0.22, g: 1.0, x });
      this.tone({ f: 90, f2: 160, type: 'sawtooth', a: 0.1, d: 0.2, g: 0.16, x });
    } else {
      this.noise({ f: vary(700, 150), f2: vary(2600, 150), type: 'bandpass', q: 1.4, a: 0.015, d: 0.09, g: 0.6, x });
    }
  }

  /** Попадание. power: 1 — джеб/двойка, 2 — комбо, 3 — мощный; boosted — с бонусом урона */
  hit(power = 1, x?: number, boosted = false) {
    const p = power;
    // щелчок
    this.noise({ f: 3500, type: 'highpass', d: 0.025, g: 0.45, x });
    // «мясо»: синус с падением высоты
    this.tone({ f: vary(170 - p * 25, 80), f2: 45 - p * 5, d: 0.1 + p * 0.06, g: 0.75, x });
    // хруст
    this.noise({ f: vary(1400, 200), f2: 350, type: 'bandpass', q: 1.2, d: 0.06 + p * 0.05, g: 0.3 + p * 0.1, x, wet: 0.1 + p * 0.08 });
    if (p >= 2) this.tone({ f: vary(900, 100), f2: 220, type: 'triangle', d: 0.06, g: 0.18, x });
    if (p >= 3) {
      this.tone({ f: 75, f2: 28, type: 'square', d: 0.35, g: 0.28, x, wet: 0.3 });
      this.noise({ f: 900, f2: 90, d: 0.45, g: 0.4, x, wet: 0.35 });
    }
    if (boosted) this.tone({ f: vary(320, 60), f2: 70, type: 'sawtooth', d: 0.18, g: 0.18, x, wet: 0.2 });
  }

  /** Блок: «металлический» звон из негармоничных обертонов + глухой стук */
  block(x?: number) {
    const base = vary(1150, 80);
    for (const [k, g] of [[1, 0.13], [1.48, 0.09], [2.13, 0.07], [2.9, 0.04]]) {
      this.tone({ f: base * k, d: 0.18 / k + 0.05, g, x, wet: 0.2 });
    }
    this.noise({ f: 5500, type: 'highpass', d: 0.04, g: 0.25, x });
    this.tone({ f: 230, f2: 120, d: 0.06, g: 0.3, x });
  }

  /** Тап Shift: каждый следующий тап выше — комбо слышно на слух */
  tap(n = 1, x?: number) {
    const steps = [0, 4, 7, 12, 16];
    const f = 520 * Math.pow(2, steps[Math.min(n, 5) - 1] / 12);
    this.tone({ f, type: 'square', d: 0.05, g: 0.08, x, wet: 0 });
    if (n >= 4) this.tone({ f: f * 1.5, type: 'square', d: 0.07, g: 0.07, x, delay: 0.03, wet: 0 });
  }

  jump(x?: number) {
    if (this.throttle('jump', 60)) return;
    this.tone({ f: vary(210, 40), f2: 520, type: 'square', d: 0.1, g: 0.13, x, wet: 0 });
    this.noise({ f: 900, f2: 300, d: 0.07, g: 0.18, x });
  }

  land(x?: number, heavy = false) {
    if (this.throttle('land', 50)) return;
    this.tone({ f: heavy ? 110 : 150, f2: 50, d: heavy ? 0.14 : 0.07, g: heavy ? 0.4 : 0.22, x });
    this.noise({ f: 700, f2: 150, d: heavy ? 0.12 : 0.05, g: heavy ? 0.25 : 0.12, x });
  }

  dodge(x?: number) {
    this.noise({ f: 1800, f2: 4000, type: 'bandpass', q: 2, d: 0.12, g: 0.25, x });
    this.tone({ f: 900, f2: 1500, type: 'triangle', d: 0.1, g: 0.1, x });
  }

  // ------------------------------------------------------------------ предметы

  pickup(x?: number) {
    [1047, 1319, 1568, 2093].forEach((f, i) => this.tone({ f, type: 'triangle', d: 0.12, g: 0.32, x, delay: i * 0.045, wet: 0.3 }));
    this.tone({ f: 523, type: 'square', d: 0.08, g: 0.1, x });
  }

  /** «Подстава»: грустный «вомп-вомп» */
  bad(x?: number) {
    this.tone({ f: 330, f2: 260, type: 'square', d: 0.18, g: 0.2, x, wet: 0.2 });
    this.tone({ f: 250, f2: 120, type: 'square', d: 0.35, g: 0.2, x, delay: 0.17, wet: 0.25, vib: [7, 40] });
  }

  /** Отрава: бульканье */
  poison(x?: number) {
    this.bad(x);
    for (let i = 0; i < 6; i++) this.tone({ f: vary(420, 400), f2: vary(700, 300), d: 0.05, g: 0.14, x, delay: 0.05 + i * 0.07 });
  }

  /** Залипшая клавиша: «бип-бип-бип» ошибки */
  sticky(x?: number) {
    for (let i = 0; i < 3; i++) this.tone({ f: 880, type: 'square', d: 0.05, g: 0.2, x, delay: i * 0.09, wet: 0 });
    this.tone({ f: 440, type: 'square', d: 0.12, g: 0.17, x, delay: 0.27, wet: 0 });
  }

  /** Подобрал динамит */
  dynamite(x?: number) {
    this.noise({ f: 3000, f2: 7000, type: 'bandpass', q: 2, a: 0.05, d: 0.3, g: 0.45, x });
    this.tone({ f: 300, f2: 600, type: 'square', d: 0.12, g: 0.16, x, delay: 0.05 });
  }

  /** Передал динамит */
  pass(x?: number) {
    this.tone({ f: 500, f2: 1300, type: 'triangle', d: 0.14, g: 0.16, x });
    this.noise({ f: 1500, f2: 4000, type: 'bandpass', q: 1.5, d: 0.12, g: 0.16, x });
  }

  /** Треск фитиля */
  fuse(x?: number) {
    this.noise({ f: vary(6000, 300), type: 'highpass', d: 0.03, g: 0.05, x, wet: 0 });
  }

  explosion(x?: number) {
    this.duck(0.25, 1.2);
    this.tone({ f: 70, f2: 24, d: 1.0, g: 0.9, x, wet: 0.25 });
    this.noise({ f: 2400, f2: 90, d: 1.2, g: 0.85, x, wet: 0.45 });
    this.noise({ f: 300, f2: 60, a: 0.02, d: 0.8, g: 0.5, x });
    for (let i = 0; i < 9; i++) this.noise({ f: vary(4000, 800), type: 'highpass', d: 0.03, g: 0.16, x: x !== undefined ? x + (Math.random() - 0.5) * 300 : undefined, delay: 0.05 + Math.random() * 0.5 });
  }

  /** Предмет упал на землю */
  itemLand(x?: number) {
    this.tone({ f: 320, f2: 150, d: 0.08, g: 0.12, x });
    this.noise({ f: 2500, type: 'highpass', d: 0.025, g: 0.06, x });
  }

  /** Мина взвелась */
  mineArm(x?: number) {
    this.tone({ f: 1600, type: 'square', d: 0.035, g: 0.2, x, wet: 0 });
    this.tone({ f: 1600, type: 'square', d: 0.035, g: 0.2, x, delay: 0.08, wet: 0 });
  }

  // ------------------------------------------------------------------ голос диктора

  private announcer: SpeechSynthesisVoice | null = null;

  /**
   * Подбираем низкий мужской английский голос из системных (macOS / Windows / Chrome).
   * Имена голосов бывают переведены («Ральф»), поэтому смотрим ещё и на voiceURI.
   */
  private pickAnnouncer() {
    if (!('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (!voices.length) return;
    // macOS переводит имена голосов под язык системы — добавляем и русские варианты
    const prefer = ['Ralph', 'Ральф', 'Rocko', 'Grandpa', 'Reed', 'Eddy', 'Daniel', 'Дэниэл', 'Arthur', 'Aaron', 'Gordon', 'Fred', 'Фред',
      'Microsoft Guy', 'Microsoft David', 'Microsoft Mark', 'Microsoft George', 'Microsoft Ryan', 'Google UK English Male', 'Male'];
    for (const name of prefer) {
      const v = voices.find((x) => `${x.name} ${x.voiceURI}`.toLowerCase().includes(name.toLowerCase()));
      if (v) {
        this.announcer = v;
        return;
      }
    }
    this.announcer = voices[0];
  }

  initVoices() {
    if (!('speechSynthesis' in window)) return;
    this.pickAnnouncer();
    speechSynthesis.addEventListener?.('voiceschanged', () => this.pickAnnouncer());
  }

  voiceOn = !loadFlag('bullshift.novoice');
  private speakPrio = 0;
  private speakUntil = 0;
  private lastSaid = new Map<string, number>();

  toggleVoice() {
    this.voiceOn = !this.voiceOn;
    if (!this.voiceOn && 'speechSynthesis' in window) speechSynthesis.cancel();
    saveFlag('bullshift.novoice', !this.voiceOn);
    return this.voiceOn;
  }

  /**
   * Диктор. prio: 1 — мелочь, 2 — заметное, 3 — сильное, 4 — событие, 5 — исход боя.
   * Пока звучит фраза, фразы того же или меньшего приоритета пропускаются (без очереди и запаздывания),
   * более важная — перебивает. cooldown — не повторять одну и ту же фразу чаще, чем раз в N мс.
   */
  say(text: string, prio = 2, o: { pitch?: number; rate?: number; cooldown?: number; interrupt?: boolean } = {}) {
    if (this.muted || !this.voiceOn || !('speechSynthesis' in window) || !this.context) return;
    const now = performance.now();
    if (o.cooldown && now - (this.lastSaid.get(text) ?? -1e9) < o.cooldown) return;
    // speechSynthesis.speaking иногда «залипает» — оцениваем длительность фразы сами
    const busy = now < this.speakUntil;
    if (busy && (o.interrupt ? prio < this.speakPrio : prio <= this.speakPrio)) return;
    if (!this.announcer) this.pickAnnouncer();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (this.announcer) u.voice = this.announcer;
    u.pitch = o.pitch ?? 0.35; // низко, но бодро
    u.rate = o.rate ?? 1.08;
    u.volume = Math.min(1, this.volume * 1.25);
    speechSynthesis.speak(u);
    this.speakPrio = prio;
    this.speakUntil = now + 350 + (text.length * 75) / u.rate;
    this.lastSaid.set(text, now);
    this.duck(prio >= 4 ? 0.35 : 0.6, prio >= 4 ? 1.4 : 0.8);
  }

  /** Низкий мужской голос: «Bull… SHIFT!» (при смене арены) */
  announce(text = 'Bull... SHIFT!') {
    if (this.muted || !this.voiceOn || !this.context) return;
    this.say(text, 4, { pitch: 0.1, rate: 0.72 });
    // под голос — низкий «бум»
    this.tone({ f: 55, f2: 30, a: 0.05, d: 1.0, g: 0.35, wet: 0.4, delay: 0.15 });
  }

  /** Рокировка: предупреждающее «гудение» */
  swapWarn() {
    this.tone({ f: 220, f2: 880, type: 'square', a: 0.3, d: 0.4, g: 0.08, wet: 0.2, vib: [18, 80] });
  }

  /** Рокировка: телепорт-«зап» с перелётом слева направо */
  swap(xa?: number, xb?: number) {
    this.tone({ f: 1800, f2: 200, type: 'sawtooth', d: 0.22, g: 0.14, x: xa, wet: 0.3 });
    this.tone({ f: 200, f2: 1800, type: 'sawtooth', d: 0.22, g: 0.14, x: xb, wet: 0.3 });
    this.noise({ f: 6000, f2: 800, type: 'bandpass', q: 2, d: 0.25, g: 0.3, wet: 0.3 });
    this.tone({ f: 90, f2: 45, d: 0.25, g: 0.4 });
  }

  /** Упал с крыла: свист вниз */
  fallOff(x?: number) {
    this.tone({ f: 1400, f2: 180, type: 'triangle', a: 0.02, d: 0.9, g: 0.16, x, wet: 0.35 });
    this.noise({ f: 900, f2: 300, type: 'bandpass', q: 1.2, a: 0.1, d: 0.8, g: 0.2, x });
  }

  /** Порыв ветра в сторону dir (−1 влево, 1 вправо) */
  gust(dir: number) {
    this.noise({ f: 300, f2: 1600, type: 'bandpass', q: 0.9, a: 0.25, d: 1.1, g: 0.45, x: dir > 0 ? 200 : 1080, wet: 0.2 });
    this.noise({ f: 1600, f2: 400, type: 'bandpass', q: 0.9, a: 0.3, d: 1.0, g: 0.35, x: dir > 0 ? 1080 : 200, delay: 0.35 });
  }

  /** Батут: «боинг» */
  bounce(x?: number, impact = 600) {
    if (this.throttle('bounce', 60)) return;
    const k = Math.min(1, impact / 1200);
    this.tone({ f: 110, f2: 260 + 200 * k, type: 'triangle', d: 0.22, g: 0.18 + 0.12 * k, x, wet: 0.15, vib: [14, 60] });
  }

  /** Гейзер: подземный гул перед извержением */
  geyserWarn(x?: number) {
    this.noise({ f: 140, f2: 320, type: 'lowpass', a: 0.4, d: 0.5, g: 0.35, x });
    this.tone({ f: 45, f2: 60, a: 0.4, d: 0.5, g: 0.25, x });
  }

  /** Гейзер: извержение */
  geyser(x?: number) {
    this.noise({ f: 3000, f2: 600, type: 'bandpass', q: 0.8, d: 0.7, g: 0.5, x, wet: 0.3 });
    this.tone({ f: 80, f2: 35, d: 0.5, g: 0.55, x, wet: 0.2 });
    this.duck(0.5, 0.6);
  }

  /** Конвейер сменил направление: механический лязг */
  beltFlip() {
    this.tone({ f: 70, type: 'square', d: 0.12, g: 0.25 });
    this.tone({ f: 140, f2: 70, type: 'square', d: 0.2, g: 0.15, delay: 0.1 });
    this.noise({ f: 2500, type: 'highpass', d: 0.06, g: 0.25, delay: 0.1 });
  }

  /** Неон-пляж: двухтональный гудок */
  carHorn(x?: number) {
    for (const [d, delay] of [[0.16, 0], [0.3, 0.22]]) {
      this.tone({ f: 392, type: 'square', d, g: 0.1, x, delay });
      this.tone({ f: 494, type: 'square', d, g: 0.08, x, delay });
    }
  }

  /** Неон-пляж: рёв мотора проезжающей машины */
  carPass() {
    this.tone({ f: 160, f2: 90, type: 'sawtooth', a: 0.15, d: 0.8, g: 0.16, wet: 0.2 });
    this.noise({ f: 600, f2: 200, type: 'bandpass', q: 1, a: 0.15, d: 0.8, g: 0.25 });
  }

  /** Неон-пляж: сбила машина */
  carHit(x?: number) {
    this.hit(3, x);
    this.noise({ f: 4000, f2: 1200, type: 'highpass', d: 0.3, g: 0.3, x, wet: 0.3 });
  }

  /** Ферма: «шлёп» */
  splat(x?: number) {
    if (this.throttle('splat', 80)) return;
    this.noise({ f: 700, f2: 150, type: 'lowpass', d: 0.18, g: 0.4, x });
    this.tone({ f: 140, f2: 60, d: 0.15, g: 0.3, x });
  }

  /** Ферма: чириканье пролетающей птицы */
  bird() {
    for (let i = 0; i < 3; i++) this.tone({ f: 2400, f2: 3200, type: 'sine', d: 0.06, g: 0.06, delay: i * 0.09, wet: 0.3 });
  }

  /** Канализация: капля */
  drip(x?: number) {
    if (this.throttle('drip', 120)) return;
    this.tone({ f: 1400 + Math.random() * 600, f2: 500, d: 0.07, g: 0.07, x, wet: 0.5 });
  }

  /** Канализация: «бульк» вони при потере HP */
  stink(x?: number) {
    this.tone({ f: 180, f2: 90, type: 'sawtooth', d: 0.18, g: 0.06, x, wet: 0.2, vib: [12, 60] });
  }

  /** Казино: звон монет, тем выше, чем больше множитель */
  casino(mult: number, x?: number) {
    if (mult < 1) {
      this.tone({ f: 300, f2: 180, type: 'square', d: 0.15, g: 0.1, x });
      return;
    }
    const n = mult >= 3 ? 6 : 3;
    for (let i = 0; i < n; i++) this.tone({ f: 1320 + i * 220, type: 'square', d: 0.06, g: 0.09, x, delay: i * 0.05, wet: 0.2 });
  }

  // ------------------------------------------------------------------ раунд

  /** «В бой!» — аккорд-стингер */
  fight() {
    [220, 277, 330, 440].forEach((f, i) => this.tone({ f, type: i % 2 ? 'square' : 'sawtooth', d: 0.55, g: 0.06, wet: 0.4, delay: 0.02 * i }));
    this.noise({ f: 1200, f2: 200, d: 0.3, g: 0.3, wet: 0.3 });
    this.tone({ f: 110, f2: 55, d: 0.4, g: 0.4 });
  }

  /** Смена арены: подъём + цифровое заикание + удар */
  shift() {
    this.tone({ f: 100, f2: 1400, type: 'sawtooth', a: 0.05, d: 0.4, g: 0.08, wet: 0.3 });
    this.noise({ f: 300, f2: 5000, type: 'bandpass', q: 1.5, a: 0.2, d: 0.25, g: 0.25 });
    for (let i = 0; i < 7; i++) this.tone({ f: vary(600, 1200), type: 'square', d: 0.025, g: 0.06, delay: 0.08 + i * 0.045, x: Math.random() * W, wet: 0 });
    this.tone({ f: 90, f2: 35, d: 0.35, g: 0.6, delay: 0.42, wet: 0.3 });
    this.noise({ f: 1500, f2: 100, d: 0.3, g: 0.35, delay: 0.42, wet: 0.3 });
  }

  /** Отсчёт последних секунд */
  tick(urgent = false) {
    this.tone({ f: urgent ? 1400 : 1000, type: 'square', d: 0.05, g: urgent ? 0.1 : 0.07, wet: 0 });
  }

  ko() {
    this.duck(0.2, 1.5);
    this.tone({ f: 110, f2: 38, d: 1.3, g: 0.6, wet: 0.3 });
    this.tone({ f: 880, d: 1.6, g: 0.16, wet: 0.6 });
    this.tone({ f: 880 * 2.76, d: 0.8, g: 0.06, wet: 0.6 });
    this.noise({ f: 900, f2: 80, d: 0.9, g: 0.45, wet: 0.4 });
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      this.tone({ f, type: 'square', d: 0.14, g: 0.16, delay: i * 0.1, wet: 0.2 });
      this.tone({ f: f / 2, type: 'triangle', d: 0.14, g: 0.24, delay: i * 0.1 });
    });
    [523, 659, 784, 1047].forEach((f) => this.tone({ f, type: 'square', d: 0.7, g: 0.09, delay: 0.42, wet: 0.4, vib: [6, 15] }));
  }

  lose() {
    [392, 370, 349].forEach((f, i) => this.tone({ f, type: 'sawtooth', d: 0.28, g: 0.22, delay: i * 0.3, wet: 0.3 }));
    this.tone({ f: 330, f2: 300, type: 'sawtooth', d: 0.9, g: 0.22, delay: 0.9, wet: 0.4, vib: [6, 50] });
  }

  // ------------------------------------------------------------------ меню

  select() {
    this.tone({ f: 660, type: 'square', d: 0.05, g: 0.13, wet: 0 });
  }

  confirm() {
    this.tone({ f: 660, type: 'square', d: 0.06, g: 0.14, wet: 0.1 });
    this.tone({ f: 990, type: 'square', d: 0.1, g: 0.14, delay: 0.06, wet: 0.15 });
  }

  /** «Голос» бойца — короткая очередь блипов */
  voice(id: string, x?: number) {
    const v = VOICES[id] ?? VOICES.shifty;
    for (let i = 0; i < v.n; i++) {
      const f = vary(v.f, 120);
      this.tone({ f, f2: v.slide ? f * v.slide : undefined, type: v.type, d: 0.05, g: v.type === 'sine' ? 0.2 : v.type === 'sawtooth' ? 0.2 : 0.13, delay: i * 0.065, x, wet: 0.05, vib: v.vib });
    }
  }
}

export const sfx = new Sfx();
