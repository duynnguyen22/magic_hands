import { describe, expect, it } from 'vitest';
import { cardToScreen, clampSourceRect, coverToView, fitRect, videoCropForRect } from './cardGeometry.js';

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
  it('videoCropForRect: exact crop for a landscape view and a 640×480 video', () => {
    const c = videoCropForRect({ videoW: 640, videoH: 480, viewW: 1600, viewH: 900, rect: fitRect(1600, 900) });
    expect(c).toEqual({ sx: 176, sy: 60, sw: 288, sh: 360 });
  });
  it('videoCropForRect: exact crop for a landscape view and a 1280×720 video', () => {
    const c = videoCropForRect({ videoW: 1280, videoH: 720, viewW: 1600, viewH: 900, rect: fitRect(1600, 900) });
    expect(c).toEqual({ sx: 352, sy: 0, sw: 576, sh: 720 });
  });
});

describe('clampSourceRect', () => {
  it('leaves a rect that is already inside alone', () => {
    expect(clampSourceRect({ sx: 10, sy: 20, sw: 100, sh: 50 }, 640, 480)).toEqual({ sx: 10, sy: 20, sw: 100, sh: 50 });
  });
  it('trims a sub-pixel overshoot past the right / bottom edge', () => {
    expect(clampSourceRect({ sx: 880.5, sy: 0, sw: 1440.25, sh: 1800.4 }, 2320, 1800))
      .toEqual({ sx: 880.5, sy: 0, sw: 1439.5, sh: 1800 });
  });
  it('trims a negative origin and shrinks the size to match', () => {
    expect(clampSourceRect({ sx: -0.5, sy: -2, sw: 100, sh: 50 }, 640, 480)).toEqual({ sx: 0, sy: 0, sw: 99.5, sh: 48 });
  });
});

describe('coverToView', () => {
  const landscape = { videoW: 640, videoH: 480, viewW: 1600, viewH: 900 };
  it('accounts for the rows cropped off a wide view (and mirrors x)', () => {
    const v = coverToView({ x: 0.25, y: 0.25 }, landscape);
    expect(v.x).toBeCloseTo(0.75);
    expect(v.y).toBeCloseTo(150 / 900); // shown at 150 px, not 225 px
  });
  it('keeps the image centre at the view centre', () => {
    expect(coverToView({ x: 0.5, y: 0.5 }, landscape)).toEqual({ x: 0.5, y: 0.5 });
  });
  it('accounts for the columns cropped off a portrait view', () => {
    const v = coverToView({ x: 0.4, y: 0.25 }, { videoW: 640, videoH: 480, viewW: 400, viewH: 800 });
    // scale 800/480: the 1066.7 px wide image is centred (offset -333.3), x 0.4 → 93.3 px, mirrored → 306.7 px
    expect(v.x).toBeCloseTo(306.6667 / 400);
    expect(v.y).toBeCloseTo(0.25);
  });
  it('is the plain mirrored mapping when the shapes match', () => {
    const v = coverToView({ x: 0.2, y: 0.7 }, { videoW: 1280, videoH: 720, viewW: 1600, viewH: 900 });
    expect(v.x).toBeCloseTo(0.8);
    expect(v.y).toBeCloseTo(0.7);
  });
});
