// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (fly to the nearest unsurveyed planet,
// brake into its survey ring, hold the scan, refuel at the station when
// fuel runs low), so every frame is what a real game looks like and the
// same seed always gives the same frame.

import { STEP, SHIP, STATION } from './config.js';
import { nearestUnsurveyed } from './sector.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const SURVEY_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

// How far out the autopilot starts braking, and how close it must sit to scan.
// The hold distance sits inside the scan reach, so a stopped ship can scan.
const BRAKE_DISTANCE = 260;
const SCAN_HOLD_DISTANCE = 30;

/**
 * One autopilot decision for the current state: which way to point, whether
 * to thrust, and whether to hold the scan. Returns a controls object shaped
 * like the one input.js produces.
 */
export function autopilot(state) {
  const { ship, sector, survey } = state;
  const controls = { thrust: false, brake: false, turn: 0, autoAngle: null, scan: false };

  // Refuel first when fuel is low and the survey is not done: the station
  // is the only safe harbour, and a drifting ship surveys nothing.
  const unsurveyed = nearestUnsurveyed(sector.planets, ship.x, ship.y);
  let target = unsurveyed;
  let refuelling = false;
  if (ship.fuel < 32 && unsurveyed) {
    target = sector.station;
    refuelling = true;
  }
  if (!target) return controls;

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);

  // Close enough to a planet to scan: stop dead, hold the scan. Braking
  // to a near-stop first keeps the ship inside the survey ring for the
  // whole scan instead of drifting out of it halfway.
  if (!refuelling) {
    const edge = dist - target.radius;
    if (edge <= SCAN_HOLD_DISTANCE) {
      if (speed > 15) controls.brake = true;
      else controls.scan = true;
      return controls;
    }
  } else if (dist < STATION.dockRange - 20) {
    if (speed > 30) controls.brake = true;
    return controls;
  }

  // Steer toward the target, thrust while the nose is roughly on it, and
  // brake early so the ship arrives slow enough to scan.
  const wantAngle = Math.atan2(dy, dx);
  controls.autoAngle = wantAngle;
  let diff = wantAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const aligned = Math.abs(diff) < 0.5;
  const stopping = (speed * speed) / (2 * SHIP.brake);
  if (aligned && dist > stopping + BRAKE_DISTANCE * 0.35) controls.thrust = true;
  if (dist < stopping + 60 && speed > 60) controls.brake = true;
  return controls;
}

/**
 * Set the world to the named scene and return the screen to draw over it.
 * `world` is the object main.js builds (state + step); it is stepped here
 * with fixed steps, never wall-clock time, so the scene is deterministic.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { thrust: false, brake: false, turn: 0, autoAngle: null, scan: false }, true);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'survey') {
    // Run until a scan is more than half done, then freeze on that frame:
    // the ship at a planet, the scan ring filling, the log already open.
    world.state.screen = SCREEN_PLAY;
    for (let i = 0; i < SURVEY_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world.state), false);
      const scanning = world.state.survey.scanning;
      if (scanning && scanning.scan > 0.55) return { screen: SCREEN_PLAY };
      if (world.state.screen === SCREEN_OVER) break;
    }
    return { screen: SCREEN_PLAY };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  world.state.screen = SCREEN_PLAY;
  for (let i = 0; i < limit / STEP; i += 1) {
    world.step(STEP, autopilot(world.state), false);
    if (world.state.screen === SCREEN_OVER) break;
  }
  return { screen: world.state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
}
