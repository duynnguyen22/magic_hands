import { MESSAGES } from './messages.js';
import { dailyDay, dailySeed } from '../game/dailyChallenge.js';

/**
 * Starting and leaving a Gesture Rush round, and the Daily challenge. Part of createActionHandler (split out for its
 * 200-line limit); takes the same deps.
 * @param {object} deps  card, game, race, decor, closePicker, toast; optional challengeSeed, needsPractice, today
 * @returns {Record<string, (action: any) => void>}
 */
export function gameHandlers(deps) {
  const { card, game, race, decor, closePicker, challengeSeed = () => undefined, needsPractice = () => false } = deps;
  const { toast, today = () => new Date() } = deps;
  const handlers = {
    gameStart({ seed }) {
      if (card.phase !== 'off') return; // one mode at a time
      if (race.isActive) return; // one mode at a time
      if (game.isActive && game.phase !== 'results') return; // a stray G must not restart a round
      closePicker();
      decor.reset();
      // A challenge replays its seed; none means a fresh round. A browser's first round starts with practice.
      game.start(seed ?? challengeSeed(), { practice: needsPractice() });
    },
    gameSkipPractice() {
      game.skipPractice();
    },
    gameExit() {
      game.exit();
    },
    /** Today's Daily challenge: everyone gets the same seed, so the same targets, today. */
    gameDaily() {
      const round = game.round;
      handlers.gameStart({ seed: dailySeed(dailyDay(today())) });
      if (game.round !== round) toast.show(MESSAGES.dailyStart); // it started (not blocked by another mode)
    },
  };
  return handlers;
}
