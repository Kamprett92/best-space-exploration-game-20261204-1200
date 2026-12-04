// The sector: one seeded star field, eight named planets with a kind and a
// yield, Beacon Station at the centre, and five drifting fuel cells. The
// generator places planets far enough apart that every route is a choice,
// and never inside the station's berth.

import { SECTOR, PLANETS, FUEL_CELL } from './config.js';
import { createRandom, integer, pick, range, shuffle } from './rng.js';

// Planet kinds: each has its own palette, a short survey note, and a
// mineral range. Relic worlds always hide an artefact; the rest sometimes do.
export const PLANET_KINDS = {
  ember:   { label: 'Ember world',   surface: '#c65a2e', deep: '#7a2d12', glow: '#ff9a4d', minerals: [28, 46], artefactChance: 0.18, note: 'molten rivers, rich in rare ores' },
  verdant: { label: 'Verdant world', surface: '#4da34d', deep: '#1f5c2a', glow: '#8fe388', minerals: [30, 48], artefactChance: 0.22, note: 'xenobloom forests under a green sky' },
  glacial: { label: 'Glacial world', surface: '#bcd8e8', deep: '#5d86a3', glow: '#dff2ff', minerals: [22, 40], artefactChance: 0.18, note: 'ice shelves over a black ocean' },
  azure:   { label: 'Ocean world',   surface: '#3f7fd0', deep: '#173f7d', glow: '#7db8ff', minerals: [26, 44], artefactChance: 0.22, note: 'one unbroken sea, deep and strange' },
  rust:    { label: 'Rust desert',   surface: '#c98a4b', deep: '#8a5426', glow: '#f0b878', minerals: [24, 42], artefactChance: 0.15, note: 'dune seas and buried riverbeds' },
  giant:   { label: 'Gas giant',     surface: '#d8b06a', deep: '#8a6a35', glow: '#f2d492', minerals: [34, 52], artefactChance: 0.12, note: 'storm bands wider than moons' },
  relic:   { label: 'Relic world',   surface: '#9a7fd0', deep: '#4d3a86', glow: '#c9aef5', minerals: [36, 54], artefactChance: 1.0,  note: 'ruins of the First Cartographers' },
  crystal: { label: 'Crystal world', surface: '#7fd0c9', deep: '#2f7d78', glow: '#aef2ec', minerals: [32, 50], artefactChance: 0.30, note: 'singing crystal plains' },
};

const PLANET_NAMES = [
  'Virelia', 'Kethos', 'Morvain', 'Thalassa', 'Ostryn', 'Caelum',
  'Nyxara', 'Pellinor', 'Zephira', 'Durnholme', 'Illyria', 'Sable',
];

const KIND_KEYS = Object.keys(PLANET_KINDS);

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build the whole sector for `seed`: stars, planets, station, fuel cells. */
export function generateSector(seed) {
  const random = createRandom(seed);

  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({
      x: range(random, 0, SECTOR.width),
      y: range(random, 0, SECTOR.height),
      r: range(random, 0.6, 2.2),
      twinkle: range(random, 0, Math.PI * 2),
      warm: random() < 0.3,
    });
  }

  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: range(random, 0, SECTOR.width),
      y: range(random, 0, SECTOR.height),
      r: range(random, 260, 520),
      hue: pick(random, [268, 210, 340, 190, 24]),
    });
  }

  const station = { x: SECTOR.width / 2, y: SECTOR.height / 2, name: 'Beacon Station' };

  const names = shuffle(random, PLANET_NAMES);
  const kinds = shuffle(random, KIND_KEYS);
  const planets = [];
  let tries = 0;
  while (planets.length < PLANETS.count && tries < 4000) {
    tries += 1;
    const x = range(random, 170, SECTOR.width - 170);
    const y = range(random, 170, SECTOR.height - 170);
    if (distance(x, y, station.x, station.y) < 330) continue;
    let clear = true;
    for (const other of planets) {
      if (distance(x, y, other.x, other.y) < 330) { clear = false; break; }
    }
    if (!clear) continue;
    const kindKey = kinds[planets.length % kinds.length];
    const kind = PLANET_KINDS[kindKey];
    planets.push({
      name: names[planets.length],
      kind: kindKey,
      label: kind.label,
      note: kind.note,
      x,
      y,
      radius: integer(random, 34, 58),
      ring: random() < 0.3,
      minerals: integer(random, kind.minerals[0], kind.minerals[1]),
      artefact: random() < kind.artefactChance,
      surveyed: false,
      scan: 0,
    });
  }

  const cells = [];
  for (let i = 0; i < FUEL_CELL.count; i += 1) {
    cells.push({
      x: range(random, 140, SECTOR.width - 140),
      y: range(random, 140, SECTOR.height - 140),
      taken: false,
      bob: range(random, 0, Math.PI * 2),
    });
  }

  return { seed, stars, nebulae, planets, station, cells };
}

/** The planet nearest `x, y` that is still unsurveyed, or null. */
export function nearestUnsurveyed(planets, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const planet of planets) {
    if (planet.surveyed) continue;
    const d = distance(x, y, planet.x, planet.y);
    if (d < bestD) { bestD = d; best = planet; }
  }
  return best;
}

/** How many planets in the sector are surveyed. */
export function surveyedCount(planets) {
  let n = 0;
  for (const planet of planets) if (planet.surveyed) n += 1;
  return n;
}
