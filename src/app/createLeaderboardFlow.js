import { isPlausibleScore } from '../game/maxScore.js';

/**
 * The Gesture Rush leaderboard at the end of a round: submits the score (hands-on rounds with a
 * believable score only), then shows the top list with the player's rank. Also lets the player
 * reroll their name, and relinks the round's challenge with it. A round that ends while an earlier one
 * is still waiting wins; the earlier shows nothing.
 *
 * @param {object} deps
 * @param {import('../net/createLeaderboard.js').Leaderboard} deps.leaderboard
 * @param {{
 *   onRerollName: (fn: () => void) => void, setName: (name: string) => void, setLink: (link: string) => void,
 *   hideLeaderboard: () => void, showLeaderboardLoading: () => void,
 *   showLeaderboardError: () => void, showLeaderboard: (view: object) => void,
 * }} deps.results  the results panel's leaderboard part (the name label changes only through setName)
 * @param {() => string} deps.getName  the player's current name
 * @param {() => string} deps.rerollName  picks and stores a new name
 * @param {() => boolean} deps.isKeyboardOnly  keyboard play, or a round a key helped, never reaches the board
 * @param {() => string | null} [deps.relink]  the last round's challenge link with the current name
 *   (createChallengeFlow.relink); null before any round
 * @returns {{ onRoundEnd: (round: { score: number, hits: number }) => Promise<void> }}
 */
export function createLeaderboardFlow(deps) {
  const { leaderboard, results, getName, rerollName, isKeyboardOnly, relink = () => null } = deps;
  let roundId = 0; // bumped per round end; an older round sees it moved and stops
  results.onRerollName(() => {
    results.setName(rerollName());
    const link = relink(); // the results' challenge link still carries the old name
    if (link) results.setLink(link);
  });

  return {
    async onRoundEnd({ score, hits }) {
      const mine = ++roundId;
      if (!leaderboard.isEnabled) {
        results.hideLeaderboard();
        return;
      }
      const name = getName();
      const isKeyboard = isKeyboardOnly();
      results.showLeaderboardLoading();
      // The server would refuse an implausible score anyway, so don't ask.
      const canSubmit = !isKeyboard && isPlausibleScore({ score, hits });
      const placed = canSubmit ? await leaderboard.submit({ name, score, hits }) : null;
      if (mine !== roundId) return;
      const top = await leaderboard.top();
      if (mine !== roundId) return;
      if (top === null) {
        results.showLeaderboardError();
        return;
      }
      results.showLeaderboard({ top, name, rank: placed?.rank ?? null, total: placed?.total ?? null, isKeyboard });
    },
  };
}
