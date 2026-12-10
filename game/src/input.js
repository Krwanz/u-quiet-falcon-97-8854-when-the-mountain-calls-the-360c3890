// Keyboard input: held keys give a steering direction; one-shot presses (the
// number keys for encounter choices, wait, restart, new seed) are queued as
// bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice.
export const ACTION_RESTART = 1;
export const ACTION_NEW_SEED = 2;
export const ACTION_WAIT = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA', 'KeyH']);
const RIGHT = new Set(['ArrowRight', 'KeyD', 'KeyL']);
const UP = new Set(['ArrowUp', 'KeyW', 'KeyK']);
const DOWN = new Set(['ArrowDown', 'KeyS', 'KeyJ']);
const WAIT = new Set(['Period', 'NumpadDecimal']);
const RESTART = new Set(['KeyR']);
const NEW_SEED = new Set(['KeyN']);
// Escape backs out of an encounter or the summit the gentle way: it answers
// with the third choice, the one that always steps away.
const BACK_OUT = new Set(['Escape']);

export function createInput() {
  const held = new Set();
  let actions = 0;
  let choice = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code)) {
        event.preventDefault();
      }
      return;
    }
    if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (WAIT.has(event.code)) {
      actions |= ACTION_WAIT;
      event.preventDefault();
      return;
    }
    if (RESTART.has(event.code)) {
      actions |= ACTION_RESTART;
      return;
    }
    if (BACK_OUT.has(event.code)) {
      choice = '3';
      return;
    }
    if (NEW_SEED.has(event.code)) {
      actions |= ACTION_NEW_SEED;
      return;
    }
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      choice = event.code.slice(-1);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  function direction() {
    let dx = 0;
    let dy = 0;
    for (const code of held) {
      if (LEFT.has(code)) dx -= 1;
      else if (RIGHT.has(code)) dx += 1;
      else if (UP.has(code)) dy -= 1;
      else if (DOWN.has(code)) dy += 1;
    }
    if (dx !== 0) dy = 0;
    return { dx, dy };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeChoice() {
    const taken = choice;
    choice = null;
    return taken;
  }

  return { direction, takeActions, takeChoice };
}
