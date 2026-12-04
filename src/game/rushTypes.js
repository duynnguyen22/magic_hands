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
 *   onTarget?: (e: { target: RushTarget, limitS: number }) => void,
 *   onHit?: (e: { target: RushTarget, points: number, score: number, streak: number,
 *     multiplier: number, at?: import('../types.js').NormPoint }) => void,
 *   onWrong?: (e: { item: string, target: RushTarget, at?: import('../types.js').NormPoint }) => void,
 *   onTimeout?: (e: { target: RushTarget }) => void,
 *   onEnd?: (stats: RushStats) => void,
 * }} RushHooks
 */
export {};
