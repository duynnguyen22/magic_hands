/**
 * World scale of a placed item (builder units × this = world units): a spot's size factor
 * on the global scale and the item's mean catalog size, so placed pieces never vary at random.
 * @param {{ size: [number, number] }} def  catalog entry
 * @param {number} scale  ITEMS.SCALE
 * @param {number} sizeFactor  spot size multiplier
 */
export function worldScale(def, scale, sizeFactor) {
  const [minSize, maxSize] = def.size;
  return sizeFactor * scale * ((minSize + maxSize) / 2);
}
