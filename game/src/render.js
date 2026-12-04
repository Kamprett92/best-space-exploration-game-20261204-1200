// All canvas drawing: the sector, the ship, the HUD, the discovery log,
// the title screen and the end screen. Everything is drawn with plain
// canvas shapes and gradients — no image assets, so the game is one file
// of code and nothing to fetch.

import { VIEW, SECTOR, SHIP, SCAN, STATION, FUEL_CELL, PLANETS } from './config.js';
import { PLANET_KINDS } from './sector.js';
import { formatTime } from './survey.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

/** Keep the camera centred on the ship, clamped to the sector. */
export function cameraFor(ship) {
  return {
    x: Math.max(0, Math.min(SECTOR.width - VIEW.width, ship.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(SECTOR.height - VIEW.height, ship.y - VIEW.height / 2)),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawNebulae(ctx, sector, cam) {
  for (const nebula of sector.nebulae) {
    const x = nebula.x - cam.x;
    const y = nebula.y - cam.y;
    if (x < -nebula.r || x > VIEW.width + nebula.r || y < -nebula.r || y > VIEW.height + nebula.r) continue;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, nebula.r);
    grad.addColorStop(0, `hsla(${nebula.hue}, 70%, 45%, 0.16)`);
    grad.addColorStop(1, `hsla(${nebula.hue}, 70%, 45%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, sector, cam, time) {
  for (const star of sector.stars) {
    const x = star.x - cam.x;
    const y = star.y - cam.y;
    if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.fillStyle = star.warm ? `rgba(255, 226, 170, ${twinkle})` : `rgba(220, 232, 255, ${twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSectorEdge(ctx, cam) {
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(-cam.x, -cam.y, SECTOR.width, SECTOR.height);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(150, 190, 255, 0.75)';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('— SECTOR K-77 BOUNDARY —', SECTOR.width / 2 - cam.x, 26 - cam.y);
}

function drawPlanet(ctx, planet, cam, time) {
  const kind = PLANET_KINDS[planet.kind];
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  const r = planet.radius;
  if (x < -r - 90 || x > VIEW.width + r + 90 || y < -r - 90 || y > VIEW.height + r + 90) return;

  // Survey ring: what the pilot can see at a glance.
  ctx.strokeStyle = planet.surveyed ? 'rgba(110, 230, 140, 0.75)' : `rgba(255, 214, 120, ${0.45 + 0.25 * Math.sin(time * 2)})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]);
  ctx.beginPath();
  ctx.arc(x, y, r + SCAN.reach, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (planet.ring) {
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 16, (r + 16) * 0.32, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, kind.surface);
  grad.addColorStop(0.7, kind.deep);
  grad.addColorStop(1, '#0a0d1a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface bands and craters, so each kind reads as a place.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.45 + i * r * 0.45, r * 0.95, r * 0.16, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.arc(x + r * 0.4, y + r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.arc(x - r * 0.45, y + r * 0.1, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Atmosphere glow.
  ctx.strokeStyle = kind.glow;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Scan progress arc while a scan runs.
  if (planet.scan > 0 && !planet.surveyed) {
    ctx.strokeStyle = '#ffd678';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + planet.scan * Math.PI * 2);
    ctx.stroke();
  }

  // Name plate: above the planet, unless that would run under the HUD,
  // in which case it drops below the planet instead. Near the view's top
  // or bottom edge the labels are skipped outright — they would collide
  // with the HUD or the minimap and read as noise.
  const showLabels = y > 130 && y < VIEW.height - 70;
  const above = y - r - 30 >= 76;
  const plateTop = above ? y - r - 30 : y + r + 14;
  const nameY = plateTop + 16;
  const kindY = above ? y + r + 20 : y + r + 52;
  if (showLabels) {
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    const label = planet.surveyed ? `✓ ${planet.name}` : planet.name;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(6, 10, 24, 0.72)';
    roundRect(ctx, x - tw / 2 - 8, plateTop, tw + 16, 22, 6);
    ctx.fill();
    ctx.fillStyle = planet.surveyed ? '#8fe89a' : '#ffffff';
    ctx.fillText(label, x, nameY);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(200, 215, 255, 0.85)';
    ctx.fillText(kind.label, x, kindY);
  }
}

function drawStation(ctx, station, cam, time) {
  const x = station.x - cam.x;
  const y = station.y - cam.y;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#9fc4ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159, 196, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#c9d9ff';
    ctx.fillRect(-4, -58, 8, 14);
  }
  ctx.restore();
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a4d8f';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  // The station's caption, only when it would not run under the HUD or
  // the discovery log panel.
  if (x < 760 && y > 154) {
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BEACON STATION — DOCK TO REFUEL', x, y - 78);
  }
  ctx.strokeStyle = 'rgba(159, 196, 255, 0.4)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(x, y, STATION.dockRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawFuelCell(ctx, cell, cam, time) {
  if (cell.taken) return;
  const x = cell.x - cam.x;
  const y = cell.y - cam.y + Math.sin(time * 2 + cell.bob) * 4;
  if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255, 190, 60, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 18 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc23d';
  roundRect(ctx, -7, -11, 14, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#7a4d00';
  ctx.fillRect(-7, -3, 14, 3);
  ctx.restore();
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd678';
  ctx.fillText('FUEL +30', x, y + 30);
}

function drawShip(ctx, ship, cam, time) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5;
    const grad = ctx.createLinearGradient(0, 12, 0, 12 + flicker + 14);
    grad.addColorStop(0, '#ffe08a');
    grad.addColorStop(0.5, '#ff8a3d');
    grad.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flicker + 12);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey dart with a glass canopy and twin wings.
  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(9, 8);
  ctx.lineTo(16, 14);
  ctx.lineTo(7, 10);
  ctx.lineTo(0, 12);
  ctx.lineTo(-7, 10);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f6fd0';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(6, 6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fe8ff';
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav line to the clicked target.
  if (ship.navTarget) {
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.6)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ship.navTarget.x - cam.x, ship.navTarget.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(ship.navTarget.x - cam.x, ship.navTarget.y - cam.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  const { ship, survey, sector } = state;
  const surveyed = sector.planets.filter((p) => p.surveyed).length;
  ctx.fillStyle = 'rgba(5, 9, 22, 0.78)';
  roundRect(ctx, 12, 10, VIEW.width - 24, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, 12, 10, VIEW.width - 24, 58, 10);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STARLIGHT SURVEY', 26, 34);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(180, 200, 255, 0.85)';
  ctx.fillText('Sector K-77  ·  SSV Kestrel', 26, 54);

  // Fuel gauge.
  const fuelX = 300;
  const fuelW = 220;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FUEL', fuelX, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  roundRect(ctx, fuelX, 38, fuelW, 14, 7);
  ctx.fill();
  const fuelFrac = Math.max(0, ship.fuel / SHIP.fuelMax);
  const lowFuel = ship.fuel < 25;
  ctx.fillStyle = lowFuel ? (Math.floor(state.time * 4) % 2 === 0 ? '#ff5a4d' : '#ffb03d') : '#ffb03d';
  if (fuelFrac > 0) {
    roundRect(ctx, fuelX, 38, fuelW * fuelFrac, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`${Math.ceil(ship.fuel)}`, fuelX + fuelW + 10, 51);

  // Resource figures.
  const figures = [
    [`MINERALS  ${survey.minerals}`, '#8fe388'],
    [`ARTEFACTS  ${survey.artefacts}`, '#c9aef5'],
    [`SURVEYED  ${surveyed}/${PLANETS.count}`, '#ffd678'],
    [`TIME  ${formatTime(survey.elapsed)}`, '#ffffff'],
  ];
  let fx = 620;
  for (const [text, color] of figures) {
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(text, fx, 34);
    fx += ctx.measureText(text).width + 34;
  }
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(180, 200, 255, 0.85)';
  ctx.fillText(`SPEED ${Math.round(shipSpeed(ship))}  ·  W/↑ thrust · E scan · click to navigate · Space brake`, 620, 55);

  if (lowFuel && state.screen === SCREEN_PLAY) {
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6a5a';
    ctx.fillText('⚠ LOW FUEL — DOCK AT BEACON STATION OR GRAB A FUEL CELL ⚠', VIEW.width / 2, 92);
  }
}

function drawLog(ctx, state) {
  const { survey } = state;
  const panelW = 330;
  const x = VIEW.width - panelW - 12;
  const y = 80;
  ctx.fillStyle = 'rgba(5, 9, 22, 0.72)';
  roundRect(ctx, x, y, panelW, 250, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.3)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, panelW, 250, 10);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = '#ffd678';
  ctx.fillText('📡 DISCOVERY LOG', x + 14, y + 24);
  ctx.font = `12px ${FONT}`;
  if (survey.log.length === 0) {
    ctx.fillStyle = 'rgba(200, 215, 255, 0.8)';
    ctx.fillText('No surveys yet. Fly to a planet,', x + 14, y + 52);
    ctx.fillText('hold E to scan it, and the find', x + 14, y + 70);
    ctx.fillText('is written here.', x + 14, y + 88);
  } else {
    let ly = y + 46;
    for (const entry of survey.log) {
      ctx.fillStyle = '#8fe89a';
      ctx.fillText(`[${formatTime(entry.time)}]`, x + 14, ly);
      ctx.fillStyle = '#e8efff';
      const lastLine = wrapText(ctx, entry.text, x + 62, ly, panelW - 78, 15);
      ly = lastLine + 20;
      if (ly > y + 236) break;
    }
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, ly);
      line = word;
      ly += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, ly);
  return ly;
}

function drawMinimap(ctx, state, cam) {
  const mw = 190;
  const mh = 132;
  const x = 12;
  const y = VIEW.height - mh - 12;
  const sx = mw / SECTOR.width;
  const sy = mh / SECTOR.height;
  ctx.fillStyle = 'rgba(5, 9, 22, 0.72)';
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.35)';
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.stroke();
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb8e8';
  ctx.fillText('SECTOR MAP', x + 8, y + 15);
  for (const planet of state.sector.planets) {
    ctx.fillStyle = planet.surveyed ? '#8fe89a' : '#ffd678';
    ctx.beginPath();
    ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9fc4ff';
  ctx.beginPath();
  ctx.arc(x + state.sector.station.x * sx, y + state.sector.station.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  const shipX = x + state.ship.x * sx;
  const shipY = y + state.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 7, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(x + cam.x * sx, y + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
}

function drawScanBanner(ctx, state) {
  const { survey } = state;
  const planet = survey.scanning;
  if (!planet) return;
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(5, 9, 22, 0.78)';
  roundRect(ctx, cx - 210, VIEW.height - 96, 420, 56, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.6)';
  roundRect(ctx, cx - 210, VIEW.height - 96, 420, 56, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#ffd678';
  ctx.fillText(`SCANNING ${planet.name.toUpperCase()} — ${PLANET_KINDS[planet.kind].label.toUpperCase()}`, cx, VIEW.height - 70);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, cx - 180, VIEW.height - 58, 360, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd678';
  roundRect(ctx, cx - 180, VIEW.height - 58, 360 * Math.max(0.02, planet.scan), 10, 5);
  ctx.fill();
}

function drawToast(ctx, state) {
  if (!state.toast) return;
  ctx.textAlign = 'center';
  ctx.font = `800 17px ${FONT}`;
  const tw = ctx.measureText(state.toast).width;
  ctx.fillStyle = 'rgba(5, 9, 22, 0.8)';
  roundRect(ctx, VIEW.width / 2 - tw / 2 - 16, 118, tw + 32, 34, 9);
  ctx.fill();
  ctx.fillStyle = '#8fe89a';
  ctx.fillText(state.toast, VIEW.width / 2, 141);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', VIEW.width / 2, 190);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = '#ffd678';
  ctx.fillText('Chart the unknown sector. Bring every world home in the log.', VIEW.width / 2, 232);

  ctx.fillStyle = 'rgba(5, 9, 22, 0.8)';
  roundRect(ctx, VIEW.width / 2 - 330, 270, 660, 250, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.4)';
  roundRect(ctx, VIEW.width / 2 - 330, 270, 660, 250, 14);
  ctx.stroke();
  ctx.fillStyle = '#e8efff';
  ctx.font = `16px ${FONT}`;
  const lines = [
    'HOW TO PLAY',
    '',
    'Fly the survey ship SSV Kestrel across Sector K-77.',
    'Survey all 8 planets before your fuel runs out.',
    '',
    'W / ↑  thrust      A D / ← →  steer      Space  brake',
    'E  hold to scan a planet in range      Click  set a nav target',
    'Dock at Beacon Station to refuel  ·  Grab fuel cells adrift',
    '',
    'A scan takes a few seconds and burns fuel — plan your route.',
  ];
  let ly = 302;
  for (const line of lines) {
    if (line === 'HOW TO PLAY') {
      ctx.font = `800 17px ${FONT}`;
      ctx.fillStyle = '#ffd678';
    } else if (line === '') {
      ly += 8;
      continue;
    } else {
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = '#e8efff';
    }
    ctx.fillText(line, VIEW.width / 2, ly);
    ly += 26;
  }
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = `rgba(255, 214, 120, ${pulse})`;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 590);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(180, 200, 255, 0.8)';
  ctx.fillText('M mute  ·  R restart  ·  deterministic seed 1', VIEW.width / 2, 626);
}

function drawEnd(ctx, state) {
  const result = state.result;
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const won = result.surveyed === result.total;
  ctx.fillStyle = won ? '#8fe89a' : '#ff8a7a';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(won ? 'SECTOR SURVEY COMPLETE' : 'MISSION LOST — OUT OF FUEL', VIEW.width / 2, 170);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#ffd678';
  ctx.fillText(
    won
      ? 'Every world in Sector K-77 is charted. The Cartographers thank you.'
      : 'The Kestrel drifts dark among the stars. The log keeps what you found.',
    VIEW.width / 2, 210,
  );

  ctx.fillStyle = 'rgba(5, 9, 22, 0.85)';
  roundRect(ctx, VIEW.width / 2 - 300, 250, 600, 210, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.4)';
  roundRect(ctx, VIEW.width / 2 - 300, 250, 600, 210, 14);
  ctx.stroke();
  const rows = [
    [`PLANETS SURVEYED`, `${result.surveyed} / ${result.total}`],
    [`MINERALS COLLECTED`, `${result.minerals}`],
    [`ARTEFACTS RECOVERED`, `${result.artefacts}`],
    [`MISSION TIME`, formatTime(result.elapsed)],
    [`TIME BONUS`, `+${result.timeBonus}`],
    [`FINAL SCORE`, `${result.totalScore}`],
  ];
  let ry = 288;
  for (const [label, value] of rows) {
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(180, 200, 255, 0.9)';
    ctx.fillText(label, VIEW.width / 2 - 270, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, VIEW.width / 2 + 270, ry);
    ry += 28;
  }

  ctx.textAlign = 'center';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#ffd678';
  ctx.fillText('DISCOVERIES THIS MISSION', VIEW.width / 2, 500);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#e8efff';
  const log = state.survey.log;
  if (log.length === 0) {
    ctx.fillText('Nothing was surveyed — the sector keeps its secrets.', VIEW.width / 2, 528);
  } else {
    let ly = 528;
    for (const entry of log.slice(0, 5)) {
      ctx.fillText(`[${formatTime(entry.time)}] ${entry.text}`, VIEW.width / 2, ly);
      ly += 22;
    }
  }
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = `rgba(255, 214, 120, ${pulse})`;
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 680);
}

/** Draw one frame of the game for `state` at wall-clock `time` seconds. */
export function draw(ctx, state, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = cameraFor(state.ship);
  drawNebulae(ctx, state.sector, cam);
  drawStars(ctx, state.sector, cam, time);
  drawSectorEdge(ctx, cam);
  drawStation(ctx, state.sector.station, cam, time);
  for (const cell of state.sector.cells) drawFuelCell(ctx, cell, cam, time);
  for (const planet of state.sector.planets) drawPlanet(ctx, planet, cam, time);
  drawShip(ctx, state.ship, cam, time);
  drawHud(ctx, state);
  if (state.screen === SCREEN_PLAY) {
    drawLog(ctx, state);
    drawMinimap(ctx, state, cam);
    drawScanBanner(ctx, state);
    drawToast(ctx, state);
    if (state.hint) {
      ctx.textAlign = 'center';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = 'rgba(220, 232, 255, 0.9)';
      ctx.fillText(state.hint, VIEW.width / 2, VIEW.height - 118);
    }
  }
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (state.screen === SCREEN_OVER) drawEnd(ctx, state);
}
