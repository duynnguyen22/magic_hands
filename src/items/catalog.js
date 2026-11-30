import { buildTree } from './builders/tree.js';
import { buildSnowman } from './builders/snowman.js';
import { buildGift } from './builders/gift.js';
import { buildCandyCane } from './builders/candyCane.js';
import { buildStar } from './builders/star.js';
import { buildSantaHat } from './builders/santaHat.js';

/**
 * Every spawnable item. To add one: write a builder in ./builders/ and add a
 * row here. Nothing else needs to change (open for extension).
 *
 * @typedef {object} ItemDefinition
 * @property {() => import('three').Group} build
 *   Returns a NEW group whose origin sits at its base. May set
 *   `userData.tick(t, dt)` for its own animation.
 * @property {string} emoji              Shown in labels.
 * @property {number} color              Sparkle colour when it appears.
 * @property {[number, number]} size     Random size range (before ITEMS.SCALE).
 * @property {keyof typeof import('./motions.js').MOTIONS} motion  How it moves.
 * @property {string[]} notes            Toast lines; one is picked at random.
 */

/** @type {Readonly<Record<string, ItemDefinition>>} */
export const ITEM_CATALOG = Object.freeze({
  tree: {
    build: buildTree, emoji: '🎄', color: 0x44ff88, size: [0.8, 1.1], motion: 'fall',
    notes: ['Oh Christmas Tree! 🎄', 'Tree-mendous! 🎄', 'Pine-tastic! 🌲', 'Fir real?! 🎄', 'Spruce it up! 🌲'],
  },
  snowman: {
    build: buildSnowman, emoji: '⛄', color: 0xbfe6ff, size: [0.85, 1.05], motion: 'fall',
    notes: ['Snow-body asked, but here he is ⛄', 'Chill out, dude ⛄', 'Frosty vibes only ⛄', 'Ice to meet you! ⛄'],
  },
  gift: {
    build: buildGift, emoji: '🎁', color: 0xff5ab4, size: [0.8, 1.1], motion: 'fall',
    notes: ['Unwrap me! 🎁', "It's probably socks 🧦", 'Present-ing...! 🎁', 'Something is in there 👀'],
  },
  candy: {
    build: buildCandyCane, emoji: '🍬', color: 0xff4d5a, size: [0.8, 1.0], motion: 'pogo',
    notes: ['Sweet! 🍬', 'Candy cane-do attitude 🍬', 'Mint condition 🍬', 'Boing boing! 🍬'],
  },
  star: {
    build: buildStar, emoji: '⭐', color: 0xffe066, size: [0.7, 1.0], motion: 'float',
    notes: ["You're a star! ⭐", 'Twinkle twinkle ✨', 'Star-struck! 🌟'],
  },
  hat: {
    build: buildSantaHat, emoji: '🎅', color: 0xff3344, size: [0.9, 1.15], motion: 'fall',
    notes: ['Ho Ho Ho! 🎅', "Santa's lost hat 🎅", "Hat's the spirit! 🎅"],
  },
});
