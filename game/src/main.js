// The game loop and state machine: title → play → over, and back. It owns
// the world (sector, ship, survey), reads the input each frame, steps the
// simulation on a fixed clock, and hands every frame to the renderer.
// `?shot=start|play|survey|end&seed=N` stages a deterministic screenshot
// scene instead of starting a live game.

import { VIEW, STEP, PLANETS, STATION, FUEL_CELL, SHIP, KEYS } from './config.js';
import { generateSector, surveyedCount, nearestUnsurveyed } from './sector.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createSurvey, stepSurvey, finalScore, formatTime } from './survey.js';
import { attachInput, createInput, readControls, wasPressed, held, endFrame } from './input.js';
import { draw, cameraFor, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import {
  ensureAudio, playClick, playPickup, playDiscovery, playWarning,
  playFanfare, playGameOver, scanHum, toggleMute, isMuted,
} from './audio.js';

const DEFAULT_SEED = 1;
// Seconds of drifting on empty tanks before the mission is called lost —
// long enough to coast into the station or a fuel cell and be saved.
const DRIFT_LIMIT = 6;

function queryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed')) || DEFAULT_SEED,
  };
}

/** A fresh world for `seed`: sector, ship, survey, and the screens. */
export function createWorld(seed) {
  const sector = generateSector(seed);
  const state = {
    screen: SCREEN_TITLE,
    seed,
    sector,
    ship: createShip(),
    survey: createSurvey(),
    result: null,
    time: 0,
    toast: null,
    toastTimer: 0,
    hint: 'Fly to a planet — hold E beside it to scan',
    hintTimer: 14,
    fuelEmptyTimer: 0,
    warnedLowFuel: false,
    dockToastShown: false,
    frozen: false,
  };
  return { state, reset, step };

  function reset() {
    state.sector = generateSector(seed);
    state.ship = createShip();
    state.survey = createSurvey();
    state.result = null;
    state.screen = SCREEN_TITLE;
    state.time = 0;
    state.toast = null;
    state.toastTimer = 0;
    state.hint = 'Fly to a planet — hold E beside it to scan';
    state.hintTimer = 14;
    state.fuelEmptyTimer = 0;
    state.warnedLowFuel = false;
    state.dockToastShown = false;
    state.frozen = false;
  }

  /**
   * One fixed step of the live game. `controls` is the shape input.js and
   * shots.js both produce; `quiet` skips sounds and toasts (screenshot
   * staging). Only the play screen simulates.
   */
  function step(dt, controls, quiet) {
    state.time += dt;
    if (state.screen !== SCREEN_PLAY) return;
    const { ship, sector, survey } = state;

    // Mouse navigation: steer toward the clicked point, thrust when the
    // nose is on it, and auto-scan a clicked planet once in range.
    let autoAngle = null;
    let autoThrust = false;
    let autoScan = false;
    if (ship.navTarget) {
      const target = ship.navTarget;
      const dx = target.x - ship.x;
      const dy = target.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) {
        ship.navTarget = null;
      } else {
        autoAngle = Math.atan2(dy, dx);
        let diff = autoAngle - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        autoThrust = Math.abs(diff) < 0.6;
        if (target.planet && !target.planet.surveyed) {
          const edge = Math.hypot(target.planet.x - ship.x, target.planet.y - ship.y) - target.planet.radius;
          if (edge <= 60) autoScan = true;
        }
      }
    }

    // The autopilot (screenshot scenes) steers with autoAngle directly;
    // mouse navigation computes its own autoAngle above.
    const flight = {
      thrust: controls.thrust || autoThrust,
      brake: controls.brake,
      turn: controls.turn,
      autoAngle: autoAngle ?? controls.autoAngle ?? null,
    };
    if (controls.back) {
      // S / ↓ is reverse thrust: a gentle push backwards.
      flight.thrust = false;
      ship.vx -= Math.cos(ship.angle) * 120 * dt;
      ship.vy -= Math.sin(ship.angle) * 120 * dt;
      if (ship.fuel > 0) ship.fuel = Math.max(0, ship.fuel - 0.8 * dt);
    }
    stepShip(ship, dt, flight);

    // Docking at Beacon Station refuels the ship.
    const stationDist = Math.hypot(ship.x - sector.station.x, ship.y - sector.station.y);
    if (stationDist < STATION.dockRange) {
      ship.docked = true;
      if (ship.fuel < SHIP.fuelMax) {
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuelRate * dt);
        if (!quiet && !state.dockToastShown) {
          state.toast = 'Docked at Beacon Station — refuelling…';
          state.toastTimer = 2.5;
          state.dockToastShown = true;
        }
      }
    } else {
      state.dockToastShown = false;
    }

    // Fuel cells adrift in the sector.
    for (const cell of sector.cells) {
      if (cell.taken) continue;
      if (Math.hypot(ship.x - cell.x, ship.y - cell.y) < FUEL_CELL.pickupRange) {
        cell.taken = true;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + FUEL_CELL.amount);
        if (!quiet) {
          state.toast = `Fuel cell collected (+${FUEL_CELL.amount} fuel)`;
          state.toastTimer = 2.5;
          playPickup();
        }
      }
    }

    // Scanning: hold E (or a clicked planet) inside a planet's survey ring.
    const outcome = stepSurvey(survey, sector.planets, ship, controls.scan || autoScan, dt, (planet) => {
      if (!quiet) {
        state.toast = planet.artefact
          ? `Discovered ${planet.name} — ARTEFACT recovered!`
          : `Discovered ${planet.name} — ${planet.minerals} minerals logged`;
        state.toastTimer = 3;
        playDiscovery(planet.artefact);
      }
    });
    scanHum(!quiet && survey.scanning !== null && state.screen === SCREEN_PLAY);
    if (outcome === 'surveyed' && surveyedCount(sector.planets) === PLANETS.count) {
      state.result = finalScore(survey, sector.planets);
      state.screen = SCREEN_OVER;
      scanHum(false);
      if (!quiet) playFanfare();
      return;
    }

    // Fuel: warn once at 25, then count the drift when the tanks run dry.
    if (!quiet && ship.fuel < 25 && !state.warnedLowFuel) {
      state.warnedLowFuel = true;
      playWarning();
    }
    if (ship.fuel <= 0) {
      state.fuelEmptyTimer += dt;
      if (state.fuelEmptyTimer >= DRIFT_LIMIT) {
        state.result = finalScore(survey, sector.planets);
        state.screen = SCREEN_OVER;
        scanHum(false);
        if (!quiet) playGameOver();
        return;
      }
    } else {
      state.fuelEmptyTimer = 0;
    }

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) state.toast = null;
    }
    if (state.hintTimer > 0) {
      state.hintTimer -= dt;
      if (state.hintTimer <= 0) state.hint = null;
    }
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const { shot, seed } = queryParams();
  const world = createWorld(seed);
  const { state } = world;
  const input = createInput();
  attachInput(input, canvas);

  // Fit the 1280×800 view into the window, keeping the aspect.
  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  let staged = null;
  if (shot) {
    staged = stageShot(shot, world);
    state.screen = staged.screen;
    state.frozen = true;
    state.hint = null;
  }

  function screenToWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const vx = ((sx - rect.left) / rect.width) * VIEW.width;
    const vy = ((sy - rect.top) / rect.height) * VIEW.height;
    const cam = cameraFor(state.ship);
    return { x: vx + cam.x, y: vy + cam.y, vx, vy };
  }

  function clickWorldPoint(controls) {
    const point = screenToWorld(controls.mouseX, controls.mouseY);
    // A click on a planet targets that planet; anywhere else, the point.
    let planet = null;
    let bestD = Infinity;
    for (const candidate of state.sector.planets) {
      const d = Math.hypot(point.x - candidate.x, point.y - candidate.y);
      if (d < candidate.radius + 24 && d < bestD) { bestD = d; planet = candidate; }
    }
    if (planet) return { x: planet.x, y: planet.y, planet };
    return { x: point.x, y: point.y, planet: null };
  }

  function announce(text) {
    if (status) status.textContent = text;
  }

  let last = performance.now();
  let accumulator = 0;
  let lastAnnounced = '';

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    const controls = readControls(input);

    if (!state.frozen) {
      if (wasPressed(input, KEYS.mute)) {
        ensureAudio();
        toggleMute();
      }
      if (state.screen === SCREEN_TITLE) {
        if (wasPressed(input, KEYS.start) || controls.clicked) {
          ensureAudio();
          playClick();
          state.screen = SCREEN_PLAY;
          announce('Survey started. Fly to a planet and hold E to scan it.');
        }
      } else if (state.screen === SCREEN_OVER) {
        if (wasPressed(input, KEYS.restart)) {
          ensureAudio();
          playClick();
          world.reset();
          state.screen = SCREEN_PLAY;
        }
      } else {
        if (controls.clicked) {
          ensureAudio();
          state.ship.navTarget = clickWorldPoint(controls);
          playClick();
        }
        if (wasPressed(input, KEYS.restart)) {
          world.reset();
          state.screen = SCREEN_PLAY;
        }
        accumulator += elapsed;
        while (accumulator >= STEP) {
          world.step(STEP, readControls(input), false);
          accumulator -= STEP;
        }
      }
    }

    const announcement = state.screen === SCREEN_PLAY
      ? `Fuel ${Math.ceil(state.ship.fuel)}, minerals ${state.survey.minerals}, surveyed ${surveyedCount(state.sector.planets)} of ${PLANETS.count}.`
      : state.screen === SCREEN_OVER
        ? `Survey over. ${state.result ? state.result.surveyed : 0} of ${PLANETS.count} planets surveyed.`
        : 'Starlight Survey. Press Enter to launch.';
    if (announcement !== lastAnnounced) {
      lastAnnounced = announcement;
      announce(announcement);
    }

    draw(ctx, state, state.time);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for play-testing and debugging in the console.
  window.__starlight = { world, state, input, formatTime };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
