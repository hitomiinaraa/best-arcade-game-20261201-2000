// Prism Warden tuning: every number and colour the game uses lives here, so the rules in
// world.js and the drawing in render.js read as behaviour rather than arithmetic. The
// playfield is a fixed 960x600 logical arena; the renderer scales it to the window.

export const FIELD = { width: 960, height: 600, margin: 26 };

/** Fixed simulation step: 60 updates a second whatever the display does. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 15,
  speed: 355,
  startLives: 3,
  maxLives: 5,
  invulnerableSeconds: 1.6,
  shieldInvulnerableSeconds: 1.1,
};

export const GUN = {
  bulletSpeed: 660,
  bulletRadius: 4,
  bulletLife: 1.15,
  fireInterval: 0.16,
  rapidFireInterval: 0.075,
  rapidSeconds: 8,
};

/** Enemy kinds: hit points, cruise speed, score value and body radius per kind. */
export const ENEMIES = {
  drifter: { hp: 1, speed: 78, points: 50, radius: 17 },
  weaver: { hp: 2, speed: 96, points: 80, radius: 16 },
  charger: { hp: 2, speed: 82, points: 120, radius: 17 },
  brute: { hp: 9, speed: 46, points: 300, radius: 32 },
};

export const WAVE = {
  baseQuota: 10,
  quotaPerWave: 4,
  firstSpawnDelay: 0.55,
  spawnInterval: 0.85,
  spawnIntervalPerWave: 0.06,
  minSpawnInterval: 0.28,
  clearBonusBase: 200,
  clearBonusPerWave: 100,
  bannerSeconds: 1.7,
  clearSeconds: 2.1,
};

export const COMBO = {
  windowSeconds: 2.6,
  killsPerStep: 4,
  maxMultiplier: 5,
  closeRange: 135,
  closeBonus: 25,
};

export const POWERUP = {
  dropChance: 0.15,
  radius: 12,
  lifeSeconds: 11,
  driftSpeed: 26,
};

export const PALETTE = {
  backdrop: '#070a18',
  arenaTop: '#101735',
  arenaBottom: '#0a0f26',
  grid: 'rgba(90, 120, 255, 0.10)',
  border: '#2e4bd7',
  player: '#57f7ff',
  playerCore: '#eaffff',
  bullet: '#8ffcff',
  drifter: '#ff4fd8',
  weaver: '#ffb03a',
  charger: '#ff5348',
  brute: '#9d6bff',
  rapid: '#ffe14d',
  shield: '#4dff9d',
  nova: '#ff7ad9',
  life: '#6dff6d',
  text: '#f2f6ff',
  muted: '#9fb2d8',
  panel: 'rgba(10, 16, 40, 0.92)',
  panelEdge: '#3d5bff',
  danger: '#ff5348',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits, in this browser only. */
export const BEST_KEY = 'prism-warden.best';
