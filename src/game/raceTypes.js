/**
 * Gesture Race data shapes shared with the app's hooks. Types only; nothing runs here.
 *
 * @typedef {'off' | 'countdown' | 'playing' | 'suddenDeath' | 'results'} RacePhase  `suddenDeath`: tied at time, next point wins
 * @typedef {import('./rushTargets.js').RushTarget} RaceTarget
 * @typedef {{ scores: number[], winner: number | null }} RaceStats  `winner`: the player ahead, null on a tie
 * @typedef {{
 *   onPhase?: (phase: RacePhase) => void,
 *   onCountdown?: (n: number) => void,
 *   onTarget?: (e: { target: RaceTarget, upcoming: RaceTarget | null, limitS: number }) => void,
 *   onHit?: (e: { player: number, target: RaceTarget, points: number, streakBonus: number, streak: number,
 *     scores: number[], at?: import('../types.js').NormPoint }) => void,
 *   onWrong?: (e: { player: number, item: string, target: RaceTarget, at?: import('../types.js').NormPoint }) => void,
 *   onTimeout?: (e: { target: RaceTarget }) => void,
 *   onFinalSecond?: (second: number) => void,
 *   onDoublePoints?: () => void,
 *   onEnd?: (stats: RaceStats) => void,
 * }} RaceHooks
 */
// onTarget's `upcoming` is the previewed next target; onHit's `points` include `streakBonus` (every RACE.STREAK_AT-th
// point in a row); onFinalSecond fires as the clock shows each of the last RACE.FINAL_S seconds; onDoublePoints once
// when the double-points finale starts.
export {};
