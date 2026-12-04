import { EVENTS, QUALITY } from '../config.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};

/**
 * Quality on the frame loop: feeds the governor each frame's real time and, when it steps down,
 * applies the level (renderer pixel ratio, snow, how often hands are detected) and counts it.
 *
 * @param {object} deps
 * @param {Pick<import('./QualityGovernor.js').QualityGovernor, 'update' | 'fps'>} deps.governor
 * @param {{ setMaxPixelRatio: (cap: number) => void }} deps.stage
 * @param {{ setDensity: (share: number) => void }} deps.snow
 * @param {{ setDetectEvery: (frames: number) => void }} deps.handInput
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]
 * @param {typeof QUALITY.LEVELS} [deps.levels]
 * @returns {{ update: (dt: number) => void }}  dt: the frame's real duration (s)
 */
export function createQualityFlow({ governor, stage, snow, handInput, track = NO_TRACK, levels = QUALITY.LEVELS }) {
  return {
    update(dt) {
      const level = governor.update(dt);
      if (level === null) return;
      const { PIXEL_RATIO, SNOW, DETECT_EVERY } = levels[level];
      stage.setMaxPixelRatio(PIXEL_RATIO);
      snow.setDensity(SNOW);
      handInput.setDetectEvery(DETECT_EVERY);
      track(EVENTS.QUALITY_LOWERED, { level, fps: Math.round(governor.fps) });
    },
  };
}
