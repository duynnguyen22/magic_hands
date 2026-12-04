import { describe, expect, it, vi } from 'vitest';
import { createActionHandler } from './createActionHandler.js';

const AT = { x: 0.5, y: 0.5 };

/** A RushGame stand-in: `phase` decides isActive / isPlaying, offerAction answers `result`. */
function fakeGame(phase = 'off', result = 'ignored') {
  return {
    phase,
    get isActive() { return this.phase !== 'off'; },
    get isPlaying() { return this.phase === 'playing'; },
    get acceptsActions() { return this.phase === 'playing' || this.phase === 'practice'; },
    offerAction: vi.fn(() => result),
    skipPractice: vi.fn(),
    start: vi.fn(),
    exit: vi.fn(),
  };
}

/** Just enough collaborators for mode routing; anything else would throw if touched. */
function setup({ phase = 'building', isPickerOpen = false, game = fakeGame(), challengeSeed, needsPractice } = {}) {
  const card = { phase, acceptsGestures: true, exit: vi.fn() };
  let pickerOpen = isPickerOpen;
  const closePicker = vi.fn(() => {
    const wasOpen = pickerOpen;
    pickerOpen = false;
    return wasOpen;
  });
  const openPicker = vi.fn();
  const toast = { show: vi.fn() };
  const hearts = { show: vi.fn(() => ({ clone: () => ({}) })) };
  const bursts = { spawn: vi.fn() };
  const stage = { toWorld: (p) => p };
  const decor = { offerItem: vi.fn(() => 'placed'), reset: vi.fn() };
  const items = { spawn: vi.fn(), meltAll: vi.fn(() => 1) };
  const sfx = { play: vi.fn() };
  const dispatch = createActionHandler({
    card, game, decor, items, openPicker, closePicker, toast, hearts, bursts, stage, sfx, challengeSeed, needsPractice,
  });
  return { card, game, decor, items, closePicker, openPicker, toast, hearts, dispatch };
}

describe('createActionHandler: free play builds the yard', () => {
  it('offers a spawn to the yard instead of dropping it', () => {
    const { decor, items, dispatch } = setup({ phase: 'off' });
    dispatch({ type: 'spawn', item: 'tree', at: AT });
    expect(decor.offerItem).toHaveBeenCalledWith('tree', AT);
    expect(items.spawn).not.toHaveBeenCalled();
  });

  it('still fills the card while one is building', () => {
    const { card, decor, dispatch } = setup({ phase: 'building' });
    card.offerItem = vi.fn();
    dispatch({ type: 'spawn', item: 'tree', at: AT });
    expect(card.offerItem).toHaveBeenCalledWith('tree', AT);
    expect(decor.offerItem).not.toHaveBeenCalled();
  });

  it('melt empties the yard and melts the items', () => {
    const { decor, items, dispatch } = setup({ phase: 'off' });
    dispatch({ type: 'melt' });
    expect(items.meltAll).toHaveBeenCalledTimes(1);
    expect(decor.reset).toHaveBeenCalledTimes(1);
  });

  it('starting the game or a card empties the yard', () => {
    const game = setup({ phase: 'off' });
    game.dispatch({ type: 'gameStart' });
    expect(game.decor.reset).toHaveBeenCalledTimes(1);

    const card = setup({ phase: 'off' });
    card.card.acceptsGestures = true;
    card.dispatch({ type: 'cardStart' });
    expect(card.decor.reset).toHaveBeenCalledTimes(1);
    expect(card.items.meltAll).toHaveBeenCalledTimes(1); // the picker may be cancelled: the stage must match the empty yard
  });
});

describe('createActionHandler: cardExit', () => {
  it('leaves the card when no picker is open', () => {
    const { card, dispatch } = setup();
    dispatch({ type: 'cardExit' });
    expect(card.exit).toHaveBeenCalledTimes(1);
  });

  it('only closes the layout picker when it is open mid-card', () => {
    const { card, closePicker, dispatch } = setup({ isPickerOpen: true });
    dispatch({ type: 'cardExit' });
    expect(closePicker).toHaveBeenCalledTimes(1);
    expect(card.exit).not.toHaveBeenCalled();
    dispatch({ type: 'cardExit' }); // a second Esc then leaves the card
    expect(card.exit).toHaveBeenCalledTimes(1);
  });
});

describe('createActionHandler: leave (Esc)', () => {
  it('leaves the game when one is on', () => {
    const { card, game, dispatch } = setup({ phase: 'off', game: fakeGame('playing') });
    dispatch({ type: 'leave' });
    expect(game.exit).toHaveBeenCalledTimes(1);
    expect(card.exit).not.toHaveBeenCalled();
  });

  it('leaves the card otherwise', () => {
    const { card, dispatch } = setup();
    dispatch({ type: 'leave' });
    expect(card.exit).toHaveBeenCalledTimes(1);
  });
});

describe('createActionHandler: game routing', () => {
  it('sends spawns to the game while it plays, not to the scene', () => {
    const { game, dispatch } = setup({ phase: 'off', game: fakeGame('playing', 'hit') });
    dispatch({ type: 'spawn', item: 'tree', at: AT });
    expect(game.offerAction).toHaveBeenCalledWith({ type: 'spawn', item: 'tree', at: AT });
  });

  it('ignores spawns during the countdown and results', () => {
    for (const phase of ['countdown', 'results']) {
      const { game, dispatch } = setup({ phase: 'off', game: fakeGame(phase) });
      dispatch({ type: 'spawn', item: 'tree', at: AT });
      expect(game.offerAction).not.toHaveBeenCalled();
    }
  });

  it('shows hearts quietly only when they hit the target', () => {
    const miss = setup({ phase: 'off', game: fakeGame('playing', 'ignored') });
    miss.dispatch({ type: 'hearts', at: AT });
    expect(miss.hearts.show).not.toHaveBeenCalled();

    const hit = setup({ phase: 'off', game: fakeGame('playing', 'hit') });
    hit.dispatch({ type: 'hearts', at: AT });
    expect(hit.hearts.show).toHaveBeenCalledTimes(1);
    expect(hit.toast.show).not.toHaveBeenCalled(); // the game's hooks give the feedback
  });

  it('ignores melt while a game is on', () => {
    const { game, dispatch } = setup({ phase: 'off', game: fakeGame('playing') });
    dispatch({ type: 'melt' }); // would throw on the missing items fake if it melted
    expect(game.offerAction).not.toHaveBeenCalled();
  });
});

describe('createActionHandler: modes never overlap', () => {
  it('gameStart starts a round from free play', () => {
    const { game, dispatch } = setup({ phase: 'off' });
    dispatch({ type: 'gameStart' });
    expect(game.start).toHaveBeenCalledTimes(1);
  });

  it('gameStart passes a challenge seed on to the round', () => {
    const { game, dispatch } = setup({ phase: 'off' });
    dispatch({ type: 'gameStart', seed: 77 });
    expect(game.start).toHaveBeenCalledWith(77, { practice: false });
  });

  it('gameStart replays the open challenge when the action carries no seed (G key, Play again)', () => {
    const { game, dispatch } = setup({ phase: 'off', challengeSeed: () => 55 });
    dispatch({ type: 'gameStart' });
    expect(game.start).toHaveBeenCalledWith(55, { practice: false });
  });

  it('gameStart uses a fresh seed when nobody challenged', () => {
    const { game, dispatch } = setup({ phase: 'off' });
    dispatch({ type: 'gameStart' });
    expect(game.start).toHaveBeenCalledWith(undefined, { practice: false });
  });

  it('gameStart closes an open layout picker first', () => {
    const { game, closePicker, dispatch } = setup({ phase: 'off', isPickerOpen: true });
    dispatch({ type: 'gameStart' });
    expect(closePicker).toHaveBeenCalled();
    expect(game.start).toHaveBeenCalledTimes(1);
  });

  it('gameStart does nothing while a card is on', () => {
    const { game, dispatch } = setup({ phase: 'building' });
    dispatch({ type: 'gameStart' });
    expect(game.start).not.toHaveBeenCalled();
  });

  it('gameStart does not restart a round in progress, but replays from the results', () => {
    const playing = setup({ phase: 'off', game: fakeGame('playing') });
    playing.dispatch({ type: 'gameStart' });
    expect(playing.game.start).not.toHaveBeenCalled();

    const results = setup({ phase: 'off', game: fakeGame('results') });
    results.dispatch({ type: 'gameStart' });
    expect(results.game.start).toHaveBeenCalledTimes(1);
  });

  it('cardStart does nothing while a game is on', () => {
    const { openPicker, dispatch } = setup({ phase: 'off', game: fakeGame('results') });
    dispatch({ type: 'cardStart' });
    expect(openPicker).not.toHaveBeenCalled();
  });

  it('gameExit leaves the game', () => {
    const { game, dispatch } = setup({ phase: 'off', game: fakeGame('countdown') });
    dispatch({ type: 'gameExit' });
    expect(game.exit).toHaveBeenCalledTimes(1);
  });
});

describe('createActionHandler: practice before the first round', () => {
  it('gameStart asks for practice on a browser that has not practised yet', () => {
    const { game, dispatch } = setup({ phase: 'off', needsPractice: () => true });
    dispatch({ type: 'gameStart', seed: 9 });
    expect(game.start).toHaveBeenCalledWith(9, { practice: true });
  });

  it('a spawn during practice goes to the game', () => {
    const { game, decor, dispatch } = setup({ phase: 'off', game: fakeGame('practice') });
    dispatch({ type: 'spawn', item: 'tree', at: AT });
    expect(game.offerAction).toHaveBeenCalledWith({ type: 'spawn', item: 'tree', at: AT });
    expect(decor.offerItem).not.toHaveBeenCalled();
  });

  it('gameSkipPractice skips to the countdown', () => {
    const { game, dispatch } = setup({ phase: 'off', game: fakeGame('practice') });
    dispatch({ type: 'gameSkipPractice' });
    expect(game.skipPractice).toHaveBeenCalledTimes(1);
  });
});
