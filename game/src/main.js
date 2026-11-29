// EMBER CLASH — main: boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is there.
// The match moves between three screens: title, fight, and winner (with a
// rematch key). Sound is a lazy WebAudio synth, started on the first gesture.
//
// ?seed=N fixes the match. ?shot=title|clash|brawl|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, matchOver, resetMatch, stepWorld, winnerTaunt } from './world.js';
import { ACTION_CONFIRM, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_TITLE, SCREEN_WINNER } from './render.js';
import { ensureAudio, playBlock, playHit, playKo, playRoundStart } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, '');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let taunt = '';
  let accumulator = 0;
  let last = performance.now();
  let lastPhase = world.phase;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    ensureAudio();
    resetMatch(world);
    screen = SCREEN_FIGHT;
    taunt = '';
    lastPhase = world.phase;
    playRoundStart();
    announce('Round 1. KORA versus VESK. Fight!');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_WINNER) startMatch();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startMatch();
      announce('Rematch. Round 1.');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) playHit(true);
    else if (events & EVENT_BLOCK) playBlock();
    if (events & EVENT_KO) playKo();
    if (events & EVENT_ROUND_END) {
      if (matchOver(world)) {
        screen = SCREEN_WINNER;
        taunt = winnerTaunt(world);
        announce(`${world.winner.def.name} wins the match. Press R for a rematch.`);
      } else {
        announce(`${world.roundWinner.def.name} takes round ${world.round}.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_FIGHT) {
      while (accumulator >= STEP) {
        const events = stepWorld(world, { p1: input.readPlayer('p1'), p2: input.readPlayer('p2') });
        input.endStep();
        if (world.phase === 'intro' && lastPhase !== 'intro') playRoundStart();
        lastPhase = world.phase;
        handleEvents(events);
        accumulator -= STEP;
        if (screen !== SCREEN_FIGHT) break;
      }
    } else {
      accumulator = 0;
      // The title screen idles the fighters at the gate.
      world.time += STEP;
    }
    renderer.draw(world, screen, taunt);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Ember Clash. KORA versus VESK. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
