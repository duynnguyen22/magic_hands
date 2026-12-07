import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RACE } from '../config.js';
import { RaceGame } from './RaceGame.js';

const RULES = { ...RACE, ROUND_S: 2, COUNTDOWN_FROM: 1, STEP_S: 0.1, TARGET_LIMIT_S: 0.5, BONUS_CHANCE: 0 };
const AT = { x: 0.5, y: 0.5 };
const HOOK_NAMES = ['onPhase', 'onCountdown', 'onTarget', 'onHit', 'onWrong', 'onTimeout', 'onEnd'];

let hooks;

const makeGame = (rules = RULES) => new RaceGame({ hooks, rules, makeRng: () => () => 0 });
const spawnFor = (game, player) => ({ type: 'spawn', item: game.target.item, at: AT, player });
/** Starts a round and runs the countdown so the game is playing. */
function play(game) {
  game.start();
  game.update(RULES.STEP_S);
}

beforeEach(() => {
  hooks = Object.fromEntries(HOOK_NAMES.map((name) => [name, vi.fn()]));
});

describe('RaceGame', () => {
  it('counts down, then shows the first target to both players', () => {
    const g = makeGame();
    g.start();
    expect(hooks.onCountdown).toHaveBeenCalledWith(1);
    expect(hooks.onTarget).not.toHaveBeenCalled();
    g.update(RULES.STEP_S);
    expect(hooks.onTarget).toHaveBeenCalledTimes(1);
    expect(g.phase).toBe('playing');
    expect(g.target.kind).toBe('item');
  });

  it('the first correct gesture takes the point and moves the target on', () => {
    const g = makeGame();
    play(g);
    const before = g.target;
    expect(g.offerAction(spawnFor(g, 1))).toBe('hit');
    expect(g.scores).toEqual([0, 1]);
    expect(hooks.onHit).toHaveBeenCalledWith(expect.objectContaining({ player: 1, points: 1, scores: [0, 1], at: AT }));
    expect(g.target.item).not.toBe(before.item);
  });

  it("the slower player's late correct pose on the old target is ignored, and stays so while held", () => {
    const g = makeGame({ ...RULES, TARGET_LIMIT_S: 100, ROUND_S: 1000 });
    play(g);
    const old = g.target.item;
    g.offerAction(spawnFor(g, 1));
    const late = { type: 'spawn', item: old, at: AT, player: 0 };
    expect(g.offerAction(late)).toBe('ignored');
    g.update(RULES.HELD_GRACE_S * 0.8);
    expect(g.offerAction(late)).toBe('ignored'); // each repeat extends the grace
    g.update(RULES.HELD_GRACE_S * 0.8);
    expect(g.offerAction(late)).toBe('ignored');
    expect(g.scores).toEqual([0, 1]);
    expect(hooks.onWrong).not.toHaveBeenCalled();
  });

  it('a genuinely wrong pose is still wrong for the other player, and the grace expires', () => {
    const g = makeGame({ ...RULES, TARGET_LIMIT_S: 100, ROUND_S: 1000 });
    play(g);
    const old = g.target.item;
    g.offerAction(spawnFor(g, 1));
    expect(g.offerAction({ type: 'spawn', item: 'not-the-old-one', at: AT, player: 0 })).toBe('wrong');
    g.update(RULES.HELD_GRACE_S + 0.1);
    expect(g.offerAction({ type: 'spawn', item: old, at: AT, player: 0 })).toBe('wrong');
  });

  it('scores for player 0 when an action carries no player, ignores one out of range', () => {
    const g = makeGame();
    play(g);
    const { player, ...noPlayer } = spawnFor(g, 0);
    expect(g.offerAction(noPlayer)).toBe('hit');
    expect(g.scores).toEqual([1, 0]);
    expect(g.offerAction({ ...spawnFor(g, 2) })).toBe('ignored');
    expect(g.offerAction({ ...spawnFor(g, -1) })).toBe('ignored');
    expect(g.scores).toEqual([1, 0]);
  });

  it('a bonus target is worth BONUS_POINTS', () => {
    const g = makeGame({ ...RULES, BONUS_CHANCE: 1, BONUS_MIN_START_S: 0, BONUS_GAP_S: 0 });
    g.start();
    g.update(RULES.STEP_S);
    expect(g.target.isBonus).toBe(true);
    expect(g.offerAction({ type: g.target.kind, at: AT, player: 1 })).toBe('hit');
    expect(g.scores).toEqual([0, RACE.BONUS_POINTS]);
    expect(hooks.onHit).toHaveBeenCalledWith(expect.objectContaining({ points: RACE.BONUS_POINTS }));
  });

  it('ignores a missed bonus target', () => {
    const g = makeGame({ ...RULES, BONUS_CHANCE: 1, BONUS_MIN_START_S: 0, BONUS_GAP_S: 0 });
    play(g);
    expect(g.offerAction({ type: 'spawn', item: 'tree', at: AT, player: 0 })).toBe('ignored');
    expect(hooks.onWrong).not.toHaveBeenCalled();
  });

  it('a target nobody makes in time rolls over without a penalty', () => {
    const g = makeGame();
    play(g);
    const before = g.target;
    g.update(RULES.TARGET_LIMIT_S);
    expect(hooks.onTimeout).toHaveBeenCalledWith({ target: before });
    expect(g.target.item).not.toBe(before.item);
    expect(g.scores).toEqual([0, 0]);
  });

  it('ignores a held repeat of the item just hit, for the scorer and the other player alike', () => {
    const g = makeGame();
    play(g);
    const hitItem = g.target.item;
    g.offerAction(spawnFor(g, 1));
    const again = (player) => g.offerAction({ type: 'spawn', item: hitItem, at: AT, player });
    expect(again(1)).toBe('ignored');
    expect(again(0)).toBe('ignored');
  });

  it('ends after ROUND_S with both scores and the winner, null on a tie', () => {
    const tie = makeGame();
    play(tie);
    tie.offerAction(spawnFor(tie, 0));
    tie.offerAction(spawnFor(tie, 1));
    tie.update(RULES.ROUND_S);
    expect(tie.phase).toBe('results');
    expect(hooks.onEnd).toHaveBeenLastCalledWith({ scores: [1, 1], winner: null });

    const win = makeGame();
    play(win);
    win.offerAction(spawnFor(win, 0));
    win.offerAction(spawnFor(win, 1));
    win.offerAction(spawnFor(win, 1));
    win.update(RULES.ROUND_S);
    expect(hooks.onEnd).toHaveBeenLastCalledWith({ scores: [1, 2], winner: 1 });
  });

  it('ignores actions during the countdown and the results; exit turns it off', () => {
    const g = makeGame();
    const spawn = { type: 'spawn', item: 'tree', at: AT, player: 0 };
    expect(g.offerAction(spawn)).toBe('ignored');
    g.start();
    expect(g.acceptsActions).toBe(false);
    expect(g.offerAction(spawn)).toBe('ignored');
    g.update(RULES.STEP_S);
    expect(g.acceptsActions).toBe(true);
    g.update(RULES.ROUND_S);
    expect(g.offerAction(spawn)).toBe('ignored');
    g.exit();
    expect(g.phase).toBe('off');
    expect(g.isActive).toBe(false);
  });

  it('leader is the player strictly ahead', () => {
    const g = makeGame();
    play(g);
    expect(g.leader).toBe(null);
    g.offerAction(spawnFor(g, 0));
    expect(g.leader).toBe(0);
    g.offerAction(spawnFor(g, 1));
    expect(g.leader).toBe(null);
    g.offerAction(spawnFor(g, 1));
    expect(g.leader).toBe(1);
  });
});
