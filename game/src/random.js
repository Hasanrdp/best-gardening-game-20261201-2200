// A tiny deterministic random source: mulberry32, seeded once per game.
// The same seed always deals the same weather, weeds and snails, so a
// screenshot scene staged from a seed is the same frame every run, and a
// bot play-through can be replayed exactly in the node tests.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded RNG with the helpers the world uses. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    /** A float in [0, 1). */
    float() { return next(); },
    /** An integer in [min, max). */
    int(min, max) { return min + Math.floor(next() * (max - min)); },
    /** True with probability p. */
    chance(p) { return next() < p; },
    /** One element of a non-empty array. */
    pick(list) { return list[Math.floor(next() * list.length)]; },
    /** One entry of a weighted [[value, weight], ...] table. */
    weighted(table) {
      let total = 0;
      for (const [, w] of table) total += w;
      let roll = next() * total;
      for (const [value, w] of table) {
        roll -= w;
        if (roll <= 0) return value;
      }
      return table[table.length - 1][0];
    },
  };
}

/** A stable 32-bit hash of a short string, for turning a scene name into a seed. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
