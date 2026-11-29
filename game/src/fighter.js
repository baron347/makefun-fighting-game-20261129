// EMBER CLASH — fighter: one duelist's body and state machine.
// A fighter is idle, walking, jumping, attacking, blocking, staggered by a hit,
// or knocked out. Attacks run through startup -> active -> recovery; only the
// active window can land a hit, and the world asks this module for the hitbox.

import { FIELD, FIGHTERS, MAX_HP, MAX_METER, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';

/** A fresh fighter standing on the ground, facing the foe. */
export function createFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    hp: MAX_HP,
    meter: 0,
    roundsWon: 0,
    state: STATE_IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    moveHitLanded: false,
    blocking: false,
    onGround: true,
    combo: 0,
    comboTimer: 0,
    lastDamage: 0,
  };
}

/** Put a fighter back on the ground, unhurt, for a new round. */
export function resetFighterForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = FIELD.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.hp = MAX_HP;
  fighter.meter = Math.min(fighter.meter, MAX_METER);
  fighter.state = STATE_IDLE;
  fighter.stateTime = 0;
  fighter.move = null;
  fighter.moveTime = 0;
  fighter.moveHitLanded = false;
  fighter.blocking = false;
  fighter.onGround = true;
  fighter.combo = 0;
  fighter.comboTimer = 0;
}

/** The move table for a fighter: light/heavy reach comes from the fighter, the rest is shared. */
export function moveDef(fighter, kind) {
  const base = MOVES[kind];
  const reach = kind === 'light' ? fighter.def.lightReach : fighter.def.heavyReach;
  return { ...base, reach, kind };
}

/** Start an attack if the fighter is free to act; returns true when it started. */
export function startAttack(fighter, kind) {
  if (fighter.state === STATE_KO || fighter.state === STATE_HIT) return false;
  if (fighter.state === STATE_ATTACK) return false;
  if (!fighter.onGround) return false;
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.move = moveDef(fighter, kind);
  fighter.moveTime = 0;
  fighter.moveHitLanded = false;
  fighter.vx = 0;
  return true;
}

/** Start the fighter's special if it can afford the meter; returns true when it started. */
export function startSpecial(fighter) {
  if (fighter.state === STATE_KO || fighter.state === STATE_HIT) return false;
  if (fighter.state === STATE_ATTACK) return false;
  if (!fighter.onGround) return false;
  if (fighter.meter < 25) return false;
  fighter.meter -= 25;
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.move = { kind: 'special', startup: fighter.def.special.startup, active: 0.06, recovery: fighter.def.special.recovery, reach: 0, damage: fighter.def.special.damage, knockback: 260, hitstun: 0.5, blockstun: 0.22, hitstop: fighter.def.special.hitstop, meter: 0 };
  fighter.moveTime = 0;
  fighter.moveHitLanded = false;
  fighter.vx = 0;
  return true;
}

/** The attack's current phase: 'startup' | 'active' | 'recovery' | null. */
export function attackPhase(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.move) return null;
  const m = fighter.move;
  if (fighter.moveTime < m.startup) return 'startup';
  if (fighter.moveTime < m.startup + m.active) return 'active';
  if (fighter.moveTime < m.startup + m.active + m.recovery) return 'recovery';
  return null;
}

/** The strike hitbox while the attack is active, or null. Faces the fighter's direction. */
export function attackHitbox(fighter) {
  if (attackPhase(fighter) !== 'active' || !fighter.move) return null;
  const m = fighter.move;
  const half = fighter.def.width / 2;
  const x0 = fighter.facing > 0 ? fighter.x + half : fighter.x - half - m.reach;
  return { x: x0, y: fighter.y - fighter.def.height - 6, width: m.reach, height: 96 };
}

/** The fighter's body box, for being hit. */
export function bodyBox(fighter) {
  return {
    x: fighter.x - fighter.def.width / 2,
    y: fighter.y - fighter.def.height,
    width: fighter.def.width,
    height: fighter.def.height,
  };
}

/** Apply a landed hit: damage, knockback, hitstun, meter for the attacker. */
export function takeHit(fighter, damage, knockback, hitstun, fromX) {
  fighter.hp = Math.max(0, fighter.hp - damage);
  fighter.state = STATE_HIT;
  fighter.stateTime = 0;
  fighter.move = null;
  fighter.vx = fighter.x < fromX ? -knockback : knockback;
  fighter.lastDamage = damage;
  fighter.combo = 0;
  fighter.comboTimer = 0;
  fighter.hitstunLeft = hitstun;
  if (fighter.hp <= 0) {
    fighter.state = STATE_KO;
    fighter.stateTime = 0;
    fighter.vx = fighter.x < fromX ? -140 : 140;
  }
}

/** A blocked hit: chip damage only, brief blockstun, no knockdown. */
export function takeBlock(fighter, chip, blockstun, fromX) {
  fighter.hp = Math.max(0, fighter.hp - chip);
  fighter.state = STATE_BLOCK;
  fighter.stateTime = 0;
  fighter.blockstunLeft = blockstun;
  fighter.vx = fighter.x < fromX ? -40 : 40;
  fighter.lastDamage = chip;
}

/** Advance the fighter's timers by dt; returns true when an attack just finished. */
export function advanceFighter(fighter, dt) {
  fighter.stateTime += dt;
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) fighter.combo = 0;
  }
  if (fighter.state === STATE_ATTACK && fighter.move) {
    fighter.moveTime += dt;
    const m = fighter.move;
    if (fighter.moveTime >= m.startup + m.active + m.recovery) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.move = null;
      return true;
    }
  }
  if (fighter.state === STATE_HIT) {
    fighter.hitstunLeft -= dt;
    if (fighter.hitstunLeft <= 0 && fighter.hp > 0) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
    }
  }
  if (fighter.state === STATE_BLOCK && fighter.blockstunLeft !== undefined) {
    fighter.blockstunLeft -= dt;
    if (fighter.blockstunLeft <= 0) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.blockstunLeft = undefined;
    }
  }
  return false;
}
