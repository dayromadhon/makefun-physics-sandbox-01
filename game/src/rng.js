// TUMBLEWORKS: a tiny seeded random number generator (mulberry32).
// One job: deterministic randomness so screenshot staging replays exactly.

export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a seeded stream.
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

// Pick a float in [min, max) from a seeded stream.
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
