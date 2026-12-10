import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tourSteps } from './tourSteps.js';
const INDEX_HTML = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
describe('tourSteps', () => {
  it('camera play has 5 steps, keyboard play 4 (no camera step)', () => {
    expect(tourSteps({ keyboardOnly: false })).toHaveLength(5);
    expect(tourSteps({ keyboardOnly: true })).toHaveLength(4);
    expect(tourSteps({ keyboardOnly: true }).map((s) => s.element)).not.toContain('#cam-wrap');
  });
  it('every step points at an id that exists in index.html', () => {
    for (const keyboardOnly of [false, true]) {
      for (const { element, title, text } of tourSteps({ keyboardOnly })) {
        expect(element).toMatch(/^#[\w-]+$/);
        expect(INDEX_HTML).toContain(`id="${element.slice(1)}"`);
        expect(title).toBeTruthy();
        expect(text).toBeTruthy();
      }
    }
  });
  it('keyboard steps name the keys', () => {
    const [legend, card] = tourSteps({ keyboardOnly: true });
    expect(legend.text).toContain('1');
    expect(card.text).toContain('Press C');
    expect(tourSteps({ keyboardOnly: false })[0].text).not.toContain('press');
  });
});
