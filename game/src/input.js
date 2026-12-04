// Keyboard and mouse input. Keys are tracked by code so arrows and WASD
// both fly the ship; a mouse click sets a navigation target the ship
// steers itself toward, and clicking a planet starts a scan of it.

import { KEYS } from './config.js';

/** Fresh input state: held keys, the last click, and edge-triggered presses. */
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, down: false },
  };
}

/** Attach listeners to the window; call once from main. */
export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.down = true;
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
}

/** True while any of `codes` is held down. */
export function held(input, codes) {
  return codes.some((code) => input.keys.has(code));
}

/** True once, on the frame the key went down. */
export function wasPressed(input, codes) {
  return codes.some((code) => input.pressed.has(code));
}

/** Clear the edge-triggered presses at the end of each frame. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

/**
 * Read the flight controls out of the input state: thrust, brake, turn
 * (-1 left, 0, +1 right), scan held, and whether a nav click happened.
 */
export function readControls(input) {
  return {
    thrust: held(input, KEYS.thrust),
    brake: held(input, KEYS.brake),
    back: held(input, KEYS.back),
    turn: (held(input, KEYS.right) ? 1 : 0) - (held(input, KEYS.left) ? 1 : 0),
    scan: held(input, KEYS.scan),
    clicked: input.mouse.clicked,
    mouseX: input.mouse.x,
    mouseY: input.mouse.y,
  };
}
