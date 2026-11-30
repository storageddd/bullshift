// Процедурная чиптюн-музыка. Без файлов: секвенсор на WebAudio с планированием нот наперёд.
// У каждого трека — тональность, лад, гармония, рисунок баса и барабанов; мелодия генерируется
// из «зерна» по схеме A A' B A(финал), поэтому она одна и та же при каждом запуске и запоминается.

import { sfx } from './sound';

export type TrackId = 'menu' | 'select' | 'city' | 'ice' | 'dark' | 'moon' | 'mirror' | 'wing' | 'volcano' | 'circus' | 'factory' | 'water' | 'magnet' | 'casino' | 'sewer' | 'beach' | 'farm';
type Wave = 'pulse12' | 'pulse25' | 'pulse50' | 'triangle' | 'sawtooth' | 'sine';

interface Track {
  bpm: number;
  /** MIDI-нота тоники */
  root: number;
  scale: number[];
  /** ступени лада по тактам (8 тактов, по кругу) */
  prog: number[];
  seed: number;
  /** 16 шагов: R — тоника аккорда, O — октавой выше, 5 — квинта, 3 — терция, . — пауза */
  bass: string;
  bassWave: Wave;
  bassCut: number;
  bassGain: number;
  kick: string;
  snare: string;
  hat: string;
  arp?: { wave: Wave; oct: number; gain: number; rate: number; dir: 'up' | 'down' | 'bounce' };
  lead: { wave: Wave; oct: number; gain: number; density: number; echo: number; vib: number; bell?: boolean };
  pad?: number;
  swing?: number;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const HARM_MINOR = [0, 2, 3, 5, 7, 8, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];

const TRACKS: Record<TrackId, Track> = {
  // меню: бодрая тема в ля миноре, i–VI–III–VII
  menu: {
    bpm: 124, root: 57, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 2, 6], seed: 7,
    bass: 'R..R..O.R..5..O.', bassWave: 'pulse25', bassCut: 900, bassGain: 0.16,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    arp: { wave: 'pulse12', oct: 1, gain: 0.04, rate: 1, dir: 'up' },
    lead: { wave: 'pulse25', oct: 1, gain: 0.085, density: 0.5, echo: 0.25, vib: 10 },
  },
  // выбор бойца: лёгкий «магазинный» грув с раскачкой
  select: {
    bpm: 112, root: 60, scale: MAJOR, prog: [0, 5, 3, 4, 0, 5, 3, 4], seed: 21,
    bass: 'R...5...O...5.3.', bassWave: 'triangle', bassCut: 2000, bassGain: 0.22,
    kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.',
    lead: { wave: 'triangle', oct: 1, gain: 0.12, density: 0.4, echo: 0.2, vib: 0 },
    arp: { wave: 'pulse12', oct: 2, gain: 0.025, rate: 2, dir: 'bounce' },
    swing: 0.14,
  },
  // город: драйв в ми миноре
  city: {
    bpm: 150, root: 52, scale: MINOR, prog: [0, 5, 6, 0, 0, 5, 3, 4], seed: 3,
    bass: 'R.R.O.R.R.R.O.5.', bassWave: 'pulse25', bassCut: 1100, bassGain: 0.15,
    kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    arp: { wave: 'pulse12', oct: 2, gain: 0.03, rate: 1, dir: 'bounce' },
    lead: { wave: 'pulse25', oct: 1, gain: 0.08, density: 0.6, echo: 0.2, vib: 8 },
  },
  // лёд: дорийский ре, колокольчики и арпеджио
  ice: {
    bpm: 140, root: 62, scale: DORIAN, prog: [0, 3, 6, 4, 0, 3, 5, 4], seed: 11,
    bass: 'R...R...5...R.O.', bassWave: 'triangle', bassCut: 2000, bassGain: 0.24,
    kick: 'x.......x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.',
    arp: { wave: 'triangle', oct: 1, gain: 0.07, rate: 1, dir: 'up' },
    lead: { wave: 'sine', oct: 2, gain: 0.1, density: 0.45, echo: 0.35, vib: 0, bell: true },
  },
  // темнота: фригийский до-диез, редко и тревожно
  dark: {
    bpm: 116, root: 49, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 6], seed: 5,
    bass: 'R..R....R..R..O.', bassWave: 'sawtooth', bassCut: 450, bassGain: 0.2,
    kick: 'x.....x...x.....', snare: '............x...', hat: '....x.......x...',
    lead: { wave: 'pulse50', oct: 1, gain: 0.06, density: 0.3, echo: 0.45, vib: 25 },
  },
  // луна: лидийский фа, медленно, пэды и эхо
  moon: {
    bpm: 96, root: 53, scale: LYDIAN, prog: [0, 1, 5, 4, 0, 1, 3, 4], seed: 9,
    bass: 'R.......5.....O.', bassWave: 'triangle', bassCut: 2000, bassGain: 0.24,
    kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.',
    arp: { wave: 'pulse12', oct: 2, gain: 0.03, rate: 2, dir: 'bounce' },
    lead: { wave: 'triangle', oct: 1, gain: 0.11, density: 0.35, echo: 0.5, vib: 15 },
    pad: 0.035,
  },
  // крыло: приключенческий ре миксолидийский, быстро, «ветер в лицо»
  wing: {
    bpm: 156, root: 50, scale: MIXOLYDIAN, prog: [0, 6, 3, 0, 0, 6, 4, 4], seed: 17,
    bass: 'R.R.O.R.5.R.O.R.', bassWave: 'pulse25', bassCut: 1200, bassGain: 0.15,
    kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx',
    arp: { wave: 'pulse12', oct: 2, gain: 0.03, rate: 1, dir: 'up' },
    lead: { wave: 'pulse25', oct: 1, gain: 0.085, density: 0.6, echo: 0.25, vib: 12 },
  },
  // вулкан: тяжёлый фригийский ля, рваная бочка
  volcano: {
    bpm: 138, root: 45, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 6], seed: 23,
    bass: 'R.RR..R.R.RO..R.', bassWave: 'sawtooth', bassCut: 600, bassGain: 0.2,
    kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    lead: { wave: 'pulse50', oct: 1, gain: 0.07, density: 0.45, echo: 0.3, vib: 18 },
  },
  // цирк: «умпа-умпа» в до мажоре с раскачкой
  circus: {
    bpm: 132, root: 60, scale: MAJOR, prog: [0, 4, 4, 0, 3, 0, 4, 0], seed: 29,
    bass: 'R...5...R...5...', bassWave: 'triangle', bassCut: 2000, bassGain: 0.24,
    kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: '................',
    lead: { wave: 'pulse25', oct: 1, gain: 0.09, density: 0.6, echo: 0.15, vib: 14 },
    swing: 0.1,
  },
  // завод: механический ровный ритм в до миноре
  factory: {
    bpm: 128, root: 48, scale: MINOR, prog: [0, 0, 5, 6, 0, 0, 3, 4], seed: 31,
    bass: 'R.R.R.R.R.R.R.R.', bassWave: 'pulse25', bassCut: 900, bassGain: 0.14,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    arp: { wave: 'pulse12', oct: 1, gain: 0.03, rate: 2, dir: 'up' },
    lead: { wave: 'pulse12', oct: 1, gain: 0.07, density: 0.35, echo: 0.2, vib: 0 },
  },
  // глубина: медленный дорийский ля, эхо и пэды
  water: {
    bpm: 92, root: 57, scale: DORIAN, prog: [0, 3, 0, 4, 0, 3, 6, 4], seed: 37,
    bass: 'R.......O.......', bassWave: 'triangle', bassCut: 2000, bassGain: 0.22,
    kick: 'x.........x.....', snare: '........x.......', hat: '..x.......x.....',
    arp: { wave: 'triangle', oct: 1, gain: 0.05, rate: 2, dir: 'bounce' },
    lead: { wave: 'triangle', oct: 1, gain: 0.1, density: 0.35, echo: 0.55, vib: 20 },
    pad: 0.03,
  },
  // магнит: напряжённый гармонический ми минор, бегущее арпеджио
  magnet: {
    bpm: 146, root: 52, scale: HARM_MINOR, prog: [0, 0, 5, 4, 0, 0, 3, 4], seed: 41,
    bass: 'R.O.R.O.R.O.5.O.', bassWave: 'sawtooth', bassCut: 800, bassGain: 0.16,
    kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.',
    arp: { wave: 'pulse12', oct: 2, gain: 0.035, rate: 1, dir: 'bounce' },
    lead: { wave: 'pulse25', oct: 1, gain: 0.075, density: 0.5, echo: 0.25, vib: 8 },
  },
  // казино: джазовый свинг в фа лидийском, шагающий бас
  casino: {
    bpm: 120, root: 53, scale: LYDIAN, prog: [0, 1, 4, 0, 0, 5, 1, 4], seed: 43,
    bass: 'R.3.5.O.R.3.5.O.', bassWave: 'triangle', bassCut: 2000, bassGain: 0.22,
    kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.xx.xx.x.xx.xx.',
    lead: { wave: 'pulse25', oct: 1, gain: 0.085, density: 0.55, echo: 0.2, vib: 12 },
    swing: 0.18,
  },
  // канализация: вязкий си-бемоль минор, «капли» на хэтах, эхо
  sewer: {
    bpm: 100, root: 46, scale: MINOR, prog: [0, 0, 5, 4, 0, 1, 5, 4], seed: 47,
    bass: 'R...R..R....R.O.', bassWave: 'sawtooth', bassCut: 450, bassGain: 0.2,
    kick: 'x.....x...x.....', snare: '........x.......', hat: '..x...x..x....x.',
    lead: { wave: 'pulse50', oct: 1, gain: 0.065, density: 0.3, echo: 0.5, vib: 22 },
  },
  // неон-пляж: синтвейв — октавный бас, пэды, пила с эхом
  beach: {
    bpm: 112, root: 50, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 3, 4], seed: 53,
    bass: 'R.O.R.O.R.O.R.O.', bassWave: 'sawtooth', bassCut: 900, bassGain: 0.16,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    arp: { wave: 'pulse12', oct: 2, gain: 0.03, rate: 1, dir: 'up' },
    lead: { wave: 'sawtooth', oct: 1, gain: 0.05, density: 0.45, echo: 0.45, vib: 12 },
    pad: 0.03,
  },
  // бычья ферма: деревенский соль мажор, «банджо»-арпеджио
  farm: {
    bpm: 126, root: 55, scale: MAJOR, prog: [0, 0, 3, 0, 4, 3, 0, 4], seed: 59,
    bass: 'R...5...R...5.3.', bassWave: 'triangle', bassCut: 2000, bassGain: 0.24,
    kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: '................',
    arp: { wave: 'pulse12', oct: 1, gain: 0.045, rate: 1, dir: 'bounce' },
    lead: { wave: 'pulse25', oct: 1, gain: 0.08, density: 0.55, echo: 0.1, vib: 10 },
    swing: 0.08,
  },
  // зеркало: гармонический соль минор, быстро и нервно
  mirror: {
    bpm: 164, root: 55, scale: HARM_MINOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], seed: 13,
    bass: 'R.O.R.O.5.O.R.O.', bassWave: 'pulse25', bassCut: 1000, bassGain: 0.14,
    kick: 'x..x..x...x..x..', snare: '....x..x....x...', hat: 'xxxxxxxxxxxxxxxx',
    arp: { wave: 'pulse12', oct: 2, gain: 0.03, rate: 1, dir: 'down' },
    lead: { wave: 'sawtooth', oct: 1, gain: 0.045, density: 0.55, echo: 0.15, vib: 0 },
  },
};

const BARS = 8;
const STEPS = BARS * 16;

function rng(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Note {
  rel: number;
  len: number;
}

/** Мелодия на 8 тактов: A (2 такта), A' (вариация), B (новая), A (с окончанием на тонике) */
function genMelody(tr: Track): Array<Note | null> {
  const r = rng(tr.seed);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const motif = () => {
    const out: Array<{ pos: number; rel: number }> = [];
    let rel = pick([0, 2, 4]);
    for (let s = 0; s < 32; s++) {
      const strong = s % 4 === 0;
      const p = strong ? tr.lead.density + 0.25 : s % 2 === 0 ? tr.lead.density * 0.6 : tr.lead.density * 0.22;
      if (s === 0 || r() < p) {
        rel += pick([-2, -1, -1, 0, 1, 1, 2]);
        rel = Math.max(-3, Math.min(9, rel));
        // на сильных долях тянемся к звукам аккорда
        if (strong && rel % 2 !== 0 && r() < 0.6) rel += r() < 0.5 ? -1 : 1;
        out.push({ pos: s, rel });
      }
    }
    return out;
  };
  const A = motif();
  const B = motif();
  const A2 = A.map((n, i) => (i >= A.length - 3 ? { ...n, rel: n.rel + pick([-2, -1, 1, 2]) } : n));
  const Aend = A.filter((n) => n.pos < 24).concat([{ pos: 24, rel: 0 }]);
  const steps: Array<Note | null> = new Array(STEPS).fill(null);
  [A, A2, B, Aend].forEach((m, k) => {
    m.forEach((n, i) => {
      const next = i + 1 < m.length ? m[i + 1].pos : 32;
      const last = k === 3 && i === m.length - 1;
      steps[k * 32 + n.pos] = { rel: n.rel, len: last ? 8 : Math.min(4, next - n.pos) };
    });
  });
  return steps;
}

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class Music {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private echoIn: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private waves = new Map<string, PeriodicWave>();
  private noise: AudioBuffer | null = null;
  private melodies = new Map<TrackId, Array<Note | null>>();

  private wanted: TrackId | null = null;
  private current: TrackId | null = null;
  private step = 0;
  private nextTime = 0;
  intense = false;

  constructor() {
    setInterval(() => this.tick(), 25);
  }

  /** Включить трек (повторный вызов с тем же треком ничего не делает) */
  play(id: TrackId) {
    if (this.wanted === id) return;
    this.wanted = id;
    if (this.out && this.ctx) {
      this.out.gain.cancelScheduledValues(this.ctx.currentTime);
      this.out.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
    }
  }

  /** Плавно остановить */
  stop(fade = 0.4) {
    this.wanted = null;
    if (this.out && this.ctx) {
      const t = this.ctx.currentTime;
      this.out.gain.cancelScheduledValues(t);
      this.out.gain.setValueAtTime(this.out.gain.value, t);
      this.out.gain.linearRampToValueAtTime(0.0001, t + fade);
    }
  }

  setIntensity(on: boolean) {
    this.intense = on;
  }

  private init(ctx: AudioContext) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.connect(sfx.musicInput!);
    // эхо для мелодии
    this.echoIn = ctx.createGain();
    this.echoDelay = ctx.createDelay(2);
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2500;
    this.echoIn.connect(this.echoDelay).connect(tone).connect(fb).connect(this.echoDelay);
    tone.connect(this.out);
    // импульсные волны NES: скважность 12.5%, 25%, 50%
    for (const [name, duty] of [['pulse12', 0.125], ['pulse25', 0.25], ['pulse50', 0.5]] as const) {
      const n = 48;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      this.waves.set(name, ctx.createPeriodicWave(real, imag));
    }
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // ------------------------------------------------------------------ планировщик

  private tick() {
    const ctx = sfx.context;
    if (!ctx || !sfx.musicInput) return;
    if (this.ctx !== ctx) this.init(ctx);
    if (this.wanted !== this.current) {
      this.current = this.wanted;
      this.step = 0;
      if (this.current) {
        this.nextTime = Math.max(this.nextTime, ctx.currentTime + 0.05);
        this.echoDelay!.delayTime.setValueAtTime((60 / TRACKS[this.current].bpm) * 0.75, ctx.currentTime);
      }
    }
    if (!this.current) return;
    const tr = TRACKS[this.current];
    // вкладка была скрыта — не пытаемся «догнать» пропущенное
    if (this.nextTime < ctx.currentTime - 0.1) this.nextTime = ctx.currentTime + 0.05;
    const stepDur = 60 / tr.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.2) {
      const swing = this.step % 2 === 1 ? (tr.swing ?? 0) * stepDur : 0;
      this.playStep(tr, this.step, this.nextTime + swing, stepDur);
      this.step = (this.step + 1) % STEPS;
      this.nextTime += stepDur;
    }
  }

  private degToMidi(tr: Track, deg: number, oct: number) {
    const s = tr.scale;
    const o = Math.floor(deg / 7);
    return tr.root + 12 * (oct + o) + s[((deg % 7) + 7) % 7];
  }

  private playStep(tr: Track, step: number, t: number, sd: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = tr.prog[bar % tr.prog.length];

    // барабаны
    if (tr.kick[s] === 'x' || (this.intense && s % 8 === 6)) this.kick(t);
    if (tr.snare[s] === 'x') this.snare(t);
    if (tr.hat[s] === 'x' || (this.intense && s % 2 === 1)) this.hat(t, false);
    if (tr.hat[s] === 'o') this.hat(t, true);

    // бас
    const b = tr.bass[s];
    if (b && b !== '.') {
      let len = 1;
      while (s + len < 16 && tr.bass[s + len] === '.' && len < 4) len++;
      const deg = b === '5' ? chord + 4 : b === '3' ? chord + 2 : chord;
      const m = this.degToMidi(tr, deg, b === 'O' ? 0 : -1);
      this.voice(t, m, len * sd * 0.85, tr.bassWave, tr.bassGain, { cut: tr.bassCut });
    }

    // пэд — на начало такта
    if (tr.pad && s === 0) {
      for (const k of [0, 2, 4]) this.voice(t, this.degToMidi(tr, chord + k, 0), sd * 16, 'sawtooth', tr.pad, { cut: 900, a: 0.4, rel: 0.6 });
    }

    // арпеджио
    if (tr.arp && s % tr.arp.rate === 0) {
      const tones = [0, 2, 4, 7];
      const i = Math.floor(s / tr.arp.rate);
      let idx = i % 4;
      if (tr.arp.dir === 'down') idx = 3 - idx;
      if (tr.arp.dir === 'bounce') idx = [0, 1, 2, 3, 2, 1][i % 6];
      this.voice(t, this.degToMidi(tr, chord + tones[idx], tr.arp.oct), sd * tr.arp.rate * 0.7, tr.arp.wave, tr.arp.gain, { rel: 0.03 });
    }

    // мелодия
    let mel = this.melodies.get(this.current!);
    if (!mel) {
      mel = genMelody(tr);
      this.melodies.set(this.current!, mel);
    }
    const n = mel[step];
    if (n) {
      const m = this.degToMidi(tr, chord + n.rel, tr.lead.oct);
      const dur = n.len * sd * 0.9;
      if (tr.lead.bell) this.bell(t, m, tr.lead.gain, tr.lead.echo);
      else this.voice(t, m, dur, tr.lead.wave, tr.lead.gain, { vib: n.len >= 2 ? tr.lead.vib : 0, echo: tr.lead.echo });
      // в напряжённый момент мелодия дублируется октавой выше
      if (this.intense) this.voice(t, m + 12, dur, 'pulse12', tr.lead.gain * 0.45, { echo: tr.lead.echo });
    }
  }

  // ------------------------------------------------------------------ инструменты

  private osc(wave: Wave) {
    const o = this.ctx!.createOscillator();
    const pw = this.waves.get(wave);
    if (pw) o.setPeriodicWave(pw);
    else o.type = wave as OscillatorType;
    return o;
  }

  private voice(t: number, midi: number, dur: number, wave: Wave, gain: number, o: { cut?: number; a?: number; rel?: number; vib?: number; echo?: number } = {}) {
    const ctx = this.ctx!;
    const osc = this.osc(wave);
    osc.frequency.value = midiHz(midi);
    const g = ctx.createGain();
    const a = o.a ?? 0.005;
    const rel = o.rel ?? 0.06;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.linearRampToValueAtTime(gain * 0.7, t + a + 0.08);
    g.gain.setValueAtTime(gain * 0.7, t + Math.max(a + 0.08, dur));
    g.gain.linearRampToValueAtTime(0.0001, t + Math.max(a + 0.08, dur) + rel);
    let node: AudioNode = osc;
    if (o.cut) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.cut * 2.5, t);
      f.frequency.exponentialRampToValueAtTime(o.cut, t + 0.12);
      node.connect(f);
      node = f;
    }
    if (o.vib) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(o.vib, t + Math.min(0.25, dur));
      lfo.connect(depth).connect(osc.detune);
      lfo.start(t);
      lfo.stop(t + dur + rel + 0.05);
    }
    node.connect(g).connect(this.out!);
    if (o.echo) {
      const e = ctx.createGain();
      e.gain.value = o.echo;
      g.connect(e).connect(this.echoIn!);
    }
    osc.start(t);
    osc.stop(t + dur + rel + 0.05);
  }

  private bell(t: number, midi: number, gain: number, echo: number) {
    const ctx = this.ctx!;
    const f = midiHz(midi);
    for (const [k, g, d] of [[1, 1, 0.7], [2.76, 0.35, 0.25], [5.4, 0.12, 0.1]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * k;
      const v = ctx.createGain();
      v.gain.value = 0;
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(gain * g, t + 0.003);
      v.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(v).connect(this.out!);
      if (echo && k === 1) {
        const e = ctx.createGain();
        e.gain.value = echo;
        v.connect(e).connect(this.echoIn!);
      }
      o.start(t);
      o.stop(t + d + 0.05);
    }
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 0.25);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, gain: number, d: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f).connect(g).connect(this.out!);
    src.start(t + 0.0005, Math.random() * 0.8);
    src.stop(t + d + 0.05);
  }

  private snare(t: number) {
    this.noiseHit(t, 'bandpass', 1900, 0.32, 0.13);
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.06);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 0.1);
  }

  private hat(t: number, open: boolean) {
    this.noiseHit(t, 'highpass', 7500, open ? 0.07 : 0.06, open ? 0.12 : 0.03);
  }
}

export const music = new Music();
