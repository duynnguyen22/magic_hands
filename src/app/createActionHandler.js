import { MESSAGES } from './messages.js';
import { pick } from '../utils/math.js';

const HEART_SPARKLE = 0xff5c9a;

/**
 * Builds the one function that carries out Actions. Inputs (gestures,
 * keyboard) only describe WHAT should happen; this decides HOW: which module
 * does the work, plus the sound, toast and sparkles that go with it.
 *
 * To add an action type: add a handler here and the type to types.js.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../effects/HeartShower.js').HeartShower} deps.hearts
 * @param {import('../effects/Snowfall.js').Snowfall} deps.snow
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {import('../decor/DecorScene.js').DecorScene} deps.decor  free play: items go to the yard's spots
 * @param {import('../card/CardMode.js').CardMode} deps.card  while on, items go to the card instead
 * @param {import('../game/RushGame.js').RushGame} deps.game  while on, input goes to the game instead
 * @param {import('../game/RaceGame.js').RaceGame} deps.race  while on, input goes to the two-player race instead
 * @param {() => void} deps.openPicker  shows the card layout picker
 * @param {() => boolean} deps.closePicker  hides it without picking; true if it was open
 * @param {() => number | undefined} [deps.challengeSeed]  the friend's seed while the page came from a challenge
 * @param {() => number} [deps.now]
 * @returns {(action: import('../types.js').Action) => void}
 */
export function createActionHandler(deps) {
  const handlers = { ...itemHandlers(deps), ...effectHandlers(deps), ...cardHandlers(deps), ...gameHandlers(deps), ...raceHandlers(deps) };

  return (action) => {
    const handle = handlers[action.type];
    if (!handle) {
      console.warn('Unknown action', action);
      return;
    }
    handle(action);
  };
}

/**
 * The solo game or the race, whichever is on, else null. They never overlap (every start
 * refuses while another mode is on), so the order only matters for reading.
 */
function activeGame({ game, race }) {
  if (game.isActive) return game;
  return race.isActive ? race : null;
}

/**
 * spawn / melt: free play fills the yard scene (DecorScene's hooks do the placing and the
 * feedback) and melts it; on a card they fill it or start it over; in a game a spawn is a
 * guess at the target (RushGame's hooks give the feedback).
 */
function itemHandlers({ stage, items, toast, sfx, decor, card, game, race }) {
  const isCardOn = () => card.phase !== 'off';
  return {
    spawn(action) {
      const { item, at } = action;
      const active = activeGame({ game, race });
      if (active) {
        if (active.acceptsActions) active.offerAction(action);
        return;
      }
      if (isCardOn()) {
        card.offerItem(item, stage.toWorld(at)); // CardMode's hooks do the placing and the feedback
        return;
      }
      decor.offerItem(item, stage.toWorld(at));
    },
    melt() {
      if (activeGame({ game, race })) return; // the board clears itself; melting mid-round would only confuse
      if (isCardOn()) {
        card.newCard();
        return;
      }
      const melted = items.meltAll();
      decor.reset();
      if (melted === 0) {
        toast.show(MESSAGES.nothingToMelt);
        return;
      }
      toast.show(pick(MESSAGES.melt));
      sfx.play('melt');
    },
  };
}

/**
 * Effects that work the same in free play and on a card. In a game the two-hand moves
 * only play when they hit a bonus target, and quietly: the game's hooks give the feedback.
 */
function effectHandlers({ stage, bursts, hearts, snow, toast, sfx, game, race, now = () => performance.now() }) {
  /** True when a game is on and this action should not play (not a hit, or not playing). */
  const isBlockedByGame = (action) => {
    const active = activeGame({ game, race });
    return active !== null && !(active.isPlaying && active.offerAction(action) === 'hit');
  };
  return {
    blizzard(action) {
      if (isBlockedByGame(action)) return;
      snow.startBlizzard(now());
      if (activeGame({ game, race })) return;
      toast.show(MESSAGES.blizzard);
      sfx.play('wind');
    },
    hearts(action) {
      if (isBlockedByGame(action)) return;
      const center = hearts.show(stage.toWorld(action.at));
      bursts.spawn(center, HEART_SPARKLE);
      if (activeGame({ game, race })) return;
      toast.show(pick(MESSAGES.hearts));
      sfx.play('love');
    },
    toggleMute() {
      toast.show(sfx.toggleMute() ? MESSAGES.muted : MESSAGES.unmuted);
    },
  };
}

/** Entering, leaving and hiding yourself in Card Mode. */
function cardHandlers({ card, game, race, decor, items, toast, openPicker, closePicker }) {
  const exitCard = () => {
    // Esc with the picker open (e.g. C pressed mid-card) only backs out of the picker.
    if (closePicker()) return;
    card.exit();
  };
  return {
    cardStart() {
      if (activeGame({ game, race })) return; // one mode at a time
      // Mid-photo (celebrating → preview) the card is finished; the preview has its own New card.
      if (!card.acceptsGestures) return;
      // The yard is free play's: clear it now, not when a layout is picked, so a cancelled
      // picker leaves the stage matching the (empty) yard the hint shows.
      if (card.phase === 'off') {
        decor.reset();
        items.meltAll();
      }
      openPicker();
    },
    cardExit: exitCard,
    leave() {
      if (race.isActive) race.exit();
      else if (game.isActive) game.exit();
      else exitCard();
    },
    toggleHideMe() {
      if (card.phase === 'off') return; // only means something on a card; free play stays as it was
      // CardMode re-announces the phase, so the hooks swap camera/backdrop.
      toast.show(card.toggleHideMe() ? MESSAGES.hideMeOn : MESSAGES.hideMeOff);
    },
  };
}

/** Starting and leaving a Gesture Rush round. */
function gameHandlers({ card, game, race, decor, closePicker, challengeSeed = () => undefined, needsPractice = () => false }) {
  return {
    gameStart({ seed }) {
      if (card.phase !== 'off') return; // one mode at a time
      if (race.isActive) return; // one mode at a time
      if (game.isActive && game.phase !== 'results') return; // a stray G must not restart a round
      closePicker();
      decor.reset();
      // A challenge replays its seed; none means a fresh round. A browser's first round starts with practice.
      game.start(seed ?? challengeSeed(), { practice: needsPractice() });
    },
    gameSkipPractice() {
      game.skipPractice();
    },
    gameExit() {
      game.exit();
    },
  };
}

/** Starting and leaving a two-player Gesture Race. */
function raceHandlers({ card, game, race, decor, closePicker }) {
  return {
    raceStart() {
      if (card.phase !== 'off' || game.isActive) return; // one mode at a time
      if (race.isActive && race.phase !== 'results') return; // a stray V must not restart a race
      closePicker();
      decor.reset();
      race.start();
    },
    raceExit() {
      race.exit();
    },
  };
}
