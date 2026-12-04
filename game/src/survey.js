// Surveying and the discovery log: scanning a planet to completion, the
// entries the log keeps, and the final score. A scan is a commitment —
// hold still in range and it ticks up; drift away and it holds where it is.

import { SCAN, SCORE, PLANETS } from './config.js';
import { PLANET_KINDS } from './sector.js';

/** The survey state: minerals, artefacts, log lines, and the mission clock. */
export function createSurvey() {
  return {
    minerals: 0,
    artefacts: 0,
    elapsed: 0,
    log: [],
    // Which planet is being scanned right now, or null.
    scanning: null,
  };
}

/** A planet close enough to scan from the ship's position. */
export function planetInScanRange(planet, ship) {
  return Math.hypot(planet.x - ship.x, planet.y - ship.y) <= planet.radius + SCAN.reach;
}

/** The nearest unscanned planet in range, or null. */
export function scannablePlanet(planets, ship) {
  let best = null;
  let bestD = Infinity;
  for (const planet of planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
    if (d <= SCAN.reach && d < bestD) { bestD = d; best = planet; }
  }
  return best;
}

/**
 * Advance one step of scanning. `wantScan` is true while the pilot holds
 * the scan key. Returns 'surveyed' when a planet completes this step,
 * 'scanning' while a scan is running, or null.
 */
export function stepSurvey(survey, planets, ship, wantScan, dt, onFound) {
  survey.elapsed += dt;
  const target = wantScan ? scannablePlanet(planets, ship) : null;
  survey.scanning = target;
  if (!target) return null;
  target.scan += dt / SCAN.seconds;
  ship.fuel = Math.max(0, ship.fuel - SCAN.burn * dt);
  if (target.scan < 1) return 'scanning';
  target.scan = 1;
  target.surveyed = true;
  survey.minerals += target.minerals;
  if (target.artefact) survey.artefacts += 1;
  const kind = PLANET_KINDS[target.kind];
  const entry = {
    time: survey.elapsed,
    text: `Surveyed ${target.name} — ${kind.label}: ${target.note} (+${target.minerals} minerals${target.artefact ? ', +1 ARTEFACT' : ''})`,
  };
  survey.log.unshift(entry);
  if (survey.log.length > 9) survey.log.length = 9;
  if (onFound) onFound(target, entry);
  return 'surveyed';
}

/** Final score once the sector survey is complete. */
export function finalScore(survey, planets) {
  const surveyed = planets.filter((p) => p.surveyed).length;
  const timeBonus = Math.max(0, Math.round((SCORE.parSeconds - survey.elapsed) * SCORE.timeBonusPerSecond));
  return {
    minerals: survey.minerals,
    artefacts: survey.artefacts,
    surveyed,
    total: PLANETS.count,
    elapsed: survey.elapsed,
    timeBonus,
    totalScore: survey.minerals + survey.artefacts * SCORE.artefact + timeBonus,
  };
}

/** Format a mission-clock time as MM:SS. */
export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
