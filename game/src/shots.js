// Screenshot scenes behind ?shot=cover|action|start|end. Each scene plays the real
// rules forward from a fresh world with a simple pilot: it aims at the nearest enemy,
// keeps its distance from the swarm, and detours for power-ups when the way is safe.
// The end scene pilots well for a few seconds, then stops answering the controls, so
// the game over frame is a real defeat with a real final score. Same seed, same frame.

import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_SIM_SECONDS = 150;

function nearestEnemy(state) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    const dx = enemy.x - state.player.x;
    const dy = enemy.y - state.player.y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = enemy;
    }
  }
  return best;
}

function nearestPowerup(state) {
  let best = null;
  let bestDist = Infinity;
  for (const powerup of state.powerups) {
    const dx = powerup.x - state.player.x;
    const dy = powerup.y - state.player.y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = powerup;
    }
  }
  return best;
}

/** One frame of pilot input: flee the swarm, favour power-ups, aim and fire. */
function pilotInput(state, chasePowerups, fireRange) {
  const player = state.player;
  let moveX = 0;
  let moveY = 0;
  for (const enemy of state.enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const danger = enemy.kind === 'charger' && enemy.dashing > 0 ? 240 : 170;
    if (dist < danger) {
      const weight = (danger - dist) / danger;
      moveX += (dx / dist) * weight * 2.2;
      moveY += (dy / dist) * weight * 2.2;
    }
  }
  const powerup = nearestPowerup(state);
  const threat = nearestEnemy(state);
  const threatDist = threat ? Math.hypot(threat.x - player.x, threat.y - player.y) : Infinity;
  if (powerup && (chasePowerups || threatDist > 150)) {
    moveX += (powerup.x - player.x) / 120;
    moveY += (powerup.y - player.y) / 120;
  }
  // Drift back toward the middle so the pilot never pins itself in a corner, and
  // steer firmly away from the walls so the ship stays fully in frame.
  moveX += (FIELD.width / 2 - player.x) / 900;
  moveY += (FIELD.height / 2 - player.y) / 900;
  if (player.x < 150) moveX += (150 - player.x) / 55;
  if (player.x > FIELD.width - 150) moveX -= (player.x - (FIELD.width - 150)) / 55;
  if (player.y < 150) moveY += (150 - player.y) / 55;
  if (player.y > FIELD.height - 130) moveY -= (player.y - (FIELD.height - 130)) / 55;
  const aim = threat
    ? { x: threat.x + threat.vx * 0.12, y: threat.y + threat.vy * 0.12 }
    : { x: player.x, y: player.y - 100 };
  const inRange = threat !== null && (fireRange === undefined || threatDist <= fireRange);
  return { moveX, moveY, aimX: aim.x, aimY: aim.y, firing: inRange };
}

function idleInput(state) {
  return {
    moveX: 0,
    moveY: 0,
    aimX: state.player.x,
    aimY: state.player.y - 100,
    firing: false,
  };
}

function simulate(world, ready, chasePowerups, fireRange) {
  const limit = MAX_SIM_SECONDS / STEP;
  for (let i = 0; i < limit; i += 1) {
    world.step(STEP, pilotInput(world.state, chasePowerups, fireRange));
    if (world.state.over) break;
    if (ready(world.state)) return;
  }
}

/**
 * Set the world to the named scene and return the screen to draw over it plus the best
 * score to show. Unknown names fall back to the start scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    for (let i = 0; i < 3.2 / STEP; i += 1) world.stepAttract(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    simulate(world, (state) => state.time > 9 && state.score > 0, false);
    for (let i = 0; i < MAX_SIM_SECONDS / STEP && !world.state.over; i += 1) {
      world.step(STEP, idleInput(world.state));
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'action') {
    simulate(world, (state) => state.wave >= 2
      && (state.player.shield || state.player.rapidTimer > 0)
      && state.enemies.length >= 6
      && state.bannerTimer <= 0, true);
    for (let i = 0; i < 0.25 / STEP; i += 1) world.step(STEP, pilotInput(world.state, true));
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // cover: deep into wave 3, a full swarm on screen, bullets and sparks flying,
  // and the ship well inside the arena. The pilot holds fire beyond mid-range
  // here so the swarm visibly gathers before the frame is taken.
  simulate(world, (state) => state.wave >= 3
    && state.enemies.length >= 8
    && state.bullets.length >= 4
    && state.particles.length >= 6
    && state.score > 0
    && state.bannerTimer <= 0
    && state.waveState === 'fighting'
    && state.player.x > 120 && state.player.x < FIELD.width - 120
    && state.player.y > 130 && state.player.y < FIELD.height - 110, false, 430);
  return { screen: SCREEN_PLAY, best: 0 };
}
