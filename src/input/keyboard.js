import { randFloat } from '../utils/math.js';

/** Number keys → item to spawn. */
const SPAWN_KEYS = Object.freeze({ 1: 'tree', 2: 'snowman', 3: 'gift', 4: 'candy', 5: 'star', 6: 'hat' });

/** Random spot in the upper-middle of the camera image. */
const randomSpot = () => ({ x: randFloat(0.15, 0.85), y: randFloat(0.23, 0.5) });

/**
 * Maps a key to an Action, or null. Pure, so it is easy to test.
 * @param {string} key  KeyboardEvent.key
 * @returns {import('../types.js').Action | null}
 */
export function keyToAction(key) {
  const k = key.toLowerCase();
  if (SPAWN_KEYS[k]) return { type: 'spawn', item: SPAWN_KEYS[k], at: randomSpot() };
  if (k === '7') return { type: 'hearts', at: { x: randFloat(0.4, 0.6), y: randFloat(0.3, 0.6) } };
  if (k === '0') return { type: 'melt' };
  if (k === 'b') return { type: 'blizzard' };
  if (k === 'm') return { type: 'toggleMute' };
  if (k === 'c') return { type: 'cardStart' };
  if (k === 'escape') return { type: 'cardExit' };
  if (k === 'h') return { type: 'toggleHideMe' };
  return null;
}

/**
 * Sends an Action for every mapped key press. Returns an unbind function.
 * @param {EventTarget} target
 * @param {(action: import('../types.js').Action) => void} onAction
 */
export function bindKeyboard(target, onAction) {
  const handler = (event) => {
    const action = keyToAction(event.key);
    if (action) onAction(action);
  };
  target.addEventListener('keydown', handler);
  return () => target.removeEventListener('keydown', handler);
}
