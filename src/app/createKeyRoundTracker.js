/** Action types RushGame scores; any other key (mute, melt, leave…) does not help a round. */
const GAME_ACTION_TYPES = Object.freeze(new Set(['spawn', 'hearts', 'blizzard']));

/**
 * Remembers whether the keyboard helped the current Gesture Rush round: a round in which any scored key
 * reached the game while it was playing is keyboard-assisted, and the leaderboard leaves it out. Keys
 * stay usable. The mark belongs to the round it was made in, so a new round (game.round moves) clears it.
 * @param {{ game: { isPlaying: boolean, round: number } }} deps
 * @returns {{ note: (action: import('../types.js').Action) => void, usedKeys: () => boolean }}
 *   `note`: call with each keyboard Action before it is dispatched; `usedKeys`: this round was keyboard-assisted
 */
export function createKeyRoundTracker({ game }) {
  let keyedRound = null; // the game.round a scored key reached, or null
  return {
    note(action) {
      if (game.isPlaying && GAME_ACTION_TYPES.has(action.type)) keyedRound = game.round;
    },
    usedKeys: () => keyedRound !== null && keyedRound === game.round,
  };
}
