// EMBER CLASH — random: a tiny seeded generator (mulberry32) so the staged
// screenshot scenes and every simulated match play the same way every time.
// The world never calls Math.random; only this module draws numbers.

/** A seeded PRNG: returns a function that yields floats in [0, 1). */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded generator. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of `items` from a seeded generator. */
export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
