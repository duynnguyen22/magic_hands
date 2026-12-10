/**
 * Shared data shapes passed between layers. Types only; nothing runs here.
 *
 * Normalized camera-image coordinates: 0..1, origin top-left, NOT mirrored.
 * Stage.toWorld() turns them into mirrored world positions.
 * @typedef {{ x: number, y: number }} NormPoint
 *
 * @typedef {{ x: number, y: number, z: number }} Landmark
 *
 * One tracked hand in one video frame.
 * @typedef {object} Hand
 * @property {string} key          Stable id across frames (handedness label).
 * @property {string} gesture      MediaPipe category, e.g. 'Open_Palm', or 'None'.
 * @property {number} score        Confidence 0..1.
 * @property {Landmark[]} landmarks The 21 MediaPipe hand landmarks.
 *
 * Everything the gesture layer needs from one video frame.
 * @typedef {{ hands: Hand[], aspect: number }} HandFrame
 *
 * Something the app should do. Produced by input (gestures, keyboard) and
 * carried out by the action handler. Inputs never touch the scene directly.
 * @typedef {{ type: 'spawn', item: string, at: NormPoint, player?: number }
 *   | { type: 'hearts', at: NormPoint, player?: number }
 *   | { type: 'melt' }
 *   | { type: 'blizzard', player?: number }
 *   | { type: 'toggleMute' }
 *   | { type: 'cardStart' }
 *   | { type: 'cardExit' }
 *   | { type: 'toggleHideMe' }
 *   | { type: 'gameStart', seed?: number }
 *   | { type: 'gameDaily' }
 *   | { type: 'gameExit' }
 *   | { type: 'gameSkipPractice' }
 *   | { type: 'raceStart' }
 *   | { type: 'raceExit' }
 *   | { type: 'tourStart' }
 *   | { type: 'leave' }} Action
 *
 * `player` (spawn, hearts, blizzard) says who made it: 0 left, 1 right. Absent means player 0.
 * The race's hand input sets it, and Shift on the keyboard sets it to 1.
 * `raceStart` (V) starts a two-player race; `raceExit` leaves it.
 * `leave` (Esc) backs out of whatever mode is on: the race, else the game, else the card.
 * `tourStart` (?, the ❓ button) replays the newbie screen tour in free play; every Action is dropped while it is open.
 * `gameStart.seed` replays a challenge's targets; without it the round gets a fresh seed. `gameDaily` starts a round on
 * today's Daily challenge seed (game/dailyChallenge).
 * `gameSkipPractice` (the Skip button) jumps from the first round's practice to the countdown.
 */
export {};
