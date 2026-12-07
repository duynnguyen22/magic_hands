/**
 * Gesture Race data shapes shared with the app's hooks. Types only; nothing runs here.
 *
 * @typedef {'off' | 'countdown' | 'playing' | 'results'} RacePhase
 * @typedef {import('./rushTargets.js').RushTarget} RaceTarget
 * @typedef {{ scores: number[], winner: number | null }} RaceStats  `winner`: the player ahead, null on a tie
 * @typedef {{
 *   onPhase?: (phase: RacePhase) => void,
 *   onCountdown?: (n: number) => void,
 *   onTarget?: (e: { target: RaceTarget, limitS: number }) => void,
 *   onHit?: (e: { player: number, target: RaceTarget, points: number, scores: number[],
 *     at?: import('../types.js').NormPoint }) => void,
 *   onWrong?: (e: { player: number, item: string, target: RaceTarget, at?: import('../types.js').NormPoint }) => void,
 *   onTimeout?: (e: { target: RaceTarget }) => void,
 *   onEnd?: (stats: RaceStats) => void,
 * }} RaceHooks
 */
export {};
