import type { RoomConfig } from '../config/room.schema';
import type { Vec3 } from '../domain/layout';
import { PANNER } from '../domain/sound';

/**
 * Spatial sound for the room, built only from Web Audio nodes (no audio files):
 *  - every configured speaker is a PannerNode (HRTF) at its real position,
 *  - the listener sits at the selected seat's ears,
 *  - a small generated soundtrack feeds the speakers: pads on L/R, a melody on C,
 *    wind-like ambience on the surrounds, a sub kick, and a "fly-by" that crosses the room.
 * Created lazily on the first click, as browsers require.
 */

type Speaker = RoomConfig['speakers'][number];

const BPM = 84;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const LOOKAHEAD = 0.35;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Am – F – C – G, one chord per bar.
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 55, 64],
  [55, 59, 62],
];
// Melody for the centre speaker: [beat within a 4-bar phrase, midi note, length in beats].
const MELODY: [number, number, number][] = [
  [0, 76, 1], [1, 74, 0.5], [1.5, 72, 0.5], [2, 69, 1.5],
  [4, 72, 1], [5, 74, 0.5], [5.5, 76, 0.5], [6, 77, 1.5],
  [8, 76, 1], [9, 79, 1], [10, 76, 0.5], [10.5, 74, 0.5], [11, 72, 1],
  [12, 74, 1], [13, 71, 1], [14, 67, 2],
];
const CHECK_ORDER = ['L', 'C', 'R', 'SR', 'SL'];

interface SpeakerNodes {
  cfg: Speaker;
  input: GainNode;
  music: GainNode;
  panner: PannerNode;
  analyser: AnalyserNode;
  data: Float32Array<ArrayBuffer>;
  level: number;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number, seed = 1): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  // Pink-ish noise (Paul Kellet's economy filter) from a seeded LCG, so both surrounds differ.
  let s = seed * 9301 + 49297;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < d.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const white = (s / 0x7fffffff) * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
  }
  return buf;
}

function impulseResponse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

function setParam(p: AudioParam, v: number, t: number, tc = 0.06) {
  p.cancelScheduledValues(t);
  p.setTargetAtTime(v, t, tc);
}

export class SpatialAudio {
  readonly ctx: AudioContext;
  private master: GainNode;
  private musicBus: GainNode[] = [];
  private speakers = new Map<string, SpeakerNodes>();
  private reverbSend: GainNode;
  private sub: GainNode;
  private fly: GainNode;
  private noise: AudioBuffer;
  private padVoices: { speaker: string; oscs: OscillatorNode[]; pick: (chord: number[]) => number }[] = [];
  private timer = 0;
  private nextBar = 0;
  private bar = 0;
  private checkTimers: number[] = [];
  playing = false;

  constructor(private cfg: RoomConfig) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx({ latencyHint: 'playback' });
    const ctx = this.ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp).connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulseResponse(ctx, 1.5);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.22;
    this.reverbSend.connect(reverb).connect(this.master);

    this.noise = noiseBuffer(ctx, 3);

    for (const s of cfg.speakers) this.speakers.set(s.id, this.createSpeaker(s));

    // Low frequencies are not directional in a cinema: the sub goes straight to the mix.
    this.sub = ctx.createGain();
    this.sub.connect(this.master);
    this.fly = ctx.createGain();
    this.fly.connect(this.master);
    this.fly.connect(this.reverbSend);
    this.musicBus.push(this.sub, this.fly);

    this.createPads();
    this.createAmbience();
  }

  private createSpeaker(cfg: Speaker): SpeakerNodes {
    const ctx = this.ctx;
    const panner = new PannerNode(ctx, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: PANNER.refDistance,
      rolloffFactor: PANNER.rolloffFactor,
      maxDistance: PANNER.maxDistance,
      positionX: cfg.x,
      positionY: cfg.y,
      positionZ: cfg.z,
    });
    const input = ctx.createGain();
    const music = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    music.connect(input);
    input.connect(panner);
    input.connect(analyser);
    panner.connect(this.master);
    panner.connect(this.reverbSend);
    this.musicBus.push(music);
    return { cfg, input, music, panner, analyser, data: new Float32Array(analyser.fftSize), level: 0 };
  }

  /** Warm detuned-saw pads: low voicing on the left speaker, high voicing on the right. */
  private createPads() {
    const ctx = this.ctx;
    const voices: [string, (c: number[]) => number][] = [
      ['L', (c) => c[0] - 12],
      ['L', (c) => c[1]],
      ['R', (c) => c[2]],
      ['R', (c) => c[0] + 12],
    ];
    voices.forEach(([id, pick], i) => {
      const sp = this.speakers.get(id);
      if (!sp) return;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.013;
      const lfoAmt = ctx.createGain();
      lfoAmt.gain.value = 350;
      lfo.connect(lfoAmt).connect(filter.frequency);
      lfo.start();
      const g = ctx.createGain();
      g.gain.value = 0.05;
      filter.connect(g).connect(sp.music);
      const oscs = [-7, 7].map((detune) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.detune.value = detune;
        o.frequency.value = midi(pick(CHORDS[0]));
        o.connect(filter);
        o.start();
        return o;
      });
      this.padVoices.push({ speaker: id, oscs, pick });
    });
  }

  /** Slowly moving filtered noise on each surround: wind / distant sea. */
  private createAmbience() {
    const ctx = this.ctx;
    let k = 0;
    for (const sp of this.speakers.values()) {
      if (!sp.cfg.id.startsWith('S')) continue;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 600;
      band.Q.value = 0.9;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09 + k * 0.04;
      const amt = ctx.createGain();
      amt.gain.value = 380;
      lfo.connect(amt).connect(band.frequency);
      const g = ctx.createGain();
      g.gain.value = 0.5;
      src.connect(band).connect(g).connect(sp.music);
      src.start(0, k * 1.37); // different offset per side keeps them decorrelated
      lfo.start();
      k++;
    }
  }

  private scheduleBar(t: number, bar: number) {
    const chord = CHORDS[bar % CHORDS.length];
    for (const v of this.padVoices) for (const o of v.oscs) o.frequency.setTargetAtTime(midi(v.pick(chord)), t, 0.09);

    // Sub kick on beats 1 and 3.
    for (const beat of [0, 2]) this.kick(t + beat * BEAT);

    // Melody on the centre speaker.
    const centre = this.speakers.get('C');
    if (centre) {
      const phraseBeat = (bar % 4) * 4;
      for (const [b, note, len] of MELODY) {
        if (b < phraseBeat || b >= phraseBeat + 4) continue;
        this.pluck(centre.music, t + (b - phraseBeat) * BEAT, midi(note), len * BEAT);
      }
    }

    // A fly-by crosses the room every four bars, from behind-left to front-right.
    if (bar % 4 === 1) this.flyBy(t + BEAT);
  }

  private kick(t: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(this.sub);
    o.start(t);
    o.stop(t + 0.5);
  }

  private pluck(dest: AudioNode, t: number, freq: number, len: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2;
    const g = ctx.createGain();
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.35, len * 1.3));
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(dest);
    const end = t + Math.max(0.4, len * 1.3) + 0.05;
    o.start(t);
    o2.start(t);
    o.stop(end);
    o2.stop(end);
  }

  private flyBy(t: number) {
    const ctx = this.ctx;
    const dur = 3.2;
    const { width, depth } = this.cfg.room;
    const panner = new PannerNode(ctx, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: PANNER.refDistance,
      rolloffFactor: PANNER.rolloffFactor,
    });
    const from = { x: -width * 0.45, y: 6, z: depth * 0.95 };
    const to = { x: width * 0.45, y: 5, z: 0.5 };
    panner.positionX.setValueAtTime(from.x, t);
    panner.positionY.setValueAtTime(from.y, t);
    panner.positionZ.setValueAtTime(from.z, t);
    panner.positionX.linearRampToValueAtTime(to.x, t + dur);
    panner.positionY.linearRampToValueAtTime(to.y, t + dur);
    panner.positionZ.linearRampToValueAtTime(to.z, t + dur);

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.5);
    lp.frequency.exponentialRampToValueAtTime(400, t + dur);
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    // Pitch falls as it passes: a simple Doppler impression.
    hum.frequency.setValueAtTime(150, t);
    hum.frequency.linearRampToValueAtTime(140, t + dur * 0.45);
    hum.frequency.exponentialRampToValueAtTime(92, t + dur * 0.65);
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 700;
    const humG = ctx.createGain();
    humG.gain.value = 0.12;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp).connect(g);
    hum.connect(humLp).connect(humG).connect(g);
    g.connect(panner).connect(this.fly);
    src.start(t, Math.random() * 2);
    hum.start(t);
    src.stop(t + dur + 0.05);
    hum.stop(t + dur + 0.05);
    hum.onended = () => panner.disconnect();
  }

  private tick = () => {
    const ahead = this.ctx.currentTime + LOOKAHEAD;
    while (this.nextBar < ahead) {
      this.scheduleBar(this.nextBar, this.bar);
      this.nextBar += BAR;
      this.bar++;
    }
  };

  async start() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const t = this.ctx.currentTime;
    this.nextBar = t + 0.08;
    this.bar = 0;
    window.clearInterval(this.timer);
    this.timer = window.setInterval(this.tick, 60);
    this.tick();
    setParam(this.master.gain, 0.9, t, 0.25);
    this.playing = true;
  }

  stop() {
    this.cancelCheck();
    const t = this.ctx.currentTime;
    setParam(this.master.gain, 0, t, 0.12);
    window.clearInterval(this.timer);
    this.playing = false;
    window.setTimeout(() => {
      if (!this.playing) void this.ctx.suspend();
    }, 700);
  }

  /** Browsers keep audio running in hidden tabs; pause it there. */
  setHidden(hidden: boolean) {
    if (!this.playing) return;
    if (hidden) {
      window.clearInterval(this.timer);
      void this.ctx.suspend();
    } else {
      void this.start();
    }
  }

  setListener(pos: Vec3, forward: Vec3, up: Vec3 = { x: 0, y: 1, z: 0 }) {
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      setParam(l.positionX, pos.x, t);
      setParam(l.positionY, pos.y, t);
      setParam(l.positionZ, pos.z, t);
      setParam(l.forwardX, forward.x, t, 0.03);
      setParam(l.forwardY, forward.y, t, 0.03);
      setParam(l.forwardZ, forward.z, t, 0.03);
      setParam(l.upX, up.x, t, 0.03);
      setParam(l.upY, up.y, t, 0.03);
      setParam(l.upZ, up.z, t, 0.03);
    } else {
      // Older Firefox / Safari
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  /** Smoothed signal level per speaker (0..1), for the visual rings. */
  levels(): Map<string, number> {
    const out = new Map<string, number>();
    for (const [id, sp] of this.speakers) {
      sp.analyser.getFloatTimeDomainData(sp.data);
      let sum = 0;
      for (let i = 0; i < sp.data.length; i++) sum += sp.data[i] * sp.data[i];
      const rms = Math.sqrt(sum / sp.data.length);
      sp.level += (Math.min(1, rms * 4) - sp.level) * 0.3;
      out.set(id, this.playing ? sp.level : 0);
    }
    return out;
  }

  /** Pink-noise burst from each speaker in turn, as in a cinema's channel check. */
  speakerCheck(onStep: (id: string | null) => void) {
    this.cancelCheck();
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.15;
    for (const g of this.musicBus) setParam(g.gain, 0.08, ctx.currentTime, 0.1);
    const order = CHECK_ORDER.filter((id) => this.speakers.has(id));
    const step = 1.45;
    order.forEach((id, i) => {
      const t = t0 + i * step;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1000;
      band.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1.4, t + 0.04);
      g.gain.setValueAtTime(1.4, t + 1.0);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      src.connect(band).connect(g).connect(this.speakers.get(id)!.input);
      src.start(t, i * 0.31);
      src.stop(t + 1.15);
      this.checkTimers.push(window.setTimeout(() => onStep(id), (t - ctx.currentTime) * 1000));
    });
    this.checkTimers.push(
      window.setTimeout(() => {
        for (const g of this.musicBus) setParam(g.gain, 1, this.ctx.currentTime, 0.3);
        onStep(null);
      }, (t0 + order.length * step - ctx.currentTime) * 1000),
    );
  }

  cancelCheck() {
    this.checkTimers.forEach((id) => window.clearTimeout(id));
    this.checkTimers = [];
    for (const g of this.musicBus) setParam(g.gain, 1, this.ctx.currentTime, 0.1);
  }
}

let engine: SpatialAudio | null = null;

export const audioSupported = () =>
  typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window);

/** The single engine, created on first use (must be inside a user gesture). */
export function getAudio(cfg: RoomConfig): SpatialAudio {
  engine ??= new SpatialAudio(cfg);
  return engine;
}

/** The engine if it already exists; never creates one. */
export const peekAudio = () => engine;
