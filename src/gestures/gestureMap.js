/**
 * Single-hand MediaPipe gesture → what it does. To support another gesture,
 * add a row; GestureInterpreter picks it up automatically.
 * `action` is a partial Action; the interpreter adds the hand position as `at`.
 *
 * @typedef {{ emoji: string, result: string, action: Omit<import('../types.js').Action, 'at'> }} GestureEntry
 * @type {Readonly<Record<string, GestureEntry>>}
 */
export const GESTURE_MAP = Object.freeze({
  Open_Palm:   { emoji: '✋', result: '🎄', action: { type: 'spawn', item: 'tree' } },
  Closed_Fist: { emoji: '✊', result: '⛄', action: { type: 'spawn', item: 'snowman' } },
  Victory:     { emoji: '✌️', result: '🎁', action: { type: 'spawn', item: 'gift' } },
  Thumb_Up:    { emoji: '👍', result: '🍬', action: { type: 'spawn', item: 'candy' } },
  Pointing_Up: { emoji: '☝️', result: '⭐', action: { type: 'spawn', item: 'star' } },
  ILoveYou:    { emoji: '🤟', result: '🎅', action: { type: 'spawn', item: 'hat' } },
  Thumb_Down:  { emoji: '👎', result: '🫠', action: { type: 'melt' } },
});

/**
 * Gestures a hand may show while it wipes 👋 (open palm swept side to side → blizzard).
 * 'None' is allowed because a fast-moving palm blurs and often loses its label mid-sweep.
 */
export const WIPE_GESTURES = Object.freeze(['Open_Palm', 'None']);

/**
 * The gesture emoji that spawns an item, e.g. to hint which pose fills the next card spot.
 * @param {string} item  Catalog item key.
 * @returns {string | null} Gesture emoji, or null when no gesture spawns it.
 */
export function gestureForItem(item) {
  const entry = Object.values(GESTURE_MAP).find((g) => g.action.type === 'spawn' && g.action.item === item);
  return entry ? entry.emoji : null;
}
