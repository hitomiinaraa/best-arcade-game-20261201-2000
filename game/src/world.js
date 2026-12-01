// Prism Warden rules and state, with no drawing and no browser in it. The warden ship
// defends a neon arena: enemies stream in from the edges in waves, the gun answers the
// aim, chained kills raise a score multiplier, close kills pay a risk bonus, and dropped
// power-ups turn a wave around. step() advances one fixed step and reports what happened
// as EVENT_* flags so the caller can play sounds and announce changes.

import { COMBO, ENEMIES, FIELD, GUN, PLAYER, POWERUP, WAVE } from './config.js';
import { randomRange } from './random.js';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_HIT = 4;
export const EVENT_SHIELD = 8;
export const EVENT_POWERUP = 16;
export const EVENT_NOVA = 32;
export const EVENT_WAVE_CLEAR = 64;
export const EVENT_OVER = 128;

const POWERUP_KINDS = ['rapid', 'shield', 'nova', 'rapid', 'shield', 'life'];
const MAX_PARTICLES = 420;

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, invuln: 0, shield: false, rapidTimer: 0, fireTimer: 0,
  };
  const state = {
    player,
    enemies: [],
    bullets: [],
    particles: [],
    powerups: [],
    floaters: [],
    score: 0,
    lives: PLAYER.startLives,
    wave: 1,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    spawnQueue: 0,
    spawnedThisWave: 0,
    quotaThisWave: 0,
    spawnTimer: 0,
    waveState: 'fighting',
    bannerTimer: 0,
    clearTimer: 0,
    lastBonus: 0,
    shake: 0,
    flash: 0,
    time: 0,
    over: false,
    attractTimer: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invuln = 0;
    player.shield = false;
    player.rapidTimer = 0;
    player.fireTimer = 0;
    state.enemies.length = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    state.powerups.length = 0;
    state.floaters.length = 0;
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.kills = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.shake = 0;
    state.flash = 0;
    state.time = 0;
    state.over = false;
    startWave(1);
  }

  function startWave(wave) {
    state.wave = wave;
    state.quotaThisWave = WAVE.baseQuota + WAVE.quotaPerWave * wave;
    state.spawnQueue = state.quotaThisWave;
    state.spawnedThisWave = 0;
    state.spawnTimer = WAVE.firstSpawnDelay;
    state.waveState = 'fighting';
    state.bannerTimer = WAVE.bannerSeconds;
    state.clearTimer = 0;
  }

  function pickEnemyKind() {
    const roll = random();
    if (state.wave >= 3 && roll < 0.07) return 'brute';
    if (state.wave >= 2 && roll < 0.3) return 'charger';
    if (roll < 0.55) return 'weaver';
    return 'drifter';
  }

  function spawnEnemy(kind) {
    const spec = ENEMIES[kind];
    const edge = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = randomRange(random, 0, FIELD.width); y = -spec.radius - 6; }
    else if (edge === 1) { x = randomRange(random, 0, FIELD.width); y = FIELD.height + spec.radius + 6; }
    else if (edge === 2) { x = -spec.radius - 6; y = randomRange(random, 0, FIELD.height); }
    else { x = FIELD.width + spec.radius + 6; y = randomRange(random, 0, FIELD.height); }
    const hpScale = kind === 'brute' ? state.wave - 1 : Math.floor((state.wave - 1) / 4);
    state.enemies.push({
      kind, x, y, vx: 0, vy: 0,
      radius: spec.radius,
      hp: spec.hp + hpScale,
      maxHp: spec.hp + hpScale,
      speed: spec.speed + state.wave * 3.5 + randomRange(random, -8, 10),
      points: spec.points,
      age: 0,
      phase: randomRange(random, 0, Math.PI * 2),
      dashTimer: randomRange(random, 0.6, 1.4),
      dashing: 0,
      flash: 0,
    });
    state.spawnedThisWave += 1;
  }

  function burst(x, y, colour, count, speed, life) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= MAX_PARTICLES) state.particles.shift();
      const angle = randomRange(random, 0, Math.PI * 2);
      const velocity = speed * randomRange(random, 0.25, 1);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: life * randomRange(random, 0.5, 1),
        maxLife: life,
        size: randomRange(random, 1.6, 3.6),
        colour,
      });
    }
  }

  function addFloater(x, y, text, colour, size) {
    state.floaters.push({ x, y, text, colour, size, life: 0.95, maxLife: 0.95 });
  }

  function dropPowerup(x, y, force) {
    if (!force && random() >= POWERUP.dropChance) return;
    const kind = POWERUP_KINDS[Math.floor(random() * POWERUP_KINDS.length)];
    const angle = randomRange(random, 0, Math.PI * 2);
    state.powerups.push({
      kind, x, y,
      vx: Math.cos(angle) * POWERUP.driftSpeed,
      vy: Math.sin(angle) * POWERUP.driftSpeed,
      age: 0,
    });
  }

  function killEnemy(enemy, byNova) {
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.windowSeconds;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.killsPerStep));
    let gained = Math.round(enemy.points * state.multiplier * (byNova ? 0.5 : 1));
    const close = distanceSq(enemy.x, enemy.y, player.x, player.y) <= COMBO.closeRange * COMBO.closeRange;
    if (close && !byNova) {
      gained += COMBO.closeBonus * state.multiplier;
      addFloater(enemy.x, enemy.y - 18, `CLOSE +${gained}`, '#ffe14d', 17);
    } else {
      addFloater(enemy.x, enemy.y - 14, `+${gained}`, '#cfe6ff', 15);
    }
    state.score += gained;
    burst(enemy.x, enemy.y, '#ffffff', enemy.kind === 'brute' ? 34 : 13, 210, 0.55);
    dropPowerup(enemy.x, enemy.y, enemy.kind === 'brute');
  }

  function applyPowerup(kind) {
    if (kind === 'rapid') {
      player.rapidTimer = GUN.rapidSeconds;
      addFloater(player.x, player.y - 30, 'RAPID FIRE', '#ffe14d', 19);
    } else if (kind === 'shield') {
      player.shield = true;
      addFloater(player.x, player.y - 30, 'SHIELD UP', '#4dff9d', 19);
    } else if (kind === 'life') {
      state.lives = Math.min(PLAYER.maxLives, state.lives + 1);
      addFloater(player.x, player.y - 30, 'EXTRA LIFE', '#6dff6d', 19);
    } else {
      addFloater(player.x, player.y - 30, 'NOVA', '#ff7ad9', 21);
    }
    burst(player.x, player.y, '#ffffff', 16, 150, 0.5);
  }

  function detonateNova() {
    for (const enemy of state.enemies) killEnemy(enemy, true);
    state.enemies.length = 0;
    state.shake = Math.max(state.shake, 10);
    burst(player.x, player.y, '#ff7ad9', 46, 340, 0.7);
  }

  function hurtPlayer(events) {
    if (player.invuln > 0 || state.over) return events;
    if (player.shield) {
      player.shield = false;
      player.invuln = PLAYER.shieldInvulnerableSeconds;
      addFloater(player.x, player.y - 30, 'SHIELD DOWN', '#4dff9d', 18);
      burst(player.x, player.y, '#4dff9d', 20, 190, 0.5);
      return events | EVENT_SHIELD;
    }
    state.lives -= 1;
    player.invuln = PLAYER.invulnerableSeconds;
    state.combo = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    state.shake = 15;
    state.flash = 0.4;
    burst(player.x, player.y, '#57f7ff', 26, 240, 0.65);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  function fireBullet(events) {
    const interval = player.rapidTimer > 0 ? GUN.rapidFireInterval : GUN.fireInterval;
    if (player.fireTimer > 0) return events;
    player.fireTimer = interval;
    const muzzleX = player.x + Math.cos(player.angle) * (PLAYER.radius + 4);
    const muzzleY = player.y + Math.sin(player.angle) * (PLAYER.radius + 4);
    state.bullets.push({
      x: muzzleX, y: muzzleY,
      vx: Math.cos(player.angle) * GUN.bulletSpeed,
      vy: Math.sin(player.angle) * GUN.bulletSpeed,
      life: GUN.bulletLife,
    });
    burst(muzzleX, muzzleY, '#8ffcff', 2, 70, 0.16);
    return events | EVENT_SHOOT;
  }

  function movePlayer(dt, input) {
    const length = Math.hypot(input.moveX, input.moveY);
    const scale = length > 1 ? 1 / length : 1;
    player.vx = input.moveX * scale * PLAYER.speed;
    player.vy = input.moveY * scale * PLAYER.speed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x));
    // The HUD bar owns the top strip: the ship never slides underneath it.
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(74, player.y));
    const aimDx = input.aimX - player.x;
    const aimDy = input.aimY - player.y;
    if (aimDx * aimDx + aimDy * aimDy > 4) player.angle = Math.atan2(aimDy, aimDx);
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (player.rapidTimer > 0) player.rapidTimer = Math.max(0, player.rapidTimer - dt);
    if (player.fireTimer > 0) player.fireTimer = Math.max(0, player.fireTimer - dt);
  }

  function moveEnemy(enemy, dt) {
    enemy.age += dt;
    if (enemy.flash > 0) enemy.flash = Math.max(0, enemy.flash - dt);
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    if (enemy.kind === 'weaver') {
      const sway = Math.sin(enemy.age * 3.4 + enemy.phase) * 0.85;
      enemy.vx = (ux + -uy * sway) * enemy.speed;
      enemy.vy = (uy + ux * sway) * enemy.speed;
    } else if (enemy.kind === 'charger') {
      if (enemy.dashing > 0) {
        enemy.dashing -= dt;
      } else {
        enemy.vx = ux * enemy.speed;
        enemy.vy = uy * enemy.speed;
        enemy.dashTimer -= dt;
        if (dist < 270 && enemy.dashTimer <= 0) {
          enemy.dashing = 0.42;
          enemy.dashTimer = randomRange(random, 1.5, 2.3);
          enemy.vx = ux * enemy.speed * 3.4;
          enemy.vy = uy * enemy.speed * 3.4;
        }
      }
    } else {
      enemy.vx = ux * enemy.speed;
      enemy.vy = uy * enemy.speed;
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const particle = state.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.92;
      particle.vy *= 0.92;
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const floater = state.floaters[i];
      floater.life -= dt;
      floater.y -= 34 * dt;
      if (floater.life <= 0) state.floaters.splice(i, 1);
    }
  }

  function updatePowerups(dt, events) {
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const powerup = state.powerups[i];
      powerup.age += dt;
      powerup.x += powerup.vx * dt;
      powerup.y += powerup.vy * dt;
      if (powerup.x < POWERUP.radius || powerup.x > FIELD.width - POWERUP.radius) powerup.vx *= -1;
      if (powerup.y < POWERUP.radius || powerup.y > FIELD.height - POWERUP.radius) powerup.vy *= -1;
      powerup.x = Math.min(FIELD.width - POWERUP.radius, Math.max(POWERUP.radius, powerup.x));
      powerup.y = Math.min(FIELD.height - POWERUP.radius, Math.max(POWERUP.radius, powerup.y));
      if (powerup.age > POWERUP.lifeSeconds) {
        state.powerups.splice(i, 1);
        continue;
      }
      const reach = PLAYER.radius + POWERUP.radius + 4;
      if (distanceSq(powerup.x, powerup.y, player.x, player.y) <= reach * reach) {
        state.powerups.splice(i, 1);
        applyPowerup(powerup.kind);
        events |= EVENT_POWERUP;
        if (powerup.kind === 'nova') {
          detonateNova();
          events |= EVENT_NOVA;
        }
      }
    }
    return events;
  }

  function updateBullets(dt, events) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const enemy = state.enemies[j];
        const reach = enemy.radius + GUN.bulletRadius;
        if (distanceSq(bullet.x, bullet.y, enemy.x, enemy.y) <= reach * reach) {
          state.bullets.splice(i, 1);
          enemy.hp -= 1;
          enemy.flash = 0.08;
          if (enemy.hp <= 0) {
            state.enemies.splice(j, 1);
            killEnemy(enemy, false);
            events |= EVENT_KILL;
          } else {
            burst(bullet.x, bullet.y, '#ffffff', 3, 90, 0.2);
          }
          break;
        }
      }
    }
    return events;
  }

  function updateEnemyContacts(events) {
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      const reach = enemy.radius + PLAYER.radius - 2;
      if (distanceSq(enemy.x, enemy.y, player.x, player.y) <= reach * reach) {
        state.enemies.splice(i, 1);
        burst(enemy.x, enemy.y, '#ff5348', 12, 180, 0.45);
        events = hurtPlayer(events);
        if (state.over) break;
      }
    }
    return events;
  }

  function updateSpawning(dt) {
    if (state.waveState !== 'fighting' || state.spawnQueue <= 0) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(pickEnemyKind());
      state.spawnQueue -= 1;
      const interval = Math.max(WAVE.minSpawnInterval, WAVE.spawnInterval - WAVE.spawnIntervalPerWave * state.wave);
      state.spawnTimer += interval * randomRange(random, 0.75, 1.2);
    }
  }

  function updateWaveFlow(dt, events) {
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.waveState === 'fighting' && state.spawnQueue <= 0 && state.enemies.length === 0 && !state.over) {
      state.lastBonus = WAVE.clearBonusBase + WAVE.clearBonusPerWave * state.wave;
      state.score += state.lastBonus;
      state.waveState = 'clear';
      state.clearTimer = WAVE.clearSeconds;
      events |= EVENT_WAVE_CLEAR;
    } else if (state.waveState === 'clear') {
      state.clearTimer -= dt;
      if (state.clearTimer <= 0) startWave(state.wave + 1);
    }
    return events;
  }

  /** One fixed step of real play. Input: moveX, moveY, aimX, aimY, firing. */
  function step(dt, input) {
    let events = 0;
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 42);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
    movePlayer(dt, input);
    if (input.firing && !state.over) events = fireBullet(events);
    updateSpawning(dt);
    for (const enemy of state.enemies) moveEnemy(enemy, dt);
    events = updateBullets(dt, events);
    if (!state.over) events = updateEnemyContacts(events);
    events = updatePowerups(dt, events);
    updateParticles(dt);
    events = updateWaveFlow(dt, events);
    return events;
  }

  /** Title-screen backdrop: a few drifters circle the arena and never touch the ship. */
  function stepAttract(dt) {
    state.time += dt;
    state.attractTimer -= dt;
    if (state.enemies.length < 7 && state.attractTimer <= 0) {
      spawnEnemy('drifter');
      state.spawnQueue = 0;
      const spawned = state.enemies[state.enemies.length - 1];
      const ringAngle = randomRange(random, 0, Math.PI * 2);
      const ringRadius = randomRange(random, 170, 250);
      spawned.x = FIELD.width / 2 + Math.cos(ringAngle) * ringRadius;
      spawned.y = FIELD.height / 2 + Math.sin(ringAngle) * ringRadius * 0.72;
      state.attractTimer = 0.7;
    }
    for (const enemy of state.enemies) {
      enemy.age += dt;
      const dx = enemy.x - FIELD.width / 2;
      const dy = enemy.y - FIELD.height / 2;
      const dist = Math.max(30, Math.hypot(dx, dy));
      const orbit = 46;
      enemy.x += (-dy / dist) * orbit * dt + (dx / dist) * Math.sin(enemy.age * 0.7 + enemy.phase) * 14 * dt;
      enemy.y += (dx / dist) * orbit * dt + (dy / dist) * Math.cos(enemy.age * 0.6 + enemy.phase) * 14 * dt;
    }
    updateParticles(dt);
  }

  reset();
  return { state, reset, step, stepAttract };
}
