// EMBER CLASH — config: every number the fight runs on, in one place.
// The arena is a 1280x720 logical field. Two fighters, KORA (ember knight, long
// reach, slow recovery, heavy damage) and VESK (storm rogue, short reach, fast
// recovery, quick combos), meet at the Cinder Gate for a best-of-3 duel.

export const FIELD = { width: 1280, height: 720, groundY: 600 };
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 25;
export const GRAVITY = 2600;
export const WALK_SPEED = 260;
export const JUMP_SPEED = 950;
export const CHIP_DAMAGE = 1;

// A move: startup / active / recovery in seconds, reach in px, damage, knockback,
// hitstun, blockstun, and how many frames the world freezes on a clean hit.
export const MOVES = {
  light: { startup: 0.08, active: 0.08, recovery: 0.14, reach: 78, damage: 6, knockback: 90, hitstun: 0.28, blockstun: 0.12, hitstop: 3, meter: 8 },
  heavy: { startup: 0.18, active: 0.10, recovery: 0.30, reach: 108, damage: 12, knockback: 220, hitstun: 0.45, blockstun: 0.20, hitstop: 5, meter: 14 },
};

export const FIGHTERS = {
  kora: {
    id: 'kora',
    name: 'KORA',
    title: 'the Ember Knight',
    color: '#ff5a2a',
    dark: '#8f1d0b',
    accent: '#ffb347',
    height: 148,
    width: 54,
    speed: 230,
    lightReach: 92,
    heavyReach: 132,
    special: { kind: 'projectile', name: 'Ember Wave', damage: 14, speed: 520, startup: 0.22, recovery: 0.34, hitstop: 5 },
  },
  vesk: {
    id: 'vesk',
    name: 'VESK',
    title: 'the Storm Rogue',
    color: '#19c8c8',
    dark: '#075e6b',
    accent: '#b8fff2',
    height: 118,
    width: 46,
    speed: 320,
    lightReach: 66,
    heavyReach: 96,
    special: { kind: 'dash', name: 'Storm Dash', damage: 14, speed: 900, startup: 0.12, recovery: 0.28, hitstop: 5 },
  },
};

// Keyboard map: one keyboard, two players. P2 special sits by the arrows.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyK', heavy: 'KeyL', special: 'Slash' },
};
export const KEY_LABELS = {
  p1: ['A/D move', 'W jump', 'S block', 'F light', 'G heavy', 'H special'],
  p2: ['←/→ move', '↑ jump', '↓ block', 'K light', 'L heavy', '/ special'],
};
