// EMBER CLASH — shots: the four staged screenshot scenes. Each one plays the
// real rules forward from a fresh world with a fixed seed, steered by a simple
// autopilot (close the distance, strike in range, block a telegraphed attack,
// spend meter on a special), so the frame is what a short real match looks like
// and the same seed always gives the same frame.
//
// - title: the title screen, both fighters idle at the gate.
// - clash (the cover): mid-fight, both fighters hurt, frozen on the exact frame
//   a hit lands — sparks flying, damage number up, health bars depleted.
// - brawl: a few seconds in, both fighters trading blows at mid-range.
// - ko: a round that ends with a winner — the loser down, the K.O. banner up.

import { STEP } from './config.js';
import { EVENT_BLOCK, EVENT_HIT, EVENT_ROUND_END, stepWorld } from './world.js';
import { SCREEN_FIGHT, SCREEN_TITLE } from './render.js';

const EMPTY_INPUT = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false };

/** A simple fighting autopilot: chase the foe, strike in range, block sometimes. */
function autopilotInput(world, fighter, foe, aggression) {
  const rng = world.rng;
  const input = { ...EMPTY_INPUT };
  const distance = Math.abs(foe.x - fighter.x);
  const reach = fighter.def.lightReach + 14;
  const foeAttacking = foe.state === 'attack';

  if (foeAttacking && distance < 170 && rng() < 0.35 * aggression) {
    input.block = true;
    return input;
  }
  if (distance > reach) {
    if (foe.x > fighter.x) input.right = true;
    else input.left = true;
    if (rng() < 0.02) input.jump = true;
    return input;
  }
  // In range: strike, with a seeded cadence so the two fighters do not mirror.
  const roll = rng();
  if (roll < 0.45 * aggression) input.light = true;
  else if (roll < 0.55 * aggression) input.heavy = true;
  else if (fighter.meter >= 25 && roll < 0.68 * aggression) input.special = true;
  else if (roll < 0.72) input.block = true;
  return input;
}

/** Step the world with both autopilots until `stop` says so; returns the events of the last step. */
function simulate(world, stop, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  let events = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    const in1 = autopilotInput(world, world.p1, world.p2, 1);
    const in2 = autopilotInput(world, world.p2, world.p1, 1);
    events = stepWorld(world, { p1: in1, p2: in2 });
    if (stop(world, events)) break;
  }
  return events;
}

function stageClash(world) {
  // Freeze on a CLEAN hit that lands well into the fight, with both fighters hurt.
  simulate(world, (w, events) => {
    if (!(events & EVENT_HIT)) return false;
    if (events & EVENT_BLOCK) return false;
    if (w.time < 8) return false;
    if (w.p1.hp <= 92 && w.p2.hp <= 92) return true;
    return w.time > 40;
  }, 55);
  return { screen: SCREEN_FIGHT };
}

function stageBrawl(world) {
  simulate(world, (w) => w.time >= 7 && w.phase === 'fight', 12);
  return { screen: SCREEN_FIGHT };
}

function stageKo(world) {
  // VESK stands passive but drifts back toward the middle of the stage, so the
  // knockout lands in frame instead of against a wall; stop the moment the round ends.
  const maxSteps = Math.floor(58 / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    const in1 = autopilotInput(world, world.p1, world.p2, 1);
    const in2 = { ...EMPTY_INPUT };
    if (world.p2.x > 760) in2.left = true;
    else if (world.p2.x < 520) in2.right = true;
    const events = stepWorld(world, { p1: in1, p2: in2 });
    if (events & EVENT_ROUND_END) break;
  }
  return { screen: SCREEN_FIGHT };
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.time = 0;
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'clash') return stageClash(world);
  if (name === 'brawl') return stageBrawl(world);
  if (name === 'ko') return stageKo(world);
  return stageClash(world);
}
