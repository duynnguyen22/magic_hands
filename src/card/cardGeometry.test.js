import { describe, expect, it } from 'vitest';
import { cardToScreen, fitRect, videoCropForRect } from './cardGeometry.js';

describe('cardGeometry', () => {
  it('fitRect fills the height of a wide view', () => {
    expect(fitRect(1600, 900)).toEqual({ x: 440, y: 0, w: 720, h: 900 });
  });
  it('fitRect fills the width of a tall (portrait) view', () => {
    expect(fitRect(400, 800)).toEqual({ x: 0, y: 150, w: 400, h: 500 });
  });
  it('cardToScreen maps corners and centre', () => {
    const r = { x: 440, y: 0, w: 720, h: 900 };
    expect(cardToScreen({ x: 0, y: 0 }, r)).toEqual({ x: 440, y: 0 });
    expect(cardToScreen({ x: 0.5, y: 0.5 }, r)).toEqual({ x: 800, y: 450 });
  });
  it('videoCropForRect keeps the 4:5 shape and stays inside the video', () => {
    const c = videoCropForRect({ videoW: 640, videoH: 480, viewW: 1600, viewH: 900, rect: fitRect(1600, 900) });
    expect(c.sw / c.sh).toBeCloseTo(0.8);
    expect(c.sx).toBeGreaterThanOrEqual(0);
    expect(c.sx + c.sw).toBeLessThanOrEqual(640);
  });
  it("videoCropForRect mirrors: a rect on the screen's left reads the video's right", () => {
    const left = videoCropForRect({ videoW: 640, videoH: 480, viewW: 1600, viewH: 900, rect: { x: 0, y: 0, w: 400, h: 500 } });
    expect(left.sx + left.sw).toBeCloseTo(640);
  });
  it('videoCropForRect works for a portrait view', () => {
    const c = videoCropForRect({ videoW: 640, videoH: 480, viewW: 400, viewH: 800, rect: fitRect(400, 800) });
    expect(c.sw / c.sh).toBeCloseTo(0.8);
    expect(c.sy).toBeGreaterThanOrEqual(0);
  });
});
