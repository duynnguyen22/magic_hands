/** How a challenge names a friend who left no name. */
const NAMELESS_FRIEND = 'A friend';

/** User-facing text that isn't tied to a specific item (item lines live in the catalog). */
export const MESSAGES = Object.freeze({
  welcome: 'Ho ho ho! Build the yard: ✋ for the 🎄',
  keyboardWelcome: 'Build the yard: press 1 for the 🎄',
  decorDone: 'Yard complete! 🎉',
  /** @param {string} emoji the base item still missing */
  decorNotYet: (emoji) => `Not yet, place the ${emoji} first`,
  askingCamera: '📷 Asking for your camera…',
  loadingModel: '🧝 Waking up the elves (loading hand model)…',
  /** @param {number} percent */
  loadingModelProgress: (percent) => `🧝 Waking up the elves (loading hand model)… ${percent}%`,
  coach: Object.freeze({
    showHand: "✋ Hold one hand up, palm to the camera, about an arm's length away",
    tryGesture: '✊ Now hold one pose still for a second, like a fist',
    tooDark: "💡 It's a bit dark for the camera: turn on a light or face a window",
  }),
  /** The newbie screen tour (app/tourSteps): one entry per spotlit part, camera and keyboard wording. */
  tour: Object.freeze({
    next: 'Next ➡️',
    prev: '⬅️ Back',
    done: 'Got it! 🎉',
    legend: Object.freeze({
      title: '🎅 Your magic moves',
      camera: 'Hold one of these poses still for a second and its item flies into the yard. Fill every spot to finish the scene!',
      keyboard: 'Press 1–6 to drop an item into the yard, 7 for hearts, B for a blizzard and 0 to melt it all. Fill every spot to finish the scene!',
    }),
    camera: Object.freeze({
      title: '📷 The camera sees you',
      text: 'Keep one hand in the picture, palm to the camera, about an arm\'s length away. The label underneath names the pose it reads.',
    }),
    card: Object.freeze({
      title: '🎴 Make a card',
      camera: 'Decorate a photo of yourself with your gestures, then download it as a Christmas card.',
      keyboard: 'Press C to decorate a Christmas card with the keys, then download it.',
    }),
    game: Object.freeze({
      title: '🎯 Gesture Rush',
      camera: 'A 60-second race against the clock: make the pose on the card as fast as you can. D plays today\'s Daily challenge.',
      keyboard: 'Press G for a 60-second race against the clock, or D for today\'s Daily challenge.',
    }),
    race: Object.freeze({
      title: '👥 Play together',
      camera: 'Two players, one camera: each takes a half of the picture and races for the same pose. Click ❓ (or press ?) any time to see this tour again.',
      keyboard: 'Press V for a two-player race: the right player holds Shift with a key. Press ? any time to see this tour again.',
    }),
  }),
  melt: ['Global warming! 🫠', 'Everything is melting!! 🫠', 'Spring came early… 🌷'],
  nothingToMelt: 'Nothing to melt… 🤷',
  blizzard: 'BLIZZARD! ❄️🌬️❄️',
  hearts: ['Love is in the air 💕', 'Aww, I love you too! 💖', 'Heart-warming! 🫶', 'Melting hearts, not snowmen 💗'],
  muted: '🔇 Muted',
  unmuted: '🔊 Sound on',
  cardPick: 'Pick a card style 🎴',
  cardWrong: ['Not that one! 🙈', 'No spot for that 😅', 'Try another gesture 👀'],
  cardDone: 'Card complete! 🎉',
  smile: 'Smile! 😁',
  /** The Surprise! card's snowman refuses to go before the other pieces. */
  cardLast: (emoji) => `The ${emoji} is saving itself for last… 😏`,
  hideMeOn: '🙈 Hidden',
  hideMeOff: "📷 You're back",
  noCameraCard: 'No camera, so your card uses the snowy night 🌙',
  saveFailed: "Couldn't save the card 😿 Try again?",
  makeCardButton: '🎴 Make a card',
  exitCardButton: '✖ Exit card',
  playGameButton: '🎯 Play Rush',
  exitGameButton: '✖ Exit game',
  gameGo: 'Go! 🎯',
  playRaceButton: '👥 Play together',
  exitRaceButton: '✖ Exit race',
  raceGo: 'Race! 🏁',
  racePlayers: Object.freeze(['Left', 'Right']),
  /** @param {string} name the winning player's label */
  raceWin: (name) => `${name} wins 🏆`,
  raceTie: "It's a tie 🤝",
  raceSuddenDeath: 'Tiebreaker — next point wins! ⚡',
  raceDoublePoints: 'Final 15 s — double points! ✨',
  raceSuddenDeathLabel: '⚡ Sudden death',
  raceDoubleLabel: '2× POINTS',
  /** @param {number} bonus  streak bonus points */
  raceStreakPop: (bonus) => `🔥 +${bonus} streak!`,
  nextLabel: 'Next',
  /** @param {number} multiplier  the streak multiplier just reached */
  gameTierUp: (multiplier) => `x${multiplier} combo!`,
  dailyStart: "📅 Today's daily: everyone gets the same targets",
  dailyTabAll: '🏆 All-time',
  dailyTabToday: '📅 Today',
  dailyEmpty: "Nobody has played today's daily yet — be first!",
  gameMake: 'Make a',
  /** @param {number} step  @param {number} total */
  practiceLabel: (step, total) => `Practice ${step}/${total}: make a`,
  practiceStart: 'Quick practice first 🎓',
  practiceHit: '✓',
  skipPracticeButton: 'Skip practice ⏭',
  gameBonus: 'BONUS ×3',
  gameWrong: ['Oops! Streak lost 🙈', 'Not that one! 😅', 'Wrong gesture 👀'],
  gameTimeout: ['Too slow! ⏰', 'Missed it! 💨'],
  bonusTargets: Object.freeze({ hearts: '🫶', blizzard: '👋' }),
  bonusGestures: Object.freeze({ hearts: 'Two-hand heart', blizzard: 'Wipe a palm side to side' }),
  /** @param {string | null} name  @param {number} score */
  challengeBanner: (name, score) => `🎯 ${name ?? NAMELESS_FRIEND} scored ${score} in Gesture Rush. Beat it!`,
  /** @param {string | null} name  @param {number} score */
  previewTitle: (name, score) => `${name ?? NAMELESS_FRIEND} scored ${score} in Gesture Rush. Beat it!`,
  /** Twin of the `<meta name="description">` in index.html: keep them in sync. */
  previewDescription: 'A Christmas game you play with your hands, through your webcam. Open it on a laptop or desktop.',
  /** The home page's share image (the generic `/api/og` card), for screen readers in chat apps. */
  previewImageAlt: 'Magic Hands: play Gesture Rush with your hands on a laptop',
  previewCard: Object.freeze({
    beat: 'Beat my score in Gesture Rush',
    footer: 'Magic Hands · play with your hands on a laptop',
    generic: 'Play Gesture Rush with your hands',
    friend: NAMELESS_FRIEND,
  }),
  challengeResult: Object.freeze({
    won: (name, score) => `🏆 You beat ${name ?? 'your friend'}'s ${score}!`,
    tied: (name, score) => `🤝 A tie with ${name ?? 'your friend'}: ${score} each!`,
    lost: (name, score) => `${name ?? 'Your friend'} still leads with ${score}. One more go? 💪`,
  }),
  linkCopied: '🔗 Link copied! Paste it to a friend',
  linkCopyFailed: 'Select the link and press Ctrl+C (⌘C on a Mac)',
  phoneGateGeneric: '🎄 Magic Hands needs a laptop or desktop with a webcam.',
  phoneGateEmailSubject: '🎄 Magic Hands: play this on my laptop',
  phoneGateShareTitle: 'Magic Hands 🎄',
  phoneGateShareText: '🎄 Magic Hands: open this on my laptop, it plays through the webcam',
  /* Leaderboard */
  leaderboardTitle: '🏆 Top 10',
  leaderboardLoading: 'Loading the leaderboard…',
  leaderboardError: 'Leaderboard unavailable right now',
  /** @param {number} rank  @param {number} total */
  leaderboardRank: (rank, total) => `You're #${rank} of ${total}`,
  leaderboardKeyboard: 'Play with your hands to join the board ✋',
  rerollName: '🎲',

  /* Rating */
  ratingQuestion: 'How was it?',
  ratingThanks: 'Thanks! 💚',
  /** Button aria-labels. */
  ratingLabels: Object.freeze({ good: 'Loved it', ok: 'It was OK', bad: 'Not for me' }),
});
