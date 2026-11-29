// EMBER CLASH — render: everything the eye sees, painted on one canvas.
// Flat vector art, no assets: a dusk arena at the Cinder Gate, two fighters with
// distinct silhouettes (horned helm + cape + broad sword vs hood + scarf + twin
// daggers), a dense HUD (health, timer, round pips, super meter, combo, damage
// numbers) and the banners that mark a round. Screen shake is deterministic,
// driven by the match clock, so a staged frame always paints the same way.

import { FIELD, KEY_LABELS } from './config.js';
import { attackPhase } from './fighter.js';
import { roundSecondsLeft } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_WINNER = 'winner';

const W = FIELD.width;
const H = FIELD.height;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  function shakeOffset(world) {
    if (!world || world.shake <= 0) return { x: 0, y: 0 };
    const s = world.shake;
    const t = world.time * 47;
    return { x: Math.sin(t * 1.7) * s * 0.6, y: Math.cos(t * 2.3) * s * 0.4 };
  }

  function drawBackground(world) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, '#1b1035');
    sky.addColorStop(0.45, '#57244a');
    sky.addColorStop(0.8, '#b34a2e');
    sky.addColorStop(1, '#e07b35');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FIELD.groundY + 4);
    // Low sun.
    ctx.fillStyle = '#ffcf7d';
    ctx.beginPath();
    ctx.arc(640, 470, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 207, 125, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 470, 92, 0, Math.PI * 2);
    ctx.fill();
    // Far mountains.
    ctx.fillStyle = '#3a1c40';
    mountain(0, 470, [[0, 470], [140, 330], [260, 470], [420, 360], [560, 470], [760, 320], [900, 470], [1080, 350], [1280, 470]]);
    // Near hills.
    ctx.fillStyle = '#2a1430';
    mountain(0, 500, [[0, 500], [180, 410], [360, 500], [620, 420], [860, 500], [1060, 430], [1280, 500]]);
    // The Cinder Gate: a broken stone arch behind the fighters.
    ctx.fillStyle = '#241a2e';
    ctx.fillRect(470, 300, 40, 200);
    ctx.fillRect(770, 300, 40, 200);
    ctx.fillRect(440, 268, 400, 40);
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(500, 300, 280, 10);
    ctx.fillStyle = '#120a1a';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CINDER GATE', 640, 258);
    // Torches.
    drawTorch(150, FIELD.groundY);
    drawTorch(1130, FIELD.groundY);
    drawTorch(330, FIELD.groundY);
    drawTorch(950, FIELD.groundY);
    // Stone floor.
    const floor = ctx.createLinearGradient(0, FIELD.groundY, 0, H);
    floor.addColorStop(0, '#4a3444');
    floor.addColorStop(1, '#241a24');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FIELD.groundY, W, H - FIELD.groundY);
    ctx.strokeStyle = 'rgba(255, 180, 120, 0.18)';
    ctx.lineWidth = 2;
    for (let x = 60; x < W; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 8);
      ctx.lineTo(x - 30, H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.lineTo(W, FIELD.groundY);
    ctx.stroke();
  }

  function mountain(x0, baseY, points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], baseY);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(points[points.length - 1][0], baseY);
    ctx.closePath();
    ctx.fill();
  }

  function drawTorch(x, groundY) {
    const flicker = 6 + Math.sin((worldTime * 9) + x) * 3;
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(x - 4, groundY - 62, 8, 62);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(x, groundY - 96 - flicker);
    ctx.quadraticCurveTo(x + 14, groundY - 70, x, groundY - 58);
    ctx.quadraticCurveTo(x - 14, groundY - 70, x, groundY - 96 - flicker);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x, groundY - 72, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  let worldTime = 0;

  function drawFighter(fighter) {
    const def = fighter.def;
    const f = fighter.facing;
    const bob = fighter.state === 'idle' ? Math.sin(worldTime * 3 + fighter.x) * 2 : 0;
    const x = fighter.x;
    const y = fighter.y - bob;
    const h = def.height;
    const w = def.width;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(f, 1);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, w * 0.7, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (fighter.state === 'ko') {
      drawFallen(fighter, def);
      ctx.restore();
      return;
    }

    const lean = fighter.state === 'hit' ? -0.22 : fighter.state === 'walk' ? 0.08 : 0;
    const crouch = fighter.state === 'block' ? 10 : 0;
    ctx.translate(0, -h + crouch);
    ctx.rotate(lean);
    if (def.id === 'kora') drawKora(fighter, def, h, w);
    else drawVesk(fighter, def, h, w);
    ctx.restore();

    // Blocking guard shimmer.
    if (fighter.state === 'block' || fighter.blocking) {
      ctx.strokeStyle = 'rgba(159, 216, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fighter.x + f * (w / 2 + 8), fighter.y - h / 2, 34, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
    }
  }

  function drawKora(fighter, def, h, w) {
    const phase = attackPhase(fighter);
    const swing = phase === 'active' ? 1 : phase === 'startup' ? 0.25 : phase === 'recovery' ? 0.6 : 0;
    // Cape.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-6, 18);
    ctx.quadraticCurveTo(-w * 0.9, h * 0.45, -w * 0.55, h - 4);
    ctx.lineTo(6, h - 4);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(-14, h - 34, 12, 34);
    ctx.fillRect(4, h - 34, 12, 34);
    // Torso armour.
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 22);
    ctx.lineTo(w / 2, 22);
    ctx.lineTo(w / 2 - 4, h - 32);
    ctx.lineTo(-w / 2 + 4, h - 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-w / 2 + 4, 30, w - 8, 5);
    // Shoulder plates.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(-w / 2 + 2, 26, 11, 0, Math.PI * 2);
    ctx.arc(w / 2 - 2, 26, 11, 0, Math.PI * 2);
    ctx.fill();
    // Head + horned helm.
    ctx.fillStyle = '#e8b98a';
    ctx.fillRect(-11, -2, 22, 20);
    ctx.fillStyle = def.dark;
    ctx.fillRect(-13, -8, 26, 12);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-26, -22);
    ctx.lineTo(-8, -2);
    ctx.closePath();
    ctx.moveTo(13, -6);
    ctx.lineTo(26, -22);
    ctx.lineTo(8, -2);
    ctx.closePath();
    ctx.fill();
    // Broad sword, swung by attack phase.
    const armAngle = phase ? -1.5 + swing * 2.6 : -0.5;
    ctx.save();
    ctx.translate(w / 2 - 2, 34);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-3, 0, 6, 16);
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-6, 16);
    ctx.lineTo(6, 16);
    ctx.lineTo(4, 96);
    ctx.lineTo(0, 106);
    ctx.lineTo(-4, 96);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Front arm.
    ctx.fillStyle = def.color;
    ctx.fillRect(w / 2 - 8, 30, 14, 8);
  }

  function drawVesk(fighter, def, h, w) {
    const phase = attackPhase(fighter);
    const lunge = phase === 'active' ? 16 : phase === 'startup' ? 6 : 0;
    // Scarf, flowing behind.
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-4, 20);
    ctx.quadraticCurveTo(-w * 0.8, 26 + Math.sin(worldTime * 6) * 4, -w * 0.9, 44);
    ctx.lineTo(-2, 40);
    ctx.closePath();
    ctx.fill();
    // Legs, low stance.
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(-13, h - 28, 11, 28);
    ctx.fillRect(3, h - 28, 11, 28);
    // Torso.
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 20);
    ctx.lineTo(w / 2, 20);
    ctx.lineTo(w / 2 - 3, h - 26);
    ctx.lineTo(-w / 2 + 3, h - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-w / 2 + 3, 26, w - 6, 4);
    // Hooded head.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-14, 18);
    ctx.quadraticCurveTo(-16, -14, 0, -14);
    ctx.quadraticCurveTo(16, -14, 14, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0c9a0';
    ctx.fillRect(-8, 0, 16, 12);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-8, 4, 16, 3);
    // Twin daggers, thrusting forward on attack.
    for (const dy of [26, 40]) {
      ctx.save();
      ctx.translate(w / 2 - 2 + lunge, dy);
      ctx.rotate(phase ? -0.15 : 0.15);
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(34, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(-8, -3, 8, 6);
      ctx.restore();
    }
  }

  function drawFallen(fighter, def) {
    // Lying on the ground, weapon dropped beside.
    ctx.fillStyle = def.color;
    ctx.fillRect(-def.height / 2, -14, def.height, 22);
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(-def.height / 2 - 4, -4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✕ ✕', 0, -def.height - 6);
  }

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.sign(p.vx) * 26, p.y);
      ctx.lineTo(p.x - Math.sign(p.vx) * 8, p.y);
      ctx.stroke();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2);
      ctx.fill();
      // Spark cross.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - p.size * 1.6, p.y);
      ctx.lineTo(p.x + p.size * 1.6, p.y);
      ctx.moveTo(p.x, p.y - p.size * 1.6);
      ctx.lineTo(p.x, p.y + p.size * 1.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const n of world.numbers) {
      const alpha = Math.max(0, 1 - n.age / n.life);
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      // Keep floating text on screen even when the hit lands at a wall.
      const nx = Math.max(90, Math.min(W - 90, n.x));
      ctx.strokeText(n.text, nx, n.y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, nx, n.y);
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, width, height, fraction, color, flip) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(x - 3, y - 3, width + 6, height + 6);
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, width, height);
    const fill = Math.max(0, Math.min(1, fraction)) * width;
    ctx.fillStyle = color;
    if (flip) ctx.fillRect(x + width - fill, y, fill, height);
    else ctx.fillRect(x, y, fill, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(x, y, width, 3);
  }

  function drawHud(world) {
    const p1 = world.p1;
    const p2 = world.p2;
    // Health bars.
    bar(40, 26, 480, 26, p1.hp / 100, '#ffcf3d', false);
    bar(760, 26, 480, 26, p2.hp / 100, '#ffcf3d', true);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KORA — Ember Knight', 40, 78);
    ctx.textAlign = 'right';
    ctx.fillText('VESK — Storm Rogue', 1240, 78);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < p1.roundsWon ? '#ffcf3d' : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(56 + i * 26, 96, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < p2.roundsWon ? '#ffcf3d' : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(1224 - i * 26, 96, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(590, 16, 100, 56);
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = world.timer <= 10 && world.phase === 'fight' ? '#ff5a4a' : '#ffffff';
    ctx.fillText(String(roundSecondsLeft(world)), 640, 58);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#ffcf7d';
    ctx.fillText(`ROUND ${world.round}`, 640, 90);
    // Super meters.
    bar(40, 104, 300, 12, p1.meter / 100, '#ff8a3d', false);
    bar(940, 104, 300, 12, p2.meter / 100, '#19c8c8', true);
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(`SUPER ${Math.floor(p1.meter)} — H = ${p1.def.special.name.toUpperCase()}`, 40, 134);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b8fff2';
    ctx.fillText(`${p2.def.special.name.toUpperCase()} = / — SUPER ${Math.floor(p2.meter)}`, 1240, 134);
    // Combo counter.
    if (p1.combo >= 2) {
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${p1.combo} HITS`, 40, 180);
    }
    if (p2.combo >= 2) {
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${p2.combo} HITS`, 1240, 180);
    }
    // Controls reminder, small at the bottom.
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillText('P1  A/D move · W jump · S block · F light · G heavy · H special', 40, 700);
    ctx.textAlign = 'right';
    ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · K light · L heavy · / special', 1240, 700);
  }

  function banner(text, sub, color) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.strokeText(text, 640, 330);
    ctx.fillStyle = color;
    ctx.fillText(text, 640, 330);
    if (sub) {
      ctx.font = 'bold 26px Georgia, serif';
      ctx.lineWidth = 6;
      ctx.strokeText(sub, 640, 380);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(sub, 640, 380);
    }
  }

  function drawTitle(world) {
    drawBackground(world);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);
    // The fighters stand in front of the dimmed arena, below the title text.
    drawFighter(world.p1);
    drawFighter(world.p2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 96px Georgia, serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.strokeText('EMBER CLASH', 640, 210);
    const titleGrad = ctx.createLinearGradient(0, 130, 0, 220);
    titleGrad.addColorStop(0, '#ffb347');
    titleGrad.addColorStop(1, '#ff5a2a');
    ctx.fillStyle = titleGrad;
    ctx.fillText('EMBER CLASH', 640, 210);
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillStyle = '#ffe08a';
    ctx.fillText('Two rivals. One gate. The ember decides.', 640, 258);
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = '#ff8a3d';
    ctx.fillText('KORA, the Ember Knight', 400, 320);
    ctx.fillStyle = '#19c8c8';
    ctx.fillText('VESK, the Storm Rogue', 880, 320);
    ctx.font = '20px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Long reach, heavy sword  ·  vs  ·  Fast daggers, storm dash', 640, 356);
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BEST OF 3  ·  60 SECONDS A ROUND  ·  FIRST TO 2 ROUNDS WINS', 640, 420);
    ctx.font = '18px monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText('P1 — A/D move · W jump · S block · F light · G heavy · H special (Ember Wave)', 640, 470);
    ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · K light · L heavy · / special (Storm Dash)', 640, 498);
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillStyle = Math.sin(worldTime * 4) > 0 ? '#ffcf3d' : '#ffffff';
    ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', 640, 662);
    ctx.font = '16px monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText('An original game for make.fun — Cinder Gate arena, dusk', 640, 694);
  }

  function drawWinner(world, taunt) {
    drawBackground(world);
    const winner = world.winner;
    const loser = winner === world.p1 ? world.p2 : world.p1;
    drawFighter(winner);
    drawFighter(loser);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.strokeText(`${winner.def.name} WINS`, 640, 220);
    ctx.fillStyle = winner.def.accent;
    ctx.fillText(`${winner.def.name} WINS`, 640, 220);
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(taunt, 640, 268);
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#ffcf3d';
    ctx.fillText(`ROUNDS  ${world.p1.roundsWon} — ${world.p2.roundsWon}`, 640, 320);
    ctx.font = '20px monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText('PRESS R FOR A REMATCH', 640, 380);
  }

  function draw(world, screen, taunt) {
    worldTime = world.time;
    ctx.clearRect(0, 0, W, H);
    const off = shakeOffset(world);
    ctx.save();
    ctx.translate(off.x, off.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
      ctx.restore();
      return;
    }
    drawBackground(world);
    drawFighter(world.p2);
    drawFighter(world.p1);
    drawProjectiles(world);
    drawParticles(world);
    drawHud(world);
    if (world.phase === 'intro') {
      banner(`ROUND ${world.round}`, world.phaseTime < 0.55 ? 'READY…' : 'FIGHT!', '#ffcf3d');
    } else if (world.phase === 'roundEnd' && !world.winner) {
      banner('K.O.!', `${world.roundWinner.def.name} takes round ${world.round}`, '#ff5a4a');
    } else if (world.phase === 'matchEnd' || screen === SCREEN_WINNER) {
      drawWinner(world, taunt);
    }
    ctx.restore();
  }

  return { draw };
}
