# Prism Warden

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hitomiinaraa/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hitomiinaraa/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Prism Warden is an original neon arena defender built for the make.fun bounty
[Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).
One ship holds a glowing arena against waves of drifters, weavers, chargers and
brutes. The rule is learned in seconds — move, aim, fire — and the depth is in the
scoring: chained kills raise a multiplier up to x5, kills made at close range pay a
risk bonus, and every wave cleared banks a growing bonus. Dropped power-ups (rapid
fire, a one-hit shield, a screen-clearing nova, an extra life) can turn a losing
wave around. Three lives, escalating waves, instant restarts, and a game-over screen
that shows the final score.

## How to play

- Move: WASD or arrow keys
- Aim: mouse
- Fire: hold the mouse button or Space
- Pause: P or Esc
- Mute: M
- Start and restart: Space, Enter, or click

Survive each wave: enemies stream in from the arena edges and home in on your ship.
A touch costs a life (the shield absorbs one hit instead). Clear a wave to bank its
bonus and face a faster, larger one. The run ends at zero lives; the final score,
wave reached and kill count are shown, and one press starts again.

## Run it

The game is static files with no build step and no network requests. Serve `game/`
with the included server (Node 22) and open the page:

```
node serve.ts
```

then visit http://localhost:8080. Any static file server pointed at `game/` works
the same way.

To produce the hand-in output (`game/`, `screenshots/` and `dossier.json`):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — rules and state: waves, enemies, combo scoring, power-ups
- `game/src/render.js` — canvas drawing: arena, sprites, HUD, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — generated WebAudio sound effects, no audio files
- `game/src/random.js` — seeded randomness so waves and scenes repeat
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=cover` and friends)
- `main.ts` — copies the game and screenshots out and writes the dossier
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit
