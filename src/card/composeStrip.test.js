import { describe, expect, it } from 'vitest';
import { stripLayout } from './composeStrip.js';

const PHOTO = { WIDTH: 1080, HEIGHT: 1350 };
const STRIP = { FRAME_WIDTH: 400, PAD: 30, GAP: 20, FOOTER: 100 };

describe('stripLayout', () => {
  it('stacks 4:5 frames with padding, gaps and a footer', () => {
    const layout = stripLayout(4, PHOTO, STRIP);
    expect(layout.width).toBe(460);
    expect(layout.frames[0]).toEqual({ x: 30, y: 30, w: 400, h: 500 });
    expect(layout.frames[3]).toEqual({ x: 30, y: 30 + 3 * 520, w: 400, h: 500 });
    expect(layout.footer).toEqual({ y: 30 + 4 * 500 + 3 * 20, h: 100 });
    expect(layout.height).toBe(layout.footer.y + 100);
  });

  it('keeps every frame inside the strip without overlap', () => {
    const { frames, width, footer } = stripLayout(4, PHOTO, STRIP);
    frames.forEach((f, i) => {
      expect(f.x + f.w).toBeLessThanOrEqual(width);
      if (i > 0) expect(f.y).toBeGreaterThanOrEqual(frames[i - 1].y + frames[i - 1].h);
    });
    expect(frames.at(-1).y + frames.at(-1).h).toBeLessThanOrEqual(footer.y);
  });
});
