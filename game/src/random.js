// TIDE-SKIFF — deterministic random numbers.
// One job: a seeded generator, so a render never depends on wall time.
// The game takes no entropy from Math.random or Date.now anywhere;
// every shimmer, glint and ripple draws from a fixed seed, which is
// what makes two runs of the same state byte-identical.

// Mulberry32: small, fast, and fully determined by its seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A fixed sequence of shimmer phases for the glint star and the water.
// Precomputed from seed 20261207 so the render is a pure function of
// the game state and the frame time the shot freezes.
export function shimmerPhase(seed, index) {
  const rng = makeRng(seed + index * 7919);
  return rng() * Math.PI * 2;
}
