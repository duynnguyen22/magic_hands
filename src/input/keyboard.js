import { randFloat } from '../utils/math.js';

/** Number keys → item to spawn. */
const SPAWN_KEYS = Object.freeze({ 1: 'tree', 2: 'snowman', 3: 'gift', 4: 'candy', 5: 'star', 6: 'hat' });

/** Form fields whose typing must not trigger shortcuts (e.g. the card name). */
const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Random spot in the upper-middle of the camera image. */
const randomSpot = () => ({ x: randFloat(0.15, 0.85), y: randFloat(0.23, 0.5) });

/** Actions that name a player; Shift sends them for the right player (player 1). */
const PLAYER_ACTIONS = Object.freeze(['spawn', 'hearts', 'blizzard']);

/**
 * The key name to match. Shift turns '1' into '!' in `key`, so digits come
 * from `code` (KeyboardEvent.code, e.g. 'Digit1') instead.
 * @param {string} key
 * @param {string} code
 * @returns {string}
 */
const keyName = (key, code) => (code.startsWith('Digit') ? code.slice(5) : key.toLowerCase());

/**
 * The Action for a normalised key name, without any player.
 * @param {string} k  Lower-case key name.
 * @returns {import('../types.js').Action | null}
 */
function actionForName(k) {
  if (SPAWN_KEYS[k]) return { type: 'spawn', item: SPAWN_KEYS[k], at: randomSpot() };
  if (k === '7') return { type: 'hearts', at: { x: randFloat(0.4, 0.6), y: randFloat(0.3, 0.6) } };
  if (k === '0') return { type: 'melt' };
  if (k === 'b') return { type: 'blizzard' };
  if (k === 'm') return { type: 'toggleMute' };
  if (k === 'c') return { type: 'cardStart' };
  if (k === 'g') return { type: 'gameStart' };
  if (k === 'd') return { type: 'gameDaily' };
  if (k === 'v') return { type: 'raceStart' };
  if (k === 'escape') return { type: 'leave' };
  if (k === 'h') return { type: 'toggleHideMe' };
  if (k === '?') return { type: 'tourStart' };
  return null;
}

/**
 * Maps a key to an Action, or null. Pure, so it is easy to test.
 * Shift adds `player: 1` only to player actions, so every other Action keeps
 * its exact shape.
 * @param {string} key  KeyboardEvent.key
 * @param {{ shift?: boolean, code?: string }} [modifiers]  KeyboardEvent.shiftKey and .code
 * @returns {import('../types.js').Action | null}
 */
export function keyToAction(key, { shift = false, code = '' } = {}) {
  const action = actionForName(keyName(key, code));
  if (!action) return null;
  return shift && PLAYER_ACTIONS.includes(action.type) ? { ...action, player: 1 } : action;
}

/**
 * The key that spawns an item, e.g. to hint keyboard players which key fills the next card spot.
 * @param {string} item  Catalog item key.
 * @returns {string | null} KeyboardEvent.key value, or null when no key spawns it.
 */
export function keyForItem(item) {
  const entry = Object.entries(SPAWN_KEYS).find(([, kind]) => kind === item);
  return entry ? entry[0] : null;
}

/** True when the key was typed into a text field or contenteditable element. */
const isEditable = (el) => Boolean(el && (el.isContentEditable || EDITABLE_TAGS.has(el.tagName)));

/**
 * Sends an Action for every mapped key press. Returns an unbind function.
 * Ignores keys typed into editable elements, and auto-repeat for everything
 * except spawns (holding H or C must not toggle over and over).
 * @param {EventTarget} target
 * @param {(action: import('../types.js').Action) => void} onAction
 */
export function bindKeyboard(target, onAction) {
  const handler = (event) => {
    if (isEditable(event.target)) return;
    const action = keyToAction(event.key, { shift: event.shiftKey, code: event.code });
    if (!action) return;
    if (event.repeat && action.type !== 'spawn') return;
    onAction(action);
  };
  target.addEventListener('keydown', handler);
  return () => target.removeEventListener('keydown', handler);
}
