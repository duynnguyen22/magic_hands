import { GestureInterpreter } from '../gestures/GestureInterpreter.js';
import { RaceGame } from '../game/RaceGame.js';
import { RaceHud, RaceResults } from '../ui/index.js';
import { createRaceHooks } from './createRaceHooks.js';
import { MESSAGES } from './messages.js';

/**
 * Builds Gesture Race: one gesture interpreter per player, the split board, the results, the game
 * with its hooks, and the button wiring. Lives apart from main.js to keep the composition root short;
 * main.js still owns the DOM ids and passes the elements in.
 *
 * @param {object} deps
 * @param {{ body: HTMLElement, button: HTMLButtonElement, board: HTMLElement, results: HTMLElement }} deps.els
 * @param {(action: import('../types.js').Action) => void} deps.dispatch  called by the buttons, after main.js has built it
 * @param {object} deps.hooks  everything createRaceHooks needs except `hud` and `results` (made here)
 * @returns {{ race: RaceGame, raceHud: RaceHud, raceResults: RaceResults, interpreters: GestureInterpreter[] }}
 */
export function createRaceSetup({ els, dispatch, hooks }) {
  const interpreters = [new GestureInterpreter(), new GestureInterpreter()];
  const raceHud = new RaceHud({
    body: els.body, button: els.button, board: els.board,
    labels: {
      play: MESSAGES.playRaceButton, exit: MESSAGES.exitRaceButton, players: MESSAGES.racePlayers, next: MESSAGES.nextLabel,
      double: MESSAGES.raceDoubleLabel, suddenDeath: MESSAGES.raceSuddenDeathLabel,
    },
  });
  const raceResults = new RaceResults(els.results);
  const race = new RaceGame({ hooks: createRaceHooks({ ...hooks, hud: raceHud, results: raceResults }) });
  raceHud.onButton(() => dispatch({ type: race.isActive ? 'raceExit' : 'raceStart' }));
  raceResults.onPlayAgain(() => dispatch({ type: 'raceStart' }));
  raceResults.onBack(() => dispatch({ type: 'raceExit' }));
  return { race, raceHud, raceResults, interpreters };
}
