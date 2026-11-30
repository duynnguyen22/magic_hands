import { pick } from '../utils/math.js';

const ROOT_NOTES = [523.25, 587.33, 659.25, 783.99];
const NOTE_S = 0.5;

/**
 * Named sounds, built from the synth primitives below. To add a sound, add a
 * recipe; Sfx itself doesn't change.
 * @type {Readonly<Record<string, (synth: Sfx) => void>>}
 */
const RECIPES = Object.freeze({
  spawn: (synth) => {
    const root = pick(ROOT_NOTES);
    synth.arpeggio([root, root * 1.25, root * 1.5, root * 2], { wave: 'triangle', step: 0.06, gain: 0.14 });
  },
  love: (synth) =>
    synth.arpeggio([659.25, 783.99, 987.77, 1318.5, 987.77, 1318.5], { wave: 'sine', step: 0.11, gain: 0.14 }),
  melt: (synth) => synth.arpeggio([523, 392, 262], { wave: 'sawtooth', step: 0.12, gain: 0.06, slide: 1 / 3 }),
  wind: (synth) => synth.whoosh(1.5),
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

  /** @param {keyof typeof RECIPES} name */
  play(name) {
    if (!this.#ctx || this.#muted) return;
    RECIPES[name]?.(this);
  }

  /* ---- synth primitives, used by RECIPES ---- */

  /** Notes played one after another; `slide` bends each note's pitch by that factor. */
  arpeggio(freqs, { wave, step, gain, slide = 1 }) {
    const ctx = this.#ctx;
    freqs.forEach((freq, i) => {
      const t0 = ctx.currentTime + i * step;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, t0 + NOTE_S);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + NOTE_S);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + NOTE_S + 0.05);
    });
  }

  /** Filtered noise sweeping up and down: wind. */
  whoosh(duration) {
    const ctx = this.#ctx;
    const now = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + duration * 0.47);
    filter.frequency.exponentialRampToValueAtTime(400, now + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(0.25, now + duration * 0.2);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(now);
  }
}
