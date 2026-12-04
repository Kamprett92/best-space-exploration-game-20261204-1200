// The survey ship: position, velocity, heading, fuel, and the thrust and
// steering rules. Thrust is Newtonian — the ship drifts, so every burn is
// a commitment and braking matters as much as accelerating.

import { SECTOR, SHIP } from './config.js';

/** A fresh ship parked beside Beacon Station, nose up. */
export function createShip() {
  return {
    x: SECTOR.width / 2 + 130,
    y: SECTOR.height / 2 + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelStart,
    thrusting: false,
    // Where the pilot last clicked: the ship steers itself there (mouse play).
    navTarget: null,
    docked: false,
  };
}

/** Clamp a vector's length to `max` without changing its direction. */
function clampSpeed(vx, vy, max) {
  const speed = Math.hypot(vx, vy);
  if (speed <= max) return [vx, vy];
  const k = max / speed;
  return [vx * k, vy * k];
}

/**
 * One fixed step of flight. `controls` carries thrust, brake, turn and an
 * optional auto-heading (the mouse nav target). Returns nothing; the ship
 * is stepped in place. Fuel is burned by thrust only.
 */
export function stepShip(ship, dt, controls) {
  ship.thrusting = false;
  ship.docked = false;
  if (ship.fuel <= 0) {
    // Out of fuel: the ship keeps drifting, nothing answers the helm.
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    return;
  }
  if (controls.turn !== 0) ship.angle += controls.turn * SHIP.turnRate * dt;
  if (controls.autoAngle !== null && controls.autoAngle !== undefined) {
    let diff = controls.autoAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const step = SHIP.turnRate * dt;
    ship.angle += Math.max(-step, Math.min(step, diff));
  }
  if (controls.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
    ship.thrusting = true;
  }
  if (controls.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const drop = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * drop;
      ship.vy -= (ship.vy / speed) * drop;
    }
  }
  [ship.vx, ship.vy] = clampSpeed(ship.vx, ship.vy, SHIP.maxSpeed);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector edge is a soft wall: bounce gently, lose a little speed.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SECTOR.width - 20) { ship.x = SECTOR.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SECTOR.height - 20) { ship.y = SECTOR.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

/** Current speed in pixels per second, for the HUD. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
