/**
 * The round clock's final-seconds tick: the whole second the clock just turned to, once it is within
 * the last `finalS` seconds, else null. The clock shows whole seconds rounded up (0:10 … 0:01), so a tick
 * lands exactly when the shown number changes; 0:00 is the round's end, not a tick. Pure.
 * @param {number} leftBeforeS  seconds left before this step
 * @param {number} leftAfterS   seconds left after it
 * @param {number} finalS       how many final seconds tick
 * @returns {number | null}  the shown second (finalS … 1)
 */
export function finalSecondCrossed(leftBeforeS, leftAfterS, finalS) {
  const shown = Math.ceil(leftAfterS);
  if (shown >= Math.ceil(leftBeforeS) || shown < 1 || shown > finalS) return null;
  return shown;
}
