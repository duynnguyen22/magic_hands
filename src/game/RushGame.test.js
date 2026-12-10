import { beforeEach, describe, expect, it } from 'vitest';
import { GAME } from '../config.js';
import { RushGame } from './RushGame.js';

const RULES = { ...GAME, ROUND_S: 10, COUNTDOWN_FROM: 3, STEP_S: 1, BONUS_CHANCE: 0, HELD_GRACE_S: 1.5 };
const AT = { x: 0.5, y: 0.5 };

let calls;
let g;

function recordingHooks() {
  calls = { onPhase: [], onCountdown: [], onTarget: [], onHit: [], onWrong: [], onTimeout: [], onEnd: [], onFinalSecond: [] };
  return Object.fromEntries(Object.keys(calls).map((k) => [k, (arg) => calls[k].push(arg)]));
}

/** Starts a round and runs the 3-2-1 so the game is playing. */
function play(game) {
  game.start();
  game.update(1); game.update(1); game.update(1);
}

const spawn = (item) => ({ type: 'spawn', item, at: AT });
const hitCurrent = (game) => game.offerAction(spawn(game.target.item));
const otherItem = (game) => RULES.ITEMS.find((i) => i !== game.target.item);

beforeEach(() => {
  g = new RushGame({ hooks: recordingHooks(), rules: RULES, makeRng: () => () => 0.5 });
});

describe('RushGame', () => {
  it('counts the rounds it starts, even replays of the same seed', () => {
    expect(g.round).toBe(0);
    g.start(7);
    g.start(7, { practice: true });
    expect(g.round).toBe(2);
  });

  it('starts off and ignores actions', () => {
    expect(g.phase).toBe('off');
    expect(g.isActive).toBe(false);
    expect(g.offerAction(spawn('tree'))).toBe('ignored');
  });

  it('counts 3, 2, 1 then plays with a first target', () => {
    g.start();
    expect(calls.onPhase).toEqual(['countdown']);
    expect(g.offerAction(spawn('tree'))).toBe('ignored');
    g.update(1); g.update(1);
    expect(calls.onCountdown).toEqual([3, 2, 1]);
    g.update(1);
    expect(g.phase).toBe('playing');
    expect(calls.onTarget).toHaveLength(1);
    expect(calls.onTarget[0].limitS).toBeCloseTo(3);
  });

  it('scores a hit, grows the streak and moves to a new target', () => {
    play(g);
    const first = g.target.item;
    expect(hitCurrent(g)).toBe('hit');
    expect(calls.onHit[0]).toMatchObject({ points: 200, score: 200, streak: 1, multiplier: 1, at: AT });
    expect(g.target.item).not.toBe(first);
    expect(calls.onTarget[1].limitS).toBeCloseTo(2.85);
  });

  it('a wrong item resets the streak but keeps the target', () => {
    play(g);
    hitCurrent(g);
    const target = g.target.item;
    expect(g.offerAction(spawn(otherItem(g)))).toBe('wrong');
    expect(g.streak).toBe(0);
    expect(g.target.item).toBe(target);
    expect(calls.onWrong).toHaveLength(1);
  });

  it('ignores a held pose repeating the item just hit', () => {
    play(g);
    const hitItem = g.target.item;
    hitCurrent(g);
    g.update(1.4);
    expect(g.offerAction(spawn(hitItem))).toBe('ignored');
    g.update(1.4); // each repeat extends the grace
    expect(g.offerAction(spawn(hitItem))).toBe('ignored');
    expect(g.streak).toBe(1);
  });

  it('scolds the item just hit once the grace has passed', () => {
    play(g);
    const hitItem = g.target.item;
    hitCurrent(g); // the next target is a different item
    g.update(1.6);
    expect(g.offerAction(spawn(hitItem))).toBe('wrong');
  });

  it('ignores two-hand moves and melt when they are not the target', () => {
    play(g);
    expect(g.offerAction({ type: 'hearts', at: AT })).toBe('ignored');
    expect(g.offerAction({ type: 'blizzard' })).toBe('ignored');
    expect(g.offerAction({ type: 'melt' })).toBe('ignored');
  });

  it('a timeout resets the streak and brings a new target', () => {
    play(g);
    hitCurrent(g);
    const target = g.target.item;
    g.update(2.9);
    expect(calls.onTimeout).toHaveLength(1);
    expect(g.streak).toBe(0);
    expect(g.target.item).not.toBe(target);
  });

  it('ends after ROUND_S with the stats', () => {
    play(g);
    hitCurrent(g); hitCurrent(g);
    g.offerAction(spawn(otherItem(g)));
    for (let i = 0; i < 10; i++) g.update(1);
    expect(g.phase).toBe('results');
    expect(calls.onEnd[0]).toMatchObject({ hits: 2, bestStreak: 2 });
    expect(calls.onEnd[0].score).toBe(g.score);
    expect(g.offerAction(spawn('tree'))).toBe('ignored');
  });

  it('start() again resets the score', () => {
    play(g);
    hitCurrent(g);
    play(g);
    expect(g.score).toBe(0);
    expect(g.streak).toBe(0);
  });

  it('exit() goes off from any phase', () => {
    g.start();
    g.exit();
    expect(g.phase).toBe('off');
    expect(calls.onPhase.at(-1)).toBe('off');
    g.update(5);
    expect(calls.onTarget).toHaveLength(0);
  });

  it('reports the round clock and the target timer', () => {
    play(g);
    expect(g.timeLeftS).toBe(10);
    g.update(1.5);
    expect(g.timeLeftS).toBeCloseTo(8.5);
    expect(g.targetLeftRatio).toBeCloseTo(0.5);
  });
});

describe('RushGame bonus targets', () => {
  const BONUS_RULES = { ...RULES, ROUND_S: 60, BONUS_CHANCE: 1, BONUS_MIN_START_S: 0, BONUS_GAP_S: 0 };

  beforeEach(() => {
    g = new RushGame({ hooks: recordingHooks(), rules: BONUS_RULES, makeRng: () => () => 0 });
    play(g);
  });

  it('hits a hearts bonus for 3x points', () => {
    expect(g.target).toMatchObject({ kind: 'hearts', isBonus: true });
    expect(g.offerAction({ type: 'hearts', at: AT })).toBe('hit');
    expect(calls.onHit[0].points).toBe(600);
  });

  it('ignores item spawns during a bonus', () => {
    expect(g.offerAction(spawn('tree'))).toBe('ignored');
  });

  it('a missed bonus keeps the streak', () => {
    g.offerAction({ type: 'hearts', at: AT }); // streak 1; with no gap the next target is a bonus too
    g.update(BONUS_RULES.BONUS_LIMIT_S);
    expect(calls.onTimeout).toHaveLength(1);
    expect(g.streak).toBe(1);
  });
});

describe('RushGame blizzard bonus after a stray blizzard', () => {
  // Bonus from 2 s in; rng 0.99 always picks the blizzard when a bonus is due.
  const STRAY_RULES = { ...RULES, ROUND_S: 60, BONUS_CHANCE: 1, BONUS_MIN_START_S: 2, BONUS_GAP_S: 0 };

  it('does not ask for a blizzard the gesture cooldown would block', () => {
    g = new RushGame({ hooks: recordingHooks(), rules: STRAY_RULES, makeRng: () => () => 0.99 });
    play(g);
    expect(g.offerAction({ type: 'blizzard', at: AT })).toBe('ignored'); // stray wipe, cooldown starts
    g.update(2.5);
    hitCurrent(g); // the target previewed at 0 s (before any bonus was due) comes up
    hitCurrent(g); // the one drawn at 2.5 s: a bonus, and not the blizzard the cooldown blocks
    expect(g.target).toMatchObject({ kind: 'hearts', isBonus: true });
  });
});

describe('RushGame seeds: a challenge replays the same targets', () => {
  const SEEDED_RULES = { ...RULES, ROUND_S: 60 };

  /** Plays a seeded round with the real rng, hitting 8 targets in a row; returns what was asked. */
  function targetsFor(seed) {
    const game = new RushGame({ rules: SEEDED_RULES });
    game.start(seed);
    game.update(1); game.update(1); game.update(1);
    const asked = [];
    for (let i = 0; i < 8; i++) {
      asked.push(game.target.item);
      hitCurrent(game);
    }
    return asked;
  }

  it('the same seed asks for the same targets', () => {
    expect(targetsFor(1234)).toEqual(targetsFor(1234));
  });

  it('different seeds ask for different targets', () => {
    expect(targetsFor(1234)).not.toEqual(targetsFor(98765));
  });

  it('a round without a seed gets a fresh one and reports it at the end', () => {
    g = new RushGame({ hooks: recordingHooks(), rules: RULES, newSeed: () => 42 });
    play(g);
    g.update(RULES.ROUND_S);
    expect(g.seed).toBe(42);
    expect(calls.onEnd[0].seed).toBe(42);
  });

  it('a challenge round keeps the seed it was given', () => {
    g = new RushGame({ hooks: recordingHooks(), rules: RULES, newSeed: () => 42 });
    g.start(7);
    expect(g.seed).toBe(7);
  });
});

describe('RushGame: practice before the first round', () => {
  const PRACTICE_RULES = { ...RULES, PRACTICE_ITEMS: ['tree', 'snowman'] };
  let p;
  let practice;

  beforeEach(() => {
    practice = { onPractice: [], onPracticeHit: [], onPracticeEnd: [] };
    const hooks = { ...recordingHooks(), ...Object.fromEntries(Object.keys(practice).map((k) => [k, (a) => practice[k].push(a)])) };
    p = new RushGame({ hooks, rules: PRACTICE_RULES, makeRng: () => () => 0.5 });
  });

  it('asks for each practice item in turn, untimed, before the countdown', () => {
    p.start(7, { practice: true });
    expect(p.phase).toBe('practice');
    expect(p.isActive).toBe(true);
    expect(p.acceptsActions).toBe(true);
    expect(practice.onPractice).toEqual([{ target: { kind: 'item', item: 'tree', isBonus: false }, step: 1, total: 2 }]);
    p.update(30);
    expect(p.phase).toBe('practice'); // no clock: take your time
  });

  it('moves on when the gesture matches and shrugs off the wrong one', () => {
    p.start(7, { practice: true });
    expect(p.offerAction(spawn('candy'))).toBe('ignored');
    expect(calls.onWrong).toEqual([]);
    expect(p.offerAction(spawn('tree'))).toBe('hit');
    expect(practice.onPracticeHit).toEqual([{ target: { kind: 'item', item: 'tree', isBonus: false }, at: AT }]);
    expect(practice.onPractice.at(-1)).toMatchObject({ target: { item: 'snowman' }, step: 2, total: 2 });
    expect(p.score).toBe(0);
  });

  it('starts the countdown after the last practice item', () => {
    p.start(7, { practice: true });
    p.offerAction(spawn('tree'));
    p.offerAction(spawn('snowman'));
    expect(practice.onPracticeEnd).toEqual([{ skipped: false }]);
    expect(p.phase).toBe('countdown');
    expect(calls.onCountdown).toEqual([3]);
  });

  it('can be skipped straight to the countdown', () => {
    p.start(7, { practice: true });
    p.skipPractice();
    expect(practice.onPracticeEnd).toEqual([{ skipped: true }]);
    expect(p.phase).toBe('countdown');
    p.skipPractice(); // nothing to skip any more
    expect(practice.onPracticeEnd).toHaveLength(1);
  });

  it('asks for the same round targets as without practice, so challenges stay fair', () => {
    const targets = (withPractice) => {
      const seen = [];
      const game = new RushGame({ hooks: { onTarget: ({ target }) => seen.push(target.item) }, rules: PRACTICE_RULES });
      game.start(1234, { practice: withPractice });
      if (withPractice) game.skipPractice();
      game.update(1); game.update(1); game.update(1);
      for (let i = 0; i < 5; i++) game.offerAction(spawn(game.target.item));
      return seen;
    };
    expect(targets(true)).toEqual(targets(false));
  });

  it('plays as before when no practice is asked for', () => {
    p.start(7);
    expect(p.phase).toBe('countdown');
    expect(practice.onPractice).toEqual([]);
  });
});

describe('RushGame feel: preview, tiers, lost streaks, final seconds', () => {
  const LONG_RULES = { ...RULES, ROUND_S: 60, LIMIT_START_S: 20, LIMIT_MIN_S: 20 };

  beforeEach(() => {
    g = new RushGame({ hooks: recordingHooks(), rules: LONG_RULES, makeRng: () => () => 0.5 });
    play(g);
  });

  it('previews the next target, which then comes up', () => {
    const next = g.upcoming;
    expect(next).not.toBe(null);
    expect(calls.onTarget.at(-1).upcoming).toBe(next);
    hitCurrent(g);
    expect(g.target).toBe(next);
  });

  it('flags the hit that reaches a new multiplier', () => {
    for (let i = 0; i < 6; i++) hitCurrent(g);
    expect(calls.onHit.map((e) => e.isTierUp)).toEqual([false, false, true, false, false, true]);
  });

  it('reports the streak a wrong gesture breaks', () => {
    hitCurrent(g); hitCurrent(g);
    g.offerAction(spawn(otherItem(g)));
    expect(calls.onWrong[0].lostStreak).toBe(2);
  });

  it('reports the streak a timeout breaks', () => {
    hitCurrent(g);
    g.update(20);
    expect(calls.onTimeout[0].lostStreak).toBe(1);
  });

  it('ticks the last seconds of the round', () => {
    for (let i = 0; i < 60 * 4; i++) g.update(0.25);
    expect(calls.onFinalSecond).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });
});
