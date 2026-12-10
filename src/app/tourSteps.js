import { MESSAGES } from './messages.js';
/**
 * The newbie tour's steps for a mode, in order: the cheat sheet, the camera (camera play only), then the
 * mode buttons. Pure: ids are index.html's; the text comes from MESSAGES.tour.
 * @param {{ keyboardOnly: boolean }} opts
 * @returns {import('../ui/Tour.js').TourStep[]}
 */
export function tourSteps({ keyboardOnly }) {
  const t = MESSAGES.tour;
  const text = (step) => (keyboardOnly ? step.keyboard : step.camera);
  return [
    { element: '#legend', title: t.legend.title, text: text(t.legend) },
    ...(keyboardOnly ? [] : [{ element: '#cam-wrap', title: t.camera.title, text: t.camera.text }]),
    { element: '#card-btn', title: t.card.title, text: text(t.card) },
    { element: '#game-btn', title: t.game.title, text: text(t.game) },
    { element: '#race-btn', title: t.race.title, text: text(t.race) },
  ];
}
