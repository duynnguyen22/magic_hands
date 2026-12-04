import { describe, expect, it } from 'vitest';
import { HandCoach } from './HandCoach.js';

const TIMING = { NO_HAND_MS: 4000, NO_GESTURE_MS: 5000, DARK_AFTER_MS: 2000 };
const NOBODY = { hands: 0, fired: false, isDark: false };
const HAND = { hands: 1, fired: false, isDark: false };

/** Feeds `sample` at each time in `times` (ms); returns the last hint. */
function feed(coach, sample, times) {
  let hint = null;
  for (const now of times) hint = coach.update(sample, now);
  return hint;
}

describe('HandCoach', () => {
  it('says nothing at first, then asks for a hand when none shows up', () => {
    const coach = new HandCoach({ timing: TIMING });
    expect(feed(coach, NOBODY, [0, 1000, 3999])).toBeNull();
    expect(coach.update(NOBODY, 4000)).toBe('showHand');
  });

  it('asks for a held pose once a hand has been seen for a while with no gesture', () => {
    const coach = new HandCoach({ timing: TIMING });
    coach.update(NOBODY, 0);
    expect(feed(coach, HAND, [1000, 3000, 5999])).toBeNull();
    expect(coach.update(HAND, 6000)).toBe('tryGesture');
  });

  it('keeps the pose hint while the hand flickers out for a moment', () => {
    const coach = new HandCoach({ timing: TIMING });
    feed(coach, HAND, [0, 5000]);
    expect(coach.update(NOBODY, 5500)).toBe('tryGesture');
    expect(coach.update(NOBODY, 9000)).toBe('showHand'); // gone for NO_HAND_MS: ask again
  });

  it('calls the room dark only after the camera had time to adjust', () => {
    const coach = new HandCoach({ timing: TIMING });
    const dark = { ...NOBODY, isDark: true };
    expect(coach.update(dark, 0)).toBeNull();
    expect(coach.update(dark, 2000)).toBe('tooDark');
    expect(coach.update({ ...HAND, isDark: true }, 2500)).toBe('tooDark');
  });

  it('goes quiet for good once a gesture fires', () => {
    const coach = new HandCoach({ timing: TIMING });
    feed(coach, NOBODY, [0, 5000]);
    expect(coach.update({ ...HAND, fired: true }, 5100)).toBeNull();
    expect(coach.isDone).toBe(true);
    expect(coach.update({ ...NOBODY, isDark: true }, 60000)).toBeNull();
  });
});
