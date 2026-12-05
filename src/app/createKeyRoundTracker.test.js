import { describe, expect, it } from 'vitest';
import { createKeyRoundTracker } from './createKeyRoundTracker.js';

const AT = { x: 0.5, y: 0.5 };

/** A RushGame stand-in: only the phase and the round counter matter here. */
function fakeGame() {
  return {
    phase: 'off', round: 0,
    get isPlaying() { return this.phase === 'playing'; },
    startRound() { this.round += 1; this.phase = 'countdown'; },
  };
}

function setup() {
  const game = fakeGame();
  return { game, keys: createKeyRoundTracker({ game }) };
}

describe('createKeyRoundTracker', () => {
  it('starts with no keys used', () => {
    expect(setup().keys.usedKeys()).toBe(false);
  });

  it.each([
    { type: 'spawn', item: 'tree', at: AT },
    { type: 'hearts', at: AT },
    { type: 'blizzard' },
  ])('marks the round when a $type key reaches a playing game', (action) => {
    const { game, keys } = setup();
    game.startRound();
    game.phase = 'playing';
    keys.note(action);
    expect(keys.usedKeys()).toBe(true);
  });

  it('ignores keys the game does not take', () => {
    const { game, keys } = setup();
    game.startRound();
    game.phase = 'playing';
    for (const type of ['melt', 'toggleMute', 'gameStart', 'leave', 'toggleHideMe', 'cardStart']) keys.note({ type });
    expect(keys.usedKeys()).toBe(false);
  });

  it.each(['off', 'practice', 'countdown', 'results'])('ignores item keys while the game is %s', (phase) => {
    const { game, keys } = setup();
    game.startRound();
    game.phase = phase;
    keys.note({ type: 'spawn', item: 'tree', at: AT });
    expect(keys.usedKeys()).toBe(false);
  });

  it('keeps the mark through the results, then clears it when a new round starts', () => {
    const { game, keys } = setup();
    game.startRound();
    game.phase = 'playing';
    keys.note({ type: 'spawn', item: 'tree', at: AT });
    game.phase = 'results';
    expect(keys.usedKeys()).toBe(true);
    game.startRound();
    expect(keys.usedKeys()).toBe(false);
  });
});
