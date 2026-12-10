import { pick } from '../utils/math.js';

const ROOT_NOTES = [523.25, 587.33, 659.25, 783.99];
const NOTE_S = 0.5;
const BEEP_HZ = 880; // countdown tick pitch
const CLICK_S = 0.08; // shutter noise length
const ROAR_HZ = 160; // angry growl starting pitch (Hz)
const ROAR_S = 0.6; // angry growl duration (s)
const ROAR_SLIDE = 0.4; // pitch drop ratio over the growl
const ROAR_GAIN = 0.14; // sawtooth growl volume
const ROAR_NOISE_FROM_HZ = 140; // low bandpass start for growl noise
const ROAR_NOISE_TO_HZ = 360; // bandpass peak for growl noise
const ROAR_NOISE_PEAK = 0.28; // growl noise peak volume
const CRACK_S = 0.25; // card crack total length (s)
const CRACK_NOISE_S = 0.08; // the sharp noise burst at the start of the crack (s)
const CRACK_NOISE_FROM_HZ = 6000; // crack burst bandpass start
const CRACK_NOISE_TO_HZ = 2500; // crack burst bandpass end
const CRACK_NOISE_PEAK = 0.35; // crack burst peak volume
const CRACK_PING_HZ = 2400; // the falling ping's starting pitch (Hz)
const CRACK_PING_SLIDE = 0.5; // pitch drop ratio over the ping
const CRACK_PING_GAIN = 0.1; // ping volume
const STREAK_ROOT_HZ = 523.25; // C5: a streak's first hit; each hit in a row climbs one pentatonic step
const PENTATONIC = [0, 2, 4, 7, 9]; // major pentatonic, semitones above the octave's root
const STREAK_TOP_STEP = 10; // two octaves up, then the climb holds
const SEMITONES = 12;
const TIER_ROOT_HZ = 392; // G4: the multiplier fanfare starts here and rises a fourth per tier
const TIER_STEP = 4 / 3;
const TICK_HZ = 1320; // final-seconds tick
const TICK_LAST_HZ = 1760; // the last 3 seconds tick higher
const TICK_LAST_FROM = 3;

/** Frequency of the `step`-th note up the major pentatonic from `root` (Hz). */
const pentatonic = (root, step) => {
  const octave = Math.floor(step / PENTATONIC.length);
  return root * 2 ** ((octave * SEMITONES + PENTATONIC[step % PENTATONIC.length]) / SEMITONES);
};

/**
 * Named sounds, built from the synth primitives below. To add a sound, add a
 * recipe; Sfx itself doesn't change.
 * @type {Readonly<Record<string, (synth: Sfx, params?: any) => void>>}
 */
const RECIPES = Object.freeze({
  spawn: (synth) => {
    const root = pick(ROOT_NOTES);
    synth.arpeggio([root, root * 1.25, root * 1.5, root * 2], { wave: 'triangle', step: 0.06, gain: 0.14 });
  },
  /** A hit in a streak: the same sparkle, pitched one pentatonic step higher per hit in a row. */
  streakHit: (synth, { streak = 1 } = {}) => {
    const root = pentatonic(STREAK_ROOT_HZ, Math.min(Math.max(streak - 1, 0), STREAK_TOP_STEP));
    synth.arpeggio([root, root * 1.25, root * 1.5, root * 2], { wave: 'triangle', step: 0.05, gain: 0.14 });
  },
  /** A new streak multiplier: a rising major-triad fanfare, higher for each tier. */
  tierUp: (synth, { multiplier = 2 } = {}) => {
    const root = TIER_ROOT_HZ * TIER_STEP ** (multiplier - 2);
    const chord = [root, root * 1.25, root * 1.5, root * 2, root * 2.5, root * 3];
    synth.arpeggio(chord, { wave: 'square', step: 0.07, gain: 0.05, length: 0.35 });
    synth.arpeggio(chord, { wave: 'triangle', step: 0.07, gain: 0.12, length: 0.6 });
  },
  /** One of the round's final seconds ticking away; the last few tick higher. */
  tick: (synth, { second = 10 } = {}) => {
    const hz = second <= TICK_LAST_FROM ? TICK_LAST_HZ : TICK_HZ;
    synth.arpeggio([hz], { wave: 'square', step: 0, gain: 0.05, length: 0.08 });
  },
  love: (synth) =>
    synth.arpeggio([659.25, 783.99, 987.77, 1318.5, 987.77, 1318.5], { wave: 'sine', step: 0.11, gain: 0.14 }),
  melt: (synth) => synth.arpeggio([523, 392, 262], { wave: 'sawtooth', step: 0.12, gain: 0.06, slide: 1 / 3 }),
  wind: (synth) => synth.whoosh(1.5),
  beep: (synth) => synth.arpeggio([BEEP_HZ], { wave: 'sine', step: 0, gain: 0.18, length: 0.15 }),
  shutter: (synth) => synth.whoosh(CLICK_S, { from: 3000, to: 1200, peak: 0.4 }),
  cheer: (synth) =>
    synth.arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], { wave: 'triangle', step: 0.09, gain: 0.14 }),
  boop: (synth) => synth.arpeggio([330, 220], { wave: 'sine', step: 0.12, gain: 0.16, length: 0.25 }),
  roar: (synth) => {
    synth.arpeggio([ROAR_HZ], { wave: 'sawtooth', step: 0, gain: ROAR_GAIN, slide: ROAR_SLIDE, length: ROAR_S });
    synth.whoosh(ROAR_S, { from: ROAR_NOISE_FROM_HZ, to: ROAR_NOISE_TO_HZ, peak: ROAR_NOISE_PEAK });
  },
  crack: (synth) => {
    synth.whoosh(CRACK_NOISE_S, { from: CRACK_NOISE_FROM_HZ, to: CRACK_NOISE_TO_HZ, peak: CRACK_NOISE_PEAK });
    synth.arpeggio([CRACK_PING_HZ], { wave: 'sine', step: 0, gain: CRACK_PING_GAIN, slide: CRACK_PING_SLIDE, length: CRACK_S });
  },
});

/** Tiny WebAudio synth. Silent until unlock() runs inside a user gesture. */
export class Sfx {
  /** @type {AudioContext | null} */
  #ctx = null;
  #muted = false;

  /** Call from a click/keydown handler: browsers only allow audio after a user gesture. */
  unlock() {
    if (!this.#ctx) {
      try {
        this.#ctx = new AudioContext();
      } catch {
        return; // no audio support: stay silent
      }
    }
    this.#ctx.resume?.();
  }

  /** Flips mute. Returns true when now muted. */
  toggleMute() {
    this.#muted = !this.#muted;
    return this.#muted;
  }

  /**
   * @param {keyof typeof RECIPES} name
   * @param {object} [params]  for recipes that vary: `{ streak }` (streakHit), `{ multiplier }` (tierUp),
   *   `{ second }` (tick)
   */
  play(name, params) {
    if (!this.#ctx || this.#muted) return;
    RECIPES[name]?.(this, params);
  }

  /* ---- synth primitives, used by RECIPES ---- */

  /** Notes played one after another; `slide` bends each note's pitch by that factor; `length` is each note's duration (s). */
  arpeggio(freqs, { wave, step, gain, slide = 1, length = NOTE_S }) {
    const ctx = this.#ctx;
    freqs.forEach((freq, i) => {
      const t0 = ctx.currentTime + i * step;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, t0 + length);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length + 0.05);
    });
  }

  /** Filtered noise sweeping up and down: wind. */
  whoosh(duration, { from = 300, to = 1800, peak = 0.25 } = {}) {
    const ctx = this.#ctx;
    const now = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration * 0.47);
    filter.frequency.exponentialRampToValueAtTime(from * 4 / 3, now + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(peak, now + duration * 0.2);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(now);
  }
}
