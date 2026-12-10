// A small seeded random number generator (mulberry32): the same seed gives the
// same mountain, the same quest and the same encounters, which is what makes a
// run repeatable and the screenshot scenes deterministic.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n) from a seeded random. */
export function randInt(random, n) {
  return Math.floor(random() * n);
}

/** Pick one element of an array with a seeded random. */
export function pick(random, array) {
  return array[randInt(random, array.length)];
}

/** True with probability `p` (0 to 1), from a seeded random. */
export function chance(random, p) {
  return random() < p;
}

/** Fisher-Yates shuffle, seeded, returning a new array. */
export function shuffle(random, array) {
  const out = array.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randInt(random, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
