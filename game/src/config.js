// STARLIGHT SURVEY — tuning constants. One place for every number the
// game balances on, so the survey loop (fly, scan, refuel, finish) can be
// tuned without touching the rules themselves.

export const VIEW = { width: 1280, height: 800 };

export const SECTOR = { width: 2600, height: 1800 };

export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 340,
  maxSpeed: 300,
  turnRate: 4.6,
  brake: 240,
  // Fuel burned per second of full thrust, and per second of scanning.
  thrustBurn: 1.5,
  fuelMax: 100,
  fuelStart: 100,
};

export const SCAN = {
  // Seconds of steady scanning to finish one planet.
  seconds: 2.6,
  // How close the ship must be to a planet's edge to hold a scan.
  reach: 46,
  // Fuel burned per second of scanning.
  burn: 1.0,
};

export const STATION = {
  // Refuel per second while parked at Beacon Station.
  refuelRate: 22,
  dockRange: 110,
};

export const FUEL_CELL = { pickupRange: 34, amount: 30, count: 5 };

export const PLANETS = { count: 8 };

// Points: minerals as found, an artefact is worth 50, and finishing fast
// pays a time bonus of one point per second under twelve minutes.
export const SCORE = { artefact: 50, timeBonusPerSecond: 1, parSeconds: 720 };

export const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  brake: ['Space'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['KeyE'],
  back: ['KeyS', 'ArrowDown'],
  restart: ['KeyR'],
  mute: ['KeyM'],
  start: ['Enter', 'Space'],
};
