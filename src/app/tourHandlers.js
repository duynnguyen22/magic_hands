/**
 * The newbie tour's Action for createActionHandler (kept apart for its 200-line limit).
 * @param {{ tour: { start(): void }, card: { phase: string }, game: { isActive: boolean }, race: { isActive: boolean } }} deps
 */
export function tourHandlers({ tour, card, game, race }) {
  return {
    /** ? or the ❓ button: replays the tour, in free play only (a mode's screen is not what it shows). */
    tourStart() {
      if (card.phase !== 'off' || game.isActive || race.isActive) return;
      tour.start();
    },
  };
}
