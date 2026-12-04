// A seeded random source (mulberry32) plus the small helpers the sector
// generator uses. The same seed always builds the same sector, which is
// what makes the screenshot scenes repeatable frame for frame.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max]. */
export function integer(random, min, max) {
  return Math.floor(range(random, min, max + 1));
}

/** One element of `items`, uniformly. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A shuffled copy of `items` (Fisher-Yates, driven by the seeded source). */
export function shuffle(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
