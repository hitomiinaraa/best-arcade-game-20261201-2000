// Drawing only for Prism Warden: world state and the current screen in, pixels out.
// The 960x600 arena scales to fit the window and centres; the HUD keeps the score at
// the top, the wave in the middle and the lives in the top-right corner, all large
// enough to read when a screenshot shrinks. Sprites are bold canvas shapes with glow,
// drawn in the nearest-threat order: power-ups, enemies, bullets, then the ship.

import { FIELD, FONT, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STARS = [];
for (let i = 0; i < 90; i += 1) {
  STARS.push({
    x: ((i * 173) % 997) / 997 * FIELD.width,
    y: ((i * 311) % 991) / 991 * FIELD.height,
    r: 0.8 + ((i * 37) % 10) / 6,
  });
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, cssWidth: 1, cssHeight: 1 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    view.cssWidth = window.innerWidth;
    view.cssHeight = window.innerHeight;
    canvas.width = Math.round(view.cssWidth * ratio);
    canvas.height = Math.round(view.cssHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  /** Client pixels to arena coordinates, for mouse aim. */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  function text(value, x, y, size, colour, align, weight) {
    context.font = `${weight || 700} ${size}px ${FONT}`;
    context.fillStyle = colour;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawArena(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.arenaTop);
    gradient.addColorStop(1, PALETTE.arenaBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(220, 232, 255, 0.55)';
    for (const star of STARS) {
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    for (let x = 60; x < FIELD.width; x += 60) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
      context.stroke();
    }
    for (let y = 60; y < FIELD.height; y += 60) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    context.strokeStyle = PALETTE.border;
    context.lineWidth = 3;
    context.strokeRect(1.5, 1.5, FIELD.width - 3, FIELD.height - 3);
    if (state.flash > 0) {
      context.fillStyle = `rgba(255, 60, 50, ${state.flash * 0.35})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawPowerup(powerup, time) {
    const colours = { rapid: PALETTE.rapid, shield: PALETTE.shield, nova: PALETTE.nova, life: PALETTE.life };
    const letters = { rapid: 'R', shield: 'S', nova: 'N', life: '+' };
    const pulse = 1 + Math.sin(time * 6 + powerup.age * 3) * 0.12;
    context.save();
    context.translate(powerup.x, powerup.y);
    context.rotate(time * 2.2);
    context.shadowColor = colours[powerup.kind];
    context.shadowBlur = 16;
    context.fillStyle = colours[powerup.kind];
    const r = 12 * pulse;
    context.beginPath();
    context.moveTo(0, -r);
    context.lineTo(r, 0);
    context.lineTo(0, r);
    context.lineTo(-r, 0);
    context.closePath();
    context.fill();
    context.restore();
    context.textBaseline = 'middle';
    text(letters[powerup.kind], powerup.x, powerup.y + 1, 15, '#0a0f26', 'center', 900);
    context.textBaseline = 'alphabetic';
  }

  function drawEnemy(enemy) {
    const colours = { drifter: PALETTE.drifter, weaver: PALETTE.weaver, charger: PALETTE.charger, brute: PALETTE.brute };
    const colour = enemy.flash > 0 ? '#ffffff' : colours[enemy.kind];
    context.save();
    context.translate(enemy.x, enemy.y);
    context.shadowColor = colours[enemy.kind];
    context.shadowBlur = 15;
    context.fillStyle = colour;
    if (enemy.kind === 'drifter') {
      context.beginPath();
      context.arc(0, 0, enemy.radius, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#2a0a24';
      context.beginPath();
      context.arc(0, 0, enemy.radius * 0.45, 0, Math.PI * 2);
      context.fill();
    } else if (enemy.kind === 'weaver') {
      context.rotate(enemy.age * 2.4 + enemy.phase);
      context.beginPath();
      context.moveTo(0, -enemy.radius - 3);
      context.lineTo(enemy.radius, 0);
      context.lineTo(0, enemy.radius + 3);
      context.lineTo(-enemy.radius, 0);
      context.closePath();
      context.fill();
    } else if (enemy.kind === 'charger') {
      const angle = Math.atan2(enemy.vy, enemy.vx);
      context.rotate(angle);
      context.beginPath();
      context.moveTo(enemy.radius + 6, 0);
      context.lineTo(-enemy.radius, -enemy.radius * 0.8);
      context.lineTo(-enemy.radius * 0.4, 0);
      context.lineTo(-enemy.radius, enemy.radius * 0.8);
      context.closePath();
      context.fill();
      if (enemy.dashTimer < 0.35 && enemy.dashing <= 0) {
        context.shadowBlur = 0;
        context.fillStyle = '#ffffff';
        context.beginPath();
        context.arc(2, 0, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      context.rotate(enemy.age * 0.7);
      context.beginPath();
      for (let side = 0; side < 6; side += 1) {
        const angle = (side / 6) * Math.PI * 2;
        const px = Math.cos(angle) * enemy.radius;
        const py = Math.sin(angle) * enemy.radius;
        if (side === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#1d0f3d';
      context.beginPath();
      context.arc(0, 0, enemy.radius * 0.42, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    if (enemy.maxHp > 2) {
      const width = enemy.radius * 2;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 11, width, 5);
      context.fillStyle = '#ffffff';
      context.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 11, width * (enemy.hp / enemy.maxHp), 5);
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    if (player.invuln > 0 && Math.floor(state.time * 14) % 2 === 0 && !state.over) return;
    context.save();
    context.translate(player.x, player.y);
    if (player.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 2.5;
      context.shadowColor = PALETTE.shield;
      context.shadowBlur = 14;
      context.beginPath();
      context.arc(0, 0, PLAYER.radius + 8 + Math.sin(state.time * 5) * 1.5, 0, Math.PI * 2);
      context.stroke();
    }
    context.rotate(player.angle);
    const flame = 8 + Math.sin(state.time * 26) * 3.5;
    context.shadowColor = '#ffb03a';
    context.shadowBlur = 12;
    context.fillStyle = '#ffb03a';
    context.beginPath();
    context.moveTo(-PLAYER.radius + 2, -5);
    context.lineTo(-PLAYER.radius - flame, 0);
    context.lineTo(-PLAYER.radius + 2, 5);
    context.closePath();
    context.fill();
    context.shadowColor = PALETTE.player;
    context.shadowBlur = 16;
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(PLAYER.radius + 7, 0);
    context.lineTo(-PLAYER.radius, -PLAYER.radius * 0.85);
    context.lineTo(-PLAYER.radius * 0.45, 0);
    context.lineTo(-PLAYER.radius, PLAYER.radius * 0.85);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(3, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.colour;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const floater of state.floaters) {
      context.globalAlpha = Math.max(0, floater.life / floater.maxLife);
      text(floater.text, floater.x, floater.y, floater.size, floater.colour, 'center', 800);
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    drawArena(state);
    for (const powerup of state.powerups) drawPowerup(powerup, state.time);
    for (const enemy of state.enemies) drawEnemy(enemy);
    context.shadowColor = PALETTE.bullet;
    context.shadowBlur = 10;
    context.strokeStyle = PALETTE.bullet;
    context.lineWidth = 5;
    context.lineCap = 'round';
    for (const bullet of state.bullets) {
      const speed = Math.max(1, Math.hypot(bullet.vx, bullet.vy));
      context.beginPath();
      context.moveTo(bullet.x - (bullet.vx / speed) * 15, bullet.y - (bullet.vy / speed) * 15);
      context.lineTo(bullet.x, bullet.y);
      context.stroke();
    }
    context.shadowBlur = 0;
    if (!state.over) drawPlayer(state);
    drawParticles(state);
  }

  function drawLifeIcon(x, y, active) {
    context.save();
    context.translate(x, y);
    context.fillStyle = active ? PALETTE.player : 'rgba(120, 140, 190, 0.35)';
    if (active) {
      context.shadowColor = PALETTE.player;
      context.shadowBlur = 8;
    }
    context.beginPath();
    context.moveTo(0, -10);
    context.lineTo(8, 8);
    context.lineTo(0, 3);
    context.lineTo(-8, 8);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(6, 10, 28, 0.62)';
    context.fillRect(0, 0, FIELD.width, 58);
    context.textBaseline = 'alphabetic';
    text(`SCORE ${state.score.toLocaleString('en-US')}`, 18, 38, 30, PALETTE.text, 'left', 900);
    if (state.multiplier > 1) {
      text(`x${state.multiplier} COMBO`, 18, 82, 19, PALETTE.rapid, 'left', 900);
    }
    text(`WAVE ${state.wave}`, FIELD.width / 2, 38, 30, PALETTE.text, 'center', 900);
    const cleared = state.quotaThisWave - state.spawnQueue - state.enemies.length;
    const progress = state.quotaThisWave > 0 ? Math.max(0, Math.min(1, cleared / state.quotaThisWave)) : 0;
    context.fillStyle = 'rgba(120, 140, 190, 0.35)';
    context.fillRect(FIELD.width / 2 - 70, 46, 140, 6);
    context.fillStyle = PALETTE.player;
    context.fillRect(FIELD.width / 2 - 70, 46, 140 * progress, 6);
    text('LIVES', FIELD.width - 18, 24, 16, PALETTE.muted, 'right', 800);
    for (let i = 0; i < Math.max(state.lives, 0); i += 1) {
      drawLifeIcon(FIELD.width - 30 - i * 26, 42, true);
    }
    if (state.player.shield) {
      text('SHIELD', FIELD.width - 18, 82, 17, PALETTE.shield, 'right', 900);
    } else if (state.player.rapidTimer > 0) {
      text('RAPID', FIELD.width - 18, 82, 17, PALETTE.rapid, 'right', 900);
    }
    if (state.waveState === 'clear') {
      text('WAVE CLEAR', FIELD.width / 2, FIELD.height / 2 - 12, 52, PALETTE.shield, 'center', 900);
      text(`+${state.lastBonus} BONUS`, FIELD.width / 2, FIELD.height / 2 + 30, 26, PALETTE.text, 'center', 800);
    } else if (state.bannerTimer > 0 && state.wave > 1) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2, 54, PALETTE.text, 'center', 900);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, titleColour) {
    const width = 640;
    const lineHeights = lines.map((line) => (line.size || 21) + 14);
    const height = 104 + lineHeights.reduce((sum, h) => sum + h, 0) + 58;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 18);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 54, titleColour || PALETTE.text, 'center', 900);
    let cursor = y + 104;
    lines.forEach((line, index) => {
      const size = line.size || 21;
      cursor += size;
      text(line.text, FIELD.width / 2, cursor, size, line.colour || PALETTE.muted, 'center', line.weight || 600);
      cursor += lineHeights[index] - size;
    });
    text(prompt, FIELD.width / 2, y + height - 28, 23, PALETTE.rapid, 'center', 800);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.time * 91) * state.shake * 0.5 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 83) * state.shake * 0.5 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('PRISM WARDEN', [
        { text: 'Hold the neon arena. Chain kills, guard your lives.' },
        { text: 'Move: WASD or arrows    Aim: mouse' },
        { text: 'Fire: hold mouse or Space    Pause: P' },
        { text: 'Close kills pay a risk bonus. Grab R, S, N and + drops.' },
        { text: `BEST ${best.toLocaleString('en-US')}`, colour: PALETTE.text, weight: 800 },
      ], 'Press Space or click to start', PALETTE.player);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', [{ text: 'The swarm waits for you.' }], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        { text: 'FINAL SCORE', size: 20, colour: PALETTE.muted, weight: 800 },
        { text: state.score.toLocaleString('en-US'), size: 44, colour: PALETTE.text, weight: 900 },
        { text: `Wave ${state.wave}    Kills ${state.kills}    Best ${best.toLocaleString('en-US')}` },
      ], 'Press Space or click to play again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
