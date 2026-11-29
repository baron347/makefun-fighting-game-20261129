// EMBER CLASH — input: keyboard state for two players on one keyboard, plus
// edge-triggered actions (a key press fires once, holding it does not repeat).
// Also tracks mouse clicks / Enter as a generic "confirm" for menus.

import { KEYS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;

const HELD = new Set();
const PRESSED = new Set();
let confirmQueued = false;

function codeOf(event) {
  return event.code;
}

export function createInput(canvas) {
  function onKeyDown(event) {
    if (event.repeat) return;
    HELD.add(codeOf(event));
    PRESSED.add(codeOf(event));
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(codeOf(event))) {
      event.preventDefault();
    }
    if (codeOf(event) === 'Enter' || codeOf(event) === 'Space') confirmQueued = true;
  }
  function onKeyUp(event) {
    HELD.delete(codeOf(event));
  }
  function onPointerDown() {
    confirmQueued = true;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  function held(code) {
    return HELD.has(code);
  }
  function pressed(code) {
    return PRESSED.has(code);
  }

  return {
    /** Per-player held/pressed state, read once per world step. */
    readPlayer(player) {
      const map = KEYS[player];
      return {
        left: held(map.left),
        right: held(map.right),
        jump: pressed(map.jump),
        block: held(map.block),
        light: pressed(map.light),
        heavy: pressed(map.heavy),
        special: pressed(map.special),
      };
    },
    /** Confirm (Enter/Space/click) and restart (R) actions, edge-triggered. */
    takeActions() {
      let actions = 0;
      if (confirmQueued || pressed('Enter') || pressed('Space')) actions |= ACTION_CONFIRM;
      if (pressed('KeyR')) actions |= ACTION_RESTART;
      confirmQueued = false;
      return actions;
    },
    /** Clear this step's edge presses; call once per step after reading. */
    endStep() {
      PRESSED.clear();
    },
  };
}
