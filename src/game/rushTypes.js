/**
 * Gesture Rush data shapes shared with the app's hooks. Types only; nothing runs here.
 *
 * @typedef {'off' | 'practice' | 'countdown' | 'playing' | 'results'} RushPhase
 * @typedef {import('./rushTargets.js').RushTarget} RushTarget
 * @typedef {{ score: number, hits: number, bestStreak: number, seed: number }} RushStats  `seed` replays the round
 * @typedef {{
 *   onPhase?: (phase: RushPhase) => void,
 *   onPractice?: (e: { target: RushTarget, step: number, total: number }) => void,
 *   onPracticeHit?: (e: { target: RushTarget, at?: import('../types.js').NormPoint }) => void,
 *   onPracticeEnd?: (e: { skipped: boolean }) => void,
 *   onCountdown?: (n: number) => void,
 *   onTarget?: (e: { target: RushTarget, upcoming: RushTarget | null, limitS: number }) => void,
 *   onHit?: (e: { target: RushTarget, points: number, score: number, streak: number,
 *     multiplier: number, isTierUp: boolean, at?: import('../types.js').NormPoint }) => void,
 *   onWrong?: (e: { item: string, target: RushTarget, lostStreak: number, at?: import('../types.js').NormPoint }) => void,
 *   onTimeout?: (e: { target: RushTarget, lostStreak: number }) => void,
 *   onFinalSecond?: (second: number) => void,
 *   onEnd?: (stats: RushStats) => void,
 * }} RushHooks
 */
// onTarget's `upcoming` is the previewed next target; onHit's `isTierUp`: this hit raised the multiplier;
// `lostStreak`: the streak a miss just broke (0 if none); onFinalSecond fires as the clock shows each of the last
// GAME.FINAL_S seconds.
export {};
