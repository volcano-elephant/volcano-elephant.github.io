// Ready-made buildings. put(x, floor, z, kind)
// kinds: 1 glass, 2 flats, 3 brick, 4 steel, 5 core, 6 pillars, 7 house
const box = (put, x0, x1, z0, z1, y0, y1, t) => { for (let y = y0; y < y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, typeof t === 'function' ? t(x, y, z) : t); };
export const PRESETS = [
  // a 100-floor skyscraper that gets thinner towards the top
  put => { box(put, 5, 10, 5, 10, 0, 34, (x, y, z) => x > 6 && x < 9 && z > 6 && z < 9 ? 5 : 1); box(put, 6, 9, 5, 10, 34, 64, (x, y, z) => (x === 7 || x === 8) && z > 6 && z < 9 ? 5 : 1); box(put, 6, 9, 6, 9, 64, 88, 1); box(put, 7, 8, 7, 8, 88, 100, 1); },
  // dominoes
  put => { for (let k = 0; k < 5; k++) box(put, 1 + k * 3, 1 + k * 3, 6, 9, 0, 28, 2); },
  // a wide block of flats
  put => { box(put, 2, 13, 7, 8, 0, 1, 6); box(put, 2, 13, 7, 8, 1, 17, (x) => x === 5 || x === 10 ? 5 : 2); },
  // a gate: two legs and a bridge
  put => { box(put, 2, 5, 6, 9, 0, 30, 1); box(put, 10, 13, 6, 9, 0, 30, 1); box(put, 6, 9, 6, 9, 23, 30, 4); },
  // an old factory and a small street
  put => { box(put, 2, 9, 2, 6, 0, 4, 3); box(put, 11, 12, 3, 4, 0, 17, 3); box(put, 2, 5, 2, 6, 4, 6, 3); for (const z of [10, 13]) for (let x = 1; x < 15; x += 2) { put(x, 0, z, 7); if (x % 4 === 1) put(x, 1, z, 7); } },
  // a pyramid of glass and steel
  put => { for (let y = 0; y < 21; y++) { const r = 7 - (y / 3 | 0); box(put, 8 - r, 7 + r, 8 - r, 7 + r, y, y + 1, y % 3 === 2 ? 4 : 1); } },
];
