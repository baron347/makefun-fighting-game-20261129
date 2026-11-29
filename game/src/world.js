// EMBER CLASH — world: the match itself. Two fighters, a 60-second clock, best
// of 3 rounds, projectiles, sparks, damage numbers, hitstop freeze frames and
// screen shake. The world is pure simulation: given the same seed and the same
// inputs it always plays the same way, which is what the screenshot scenes rely on.

import { CHIP_DAMAGE, FIELD, GRAVITY, JUMP_SPEED, MAX_HP, MAX_METER, ROUNDS_TO_WIN, ROUND_TIME, STEP, WALK_SPEED } from './config.js';
import { advanceFighter, attackHitbox, attackPhase, bodyBox, createFighter, resetFighterForRound, startAttack, startSpecial, STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_IDLE, STATE_JUMP, STATE_KO, STATE_WALK, takeBlock, takeHit } from './fighter.js';
import { randomInt } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;

const ROUND_INTRO = 1.1;
const KO_SLOWMO = 1.4;

/** A fresh match: KORA on the left, VESK on the right, round 1 about to begin. */
export function createWorld(rng) {
  const world = {
    rng,
    p1: createFighter('kora', 420, 1),
    p2: createFighter('vesk', 860, -1),
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseTime: 0,
    projectiles: [],
    particles: [],
    numbers: [],
    hitstop: 0,
    shake: 0,
    winner: null,
    roundWinner: null,
    time: 0,
    lastEvents: 0,
  };
  return world;
}

export function resetMatch(world) {
  world.p1.roundsWon = 0;
  world.p2.roundsWon = 0;
  world.round = 1;
  world.winner = null;
  startRound(world);
}

function startRound(world) {
  resetFighterForRound(world.p1, 420, 1);
  resetFighterForRound(world.p2, 860, -1);
  world.timer = ROUND_TIME;
  world.phase = 'intro';
  world.phaseTime = 0;
  world.projectiles = [];
  world.particles = [];
  world.numbers = [];
  world.hitstop = 0;
  world.shake = 0;
  world.roundWinner = null;
}

function spawnSparks(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 120,
      life: 0.35 + world.rng() * 0.3,
      age: 0,
      size: 2 + world.rng() * 4,
      color,
    });
  }
}

function spawnNumber(world, x, y, text, color) {
  world.numbers.push({ x, y, text, color, age: 0, life: 0.9 });
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function resolveHit(world, attacker, defender, move) {
  const blocked = defender.state === STATE_BLOCK || (defender.blocking && defender.onGround && defender.state !== STATE_HIT && defender.state !== STATE_KO);
  const midX = (attacker.x + defender.x) / 2;
  const midY = defender.y - defender.def.height * 0.6;
  if (blocked) {
    takeBlock(defender, CHIP_DAMAGE, move.blockstun, attacker.x);
    spawnSparks(world, midX, midY, '#9fd8ff', 6, 260);
    spawnNumber(world, defender.x, defender.y - defender.def.height - 18, 'BLOCK', '#9fd8ff');
    world.shake = Math.max(world.shake, 3);
    return EVENT_BLOCK;
  }
  takeHit(defender, move.damage, move.knockback, move.hitstun, attacker.x);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter);
  attacker.combo += 1;
  attacker.comboTimer = 1.6;
  spawnSparks(world, midX, midY, attacker.def.accent, 14, 420);
  spawnSparks(world, midX, midY, '#ffffff', 6, 300);
  spawnNumber(world, defender.x, defender.y - defender.def.height - 18, String(move.damage), attacker.def.accent);
  if (attacker.combo >= 2) {
    // The combo label sits left of the damage number so the two never stack.
    spawnNumber(world, defender.x - 70, defender.y - defender.def.height - 44, `${attacker.combo} HITS`, '#ffffff');
  }
  world.hitstop = move.hitstop / 60;
  world.shake = Math.max(world.shake, move.damage >= 12 ? 9 : 5);
  return defender.hp <= 0 ? EVENT_HIT | EVENT_KO : EVENT_HIT;
}

function fireSpecial(world, fighter) {
  const def = fighter.def.special;
  if (def.kind === 'projectile') {
    world.projectiles.push({
      x: fighter.x + fighter.facing * (fighter.def.width / 2 + 12),
      y: fighter.y - fighter.def.height * 0.62,
      vx: fighter.facing * def.speed,
      damage: def.damage,
      owner: fighter,
      color: fighter.def.accent,
      life: 1.6,
    });
    spawnSparks(world, fighter.x + fighter.facing * 50, fighter.y - 90, def.color ?? fighter.def.accent, 8, 260);
  } else {
    // Storm Dash: a fast forward strike that carries the rogue through the foe.
    fighter.vx = fighter.facing * def.speed;
    fighter.dashTime = 0.22;
    fighter.dashHitDone = false;
    spawnSparks(world, fighter.x, fighter.y - 60, fighter.def.accent, 10, 300);
  }
  return EVENT_SPECIAL;
}

function steerFighter(world, fighter, foe, input) {
  if (fighter.state === STATE_KO || fighter.state === STATE_HIT) return;
  if (fighter.state === STATE_ATTACK) return;
  const face = foe.x >= fighter.x ? 1 : -1;
  fighter.facing = face;
  fighter.blocking = false;
  if (fighter.state === STATE_BLOCK && fighter.blockstunLeft !== undefined && fighter.blockstunLeft > 0) {
    // Blockstun holds the fighter: no steering until it wears off.
    return;
  }
  if (input.block && fighter.onGround) {
    fighter.state = STATE_BLOCK;
    fighter.blocking = true;
    fighter.vx = 0;
    return;
  }
  if (fighter.state === STATE_BLOCK) {
    fighter.state = STATE_IDLE;
    fighter.stateTime = 0;
  }
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const speed = fighter.def.speed || WALK_SPEED;
  if (dir !== 0 && fighter.onGround) {
    fighter.vx = dir * speed;
    if (fighter.state !== STATE_JUMP) {
      fighter.state = STATE_WALK;
    }
  } else if (fighter.onGround) {
    fighter.vx = 0;
    if (fighter.state === STATE_WALK || fighter.state === STATE_IDLE) fighter.state = STATE_IDLE;
  }
  if (input.jump && fighter.onGround) {
    fighter.vy = -JUMP_SPEED;
    fighter.onGround = false;
    fighter.state = STATE_JUMP;
  }
  if (input.light) startAttack(fighter, 'light');
  else if (input.heavy) startAttack(fighter, 'heavy');
  else if (input.special && fighter.meter >= 25) {
    // The special itself fires once, when its active window opens in stepWorld.
    startSpecial(fighter);
  }
}

function integrateFighter(fighter, dt) {
  if (!fighter.onGround) {
    fighter.vy += GRAVITY * dt;
  }
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  if (fighter.y >= FIELD.groundY) {
    fighter.y = FIELD.groundY;
    fighter.vy = 0;
    if (!fighter.onGround) {
      fighter.onGround = true;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateTime = 0;
      }
    }
  }
  const half = fighter.def.width / 2 + 8;
  fighter.x = Math.max(half, Math.min(FIELD.width - half, fighter.x));
  // Fighters cannot walk through each other.
  if (fighter.dashTime !== undefined && fighter.dashTime > 0) {
    fighter.dashTime -= dt;
    if (fighter.dashTime <= 0) fighter.vx = 0;
  }
}

function pushApart(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 + 4;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.y > FIELD.groundY - 10 && b.y > FIELD.groundY - 10) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}

function endRound(world, winner) {
  world.roundWinner = winner;
  winner.roundsWon += 1;
  world.phase = 'roundEnd';
  world.phaseTime = 0;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    world.winner = winner;
    world.phase = 'matchEnd';
  }
}

/** Advance the match one fixed step. `inputs` is { p1, p2 } from input.readPlayer. Returns an event mask. */
export function stepWorld(world, inputs, dt = STEP) {
  world.time += dt;
  let events = 0;
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return 0;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);

  if (world.phase === 'intro') {
    world.phaseTime += dt;
    if (world.phaseTime >= ROUND_INTRO) {
      world.phase = 'fight';
      world.phaseTime = 0;
    }
    return 0;
  }
  if (world.phase === 'roundEnd' || world.phase === 'matchEnd') {
    world.phaseTime += dt;
    // The loser lies down; the winner idles. After a pause, the next round begins.
    if (world.phase === 'roundEnd' && world.phaseTime >= 2.2) {
      world.round += 1;
      startRound(world);
    }
    updateParticles(world, dt);
    return 0;
  }

  // Fight phase.
  world.timer -= dt;
  steerFighter(world, world.p1, world.p2, inputs.p1);
  steerFighter(world, world.p2, world.p1, inputs.p2);

  for (const fighter of [world.p1, world.p2]) {
    const wasAttack = fighter.state === STATE_ATTACK;
    const finished = advanceFighter(fighter, dt);
    if (wasAttack && fighter.move && attackPhase(fighter) === 'active') {
      // Specials fire once, at the start of their active window.
      if (fighter.move.kind === 'special' && !fighter.moveHitLanded) {
        fighter.moveHitLanded = true;
        events |= fireSpecial(world, fighter);
      }
    }
    void finished;
  }

  integrateFighter(world.p1, dt);
  integrateFighter(world.p2, dt);
  pushApart(world.p1, world.p2);

  // Melee hits.
  for (const [attacker, defender] of [[world.p1, world.p2], [world.p2, world.p1]]) {
    if (attackPhase(attacker) !== 'active' || attacker.moveHitLanded) continue;
    const box = attackHitbox(attacker);
    if (!box) continue;
    if (boxesOverlap(box, bodyBox(defender))) {
      attacker.moveHitLanded = true;
      events |= resolveHit(world, attacker, defender, attacker.move);
    }
  }

  // Dash strike hits.
  for (const [attacker, defender] of [[world.p1, world.p2], [world.p2, world.p1]]) {
    if (attacker.dashTime > 0 && !attacker.dashHitDone && boxesOverlap(bodyBox(attacker), bodyBox(defender))) {
      attacker.dashHitDone = true;
      events |= resolveHit(world, attacker, defender, { damage: attacker.def.special.damage, knockback: 260, hitstun: 0.5, blockstun: 0.22, hitstop: 5, meter: 0 });
    }
  }

  // Projectiles.
  for (const proj of world.projectiles) {
    proj.x += proj.vx * dt;
    proj.life -= dt;
    const target = proj.owner === world.p1 ? world.p2 : world.p1;
    if (proj.life > 0 && boxesOverlap({ x: proj.x - 14, y: proj.y - 14, width: 28, height: 28 }, bodyBox(target))) {
      proj.life = 0;
      events |= resolveHit(world, proj.owner, target, { damage: proj.damage, knockback: 200, hitstun: 0.42, blockstun: 0.2, hitstop: 5, meter: 10 });
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < FIELD.width + 40);

  updateParticles(world, dt);

  // Round end: KO or time.
  const ko1 = world.p1.hp <= 0;
  const ko2 = world.p2.hp <= 0;
  if (ko1 || ko2) {
    const winner = ko1 && ko2 ? (world.p1.hp >= world.p2.hp ? world.p1 : world.p2) : ko1 ? world.p2 : world.p1;
    events |= EVENT_KO;
    endRound(world, winner);
    events |= EVENT_ROUND_END;
    if (world.phase === 'matchEnd') events |= EVENT_MATCH_END;
  } else if (world.timer <= 0) {
    world.timer = 0;
    const winner = world.p1.hp >= world.p2.hp ? world.p1 : world.p2;
    endRound(world, winner);
    events |= EVENT_ROUND_END;
    if (world.phase === 'matchEnd') events |= EVENT_MATCH_END;
  }
  world.lastEvents = events;
  return events;
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  for (const n of world.numbers) {
    n.age += dt;
    n.y -= 42 * dt;
  }
  world.numbers = world.numbers.filter((n) => n.age < n.life);
}

/** Seconds left on the round clock, whole seconds. */
export function roundSecondsLeft(world) {
  return Math.max(0, Math.ceil(world.timer));
}

/** The match is over and a winner stands. */
export function matchOver(world) {
  return world.phase === 'matchEnd';
}

/** Random taunt for the winner screen, seeded. */
export function winnerTaunt(world) {
  const lines = [
    'The Cinder Gate has its champion.',
    'Ember fades. Storm breaks. One stands.',
    'The crowd roars for the victor.',
  ];
  return lines[randomInt(world.rng, 0, lines.length - 1)];
}
