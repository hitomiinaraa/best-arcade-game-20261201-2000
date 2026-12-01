// Boot and the one loop for Prism Warden. Input is read every frame, the world advances
// in fixed 1/60 s steps, events become sounds and screen-reader announcements, and the
// renderer paints the result. Screens: title, play, paused, game over. Restarts are
// instant: one press resets the world and the next frame is already play.
//
// ?seed=N fixes the waves. ?shot=cover|action|start|end stages a screenshot scene from
// shots.js instead of running the loop, paints it twice, and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_HIT, EVENT_KILL, EVENT_NOVA, EVENT_OVER, EVENT_POWERUP,
  EVENT_SHIELD, EVENT_SHOOT, EVENT_WAVE_CLEAR,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be unavailable: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let announcedWave = 1;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    announcedWave = 1;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.start();
    announce('Playing. Wave 1. Three lives.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.gameOver();
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_KILL) audio.explosion();
    if (events & EVENT_POWERUP) audio.powerup();
    if (events & EVENT_NOVA) audio.nova();
    if (events & EVENT_SHIELD) {
      audio.shieldBlock();
      announce('Shield blocked the hit.');
    }
    if (events & EVENT_WAVE_CLEAR) {
      audio.waveClear();
      announce(`Wave clear. Bonus ${world.state.lastBonus}.`);
    }
    if (events & EVENT_HIT) {
      audio.playerHit();
      announce(world.state.lives === 1 ? 'Hit. One life left.' : `Hit. ${world.state.lives} lives left.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.ensure();
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function currentInput() {
    const move = input.moveVector();
    const aim = input.pointer.seen
      ? renderer.toField(input.pointer.x, input.pointer.y)
      : { x: world.state.player.x, y: world.state.player.y - 120 };
    return { moveX: move.x, moveY: move.y, aimX: aim.x, aimY: aim.y, firing: input.firing() };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.stepAttract(STEP);
      return;
    }
    const events = world.step(STEP, currentInput());
    playEvents(events);
    if (world.state.wave !== announcedWave) {
      announcedWave = world.state.wave;
      announce(`Wave ${announcedWave}.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Prism Warden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
