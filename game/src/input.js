// Keyboard and mouse for Prism Warden. Held keys and the held mouse button describe the
// current frame (move, aim, fire); one-shot presses (confirm, pause, mute) queue as bit
// flags the loop takes once, so a press between frames is never lost or doubled.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOVE_KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};
const CONFIRM_KEYS = new Set(['Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false };
  let spaceHeld = false;
  let mouseHeld = false;
  let actions = 0;
  const pointer = { x: 0, y: 0, seen: false };

  window.addEventListener('keydown', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) {
      held[move] = true;
    } else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      spaceHeld = true;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else {
      return;
    }
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) held[move] = false;
    else if (event.code === 'Space') spaceHeld = false;
  });

  // A key released outside the window sends no keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = false;
    spaceHeld = false;
    mouseHeld = false;
  });

  target.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = true;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = true;
    mouseHeld = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    mouseHeld = false;
  });

  return {
    /** Movement for this frame: x and y in [-1, 1], diagonals normalised by the world. */
    moveVector() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** The mouse position in client pixels, and whether the mouse has moved yet. */
    pointer,
    /** True while Space or the mouse button is held: the gun fires. */
    firing() {
      return spaceHeld || mouseHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
