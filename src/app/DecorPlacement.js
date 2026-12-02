import { DECOR, ITEMS } from '../config.js';
import { worldScale } from '../items/itemScale.js';
import { clamp } from '../utils/math.js';

/**
 * Where and how big each yard piece is on screen. Pieces shrink in windows narrower than
 * the layout was tuned for; a piece keeps the size it was placed with, so a stacked spot
 * (star on the tree, hat on the snowman) is measured against its base's *placed* size,
 * not the window of the moment. Shared by the hooks (placing) and the flow (the hint).
 */
export class DecorPlacement {
  #stage;
  #catalog;
  #spots;
  #config;
  #scale;
  /** @type {Map<string, number>} spot id → view fit it was placed with */
  #fits = new Map();

  /**
   * @param {object} deps
   * @param {import('../scene/Stage.js').Stage} deps.stage
   * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
   * @param {ReadonlyArray<import('../decor/decorLayout.js').DecorSpot>} deps.spots
   * @param {Pick<typeof DECOR, 'DESIGN_ASPECT' | 'MIN_FIT'>} [deps.config]
   * @param {number} [deps.scale]  ITEMS.SCALE
   */
  constructor({ stage, catalog, spots, config = DECOR, scale = ITEMS.SCALE }) {
    this.#stage = stage;
    this.#catalog = catalog;
    this.#spots = spots;
    this.#config = config;
    this.#scale = scale;
  }

  /**
   * Size factor for a piece placed now (records the fit for anything stacked on it).
   * @param {import('../decor/decorLayout.js').DecorSpot} spot
   */
  size(spot) {
    const fit = this.#fit();
    this.#fits.set(spot.id, fit);
    return spot.size * fit;
  }

  /** World point of the spot's base, now (call every frame so a resize is followed). */
  target(spot) {
    return this.#stage.groundToWorld({ x: spot.x, lift: this.#lift(spot) });
  }

  /** CSS px of the spot's base, for the hint. */
  screen(spot) {
    return this.#stage.groundToScreen({ x: spot.x, lift: this.#lift(spot) });
  }

  /** The yard was emptied. */
  reset() {
    this.#fits.clear();
  }

  /** How much pieces shrink in a window narrower than the design aspect (1 = none). */
  #fit() {
    const { w, h } = this.#stage.viewSize(0);
    return clamp(w / h / this.#config.DESIGN_ASPECT, this.#config.MIN_FIT, 1);
  }

  /** 0 on the ground; a stacked spot's builder units × its base's placed world scale. */
  #lift(spot) {
    if (!spot.base) return 0;
    const base = this.#spots.find((s) => s.id === spot.base);
    const fit = this.#fits.get(base.id) ?? this.#fit();
    return spot.lift * worldScale(this.#catalog[base.item], this.#scale, base.size * fit);
  }
}
