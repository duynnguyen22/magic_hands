/**
 * @typedef {{ id: string, item: string, x: number, y: number, size: number, last?: boolean }} Spot
 *   x/y are card-space (0..1, top-left origin); size multiplies ITEMS.SCALE.
 *   last: fills only after every other spot (the Surprise! finale).
 * @typedef {{
 *   id: string, name: string, emoji: string, title: string,
 *   palette: { frame: string, accent: string, title: string, text: string },
 *   frame: 'candy' | 'pine' | 'confetti',
 *   finale?: 'scare',
 *   spots: ReadonlyArray<Spot>,
 * }} CardTemplate
 */

/**
 * Freezes a spot so shared layouts can't be edited at runtime.
 * @param {string} id
 * @param {string} item
 * @param {number} x card-space x (0..1)
 * @param {number} y card-space y (0..1)
 * @param {number} size
 * @param {{ last?: boolean }} [opts] `last` is set only when true
 * @returns {Readonly<Spot>}
 */
const spot = (id, item, x, y, size, { last } = {}) => Object.freeze(
  last ? { id, item, x, y, size, last: true } : { id, item, x, y, size },
);

/** Freezes a template, its palette and its spot list. Spot order = hint order. */
const template = (t) => Object.freeze({
  ...t,
  palette: Object.freeze(t.palette),
  spots: Object.freeze(t.spots),
});

/** The four card layouts, keyed by id. Spots sit around the edges, clear of the face zone. */
export const CARD_TEMPLATES = Object.freeze({
  classic: template({
    id: 'classic', name: 'Classic', emoji: '🎄', title: 'Merry Christmas!',
    palette: { frame: '#e63946', accent: '#ffffff', title: '#fff8e1', text: '#fff8e1' },
    frame: 'candy',
    spots: [
      spot('star', 'star', 0.15, 0.24, 0.55),
      spot('hat', 'hat', 0.85, 0.26, 0.6),
      spot('tree', 'tree', 0.13, 0.94, 0.6),
      spot('gift', 'gift', 0.37, 0.95, 0.5),
      spot('candy', 'candy', 0.63, 0.95, 0.5),
      spot('snowman', 'snowman', 0.87, 0.94, 0.6),
    ],
  }),
  cozy: template({
    id: 'cozy', name: 'Cozy', emoji: '⛄', title: 'Warm Wishes',
    palette: { frame: '#1b5e20', accent: '#ffcc80', title: '#fff3e0', text: '#ffe0b2' },
    frame: 'pine',
    spots: [
      spot('star', 'star', 0.14, 0.2, 0.55),
      spot('hat', 'hat', 0.86, 0.22, 0.6),
      spot('tree-l', 'tree', 0.12, 0.93, 0.65),
      spot('snowman', 'snowman', 0.5, 0.95, 0.65),
      spot('tree-r', 'tree', 0.88, 0.93, 0.65),
    ],
  }),
  party: template({
    id: 'party', name: 'Party', emoji: '🎁', title: 'Happy Holidays!',
    palette: { frame: '#6a1b9a', accent: '#ffd54f', title: '#ffffff', text: '#fff176' },
    frame: 'confetti',
    spots: [
      spot('star', 'star', 0.14, 0.22, 0.6),
      spot('hat', 'hat', 0.86, 0.2, 0.55),
      spot('gift-l', 'gift', 0.12, 0.94, 0.55),
      spot('candy-l', 'candy', 0.37, 0.95, 0.5),
      spot('candy-r', 'candy', 0.63, 0.95, 0.5),
      spot('gift-r', 'gift', 0.88, 0.94, 0.55),
    ],
  }),
  surprise: template({
    id: 'surprise', name: 'Surprise!', emoji: '😱', title: 'Surprise!',
    palette: { frame: '#0d47a1', accent: '#e1f5fe', title: '#ffffff', text: '#b3e5fc' },
    frame: 'pine',
    finale: 'scare',
    spots: [
      spot('star', 'star', 0.14, 0.22, 0.55),
      spot('hat', 'hat', 0.86, 0.22, 0.6),
      spot('tree', 'tree', 0.12, 0.94, 0.6),
      spot('gift', 'gift', 0.4, 0.95, 0.5),
      // The last spot: the snowman fills only after the others, then scares the player
      spot('snowman', 'snowman', 0.86, 0.94, 0.65, { last: true }),
    ],
  }),
});
