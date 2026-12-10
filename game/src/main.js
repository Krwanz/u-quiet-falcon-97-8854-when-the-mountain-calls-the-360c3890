// Boot and the one loop: input is read every frame, the world advances one
// keyboard turn at a time, and the renderer paints what is there. The game
// moves between three screens: title, play and run over.
//
// ?seed=N fixes the mountain. ?shot=start|encounter|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { SHOT_SEED } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_NEW_SEED, ACTION_RESTART, ACTION_WAIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
// A handle for testing and debugging (the browser console, a test harness):
// the live world, so a script can read the player's place and the run's state.
window.__world = world;
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let lastDirection = { dx: 0, dy: 0 };
  let lastStepAt = 0;

  function startRun(newSeed) {
    world = createWorld(newSeed ?? seed);
    window.__world = world;
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${world.state.seed}. Quest: ${world.state.quest.name}.`);
  }

  function step(direction) {
    if (world.state.outcome !== null) {
      screen = SCREEN_OVER;
      return;
    }
    if (world.state.encounter !== null || world.state.summit !== null) return;
    const result = world.move(direction.dx, direction.dy);
    if (result.moved) {
      const last = world.state.log[world.state.log.length - 1];
      if (last !== undefined) announce(last);
    }
    if (world.state.outcome !== null) {
      screen = SCREEN_OVER;
      announce(`Run over. ${world.state.outcome.result} — ${world.state.outcome.cause}`);
    }
  }

  function frame(now) {
    const actions = input.takeActions();
    const choice = input.takeChoice();
    if (actions & ACTION_NEW_SEED) {
      startRun(Math.floor(Math.random() * 4294967296));
    } else if (actions & ACTION_RESTART) {
      if (world.state.outcome !== null) startRun(world.state.seed);
    }
    if (screen === SCREEN_TITLE) {
      const direction = input.direction();
      if (direction.dx !== 0 || direction.dy !== 0 || (actions & ACTION_WAIT) !== 0) {
        screen = SCREEN_PLAY;
        step(direction.dx !== 0 || direction.dy !== 0 ? direction : { dx: 1, dy: 0 });
      }
    } else if (screen === SCREEN_PLAY) {
      if (choice !== null) {
        if (world.state.encounter !== null) world.chooseEncounter(choice);
        else if (world.state.summit !== null) world.chooseSummit(choice);
        if (world.state.outcome !== null) screen = SCREEN_OVER;
      } else if ((actions & ACTION_WAIT) !== 0) {
        world.wait();
      } else {
        const direction = input.direction();
        // One turn per key press, with a gentle repeat while a key is held:
        // at most one step every 140 ms, so holding a key walks steadily.
        if ((direction.dx !== 0 || direction.dy !== 0) && now - lastStepAt > 140) {
          step(direction);
          lastStepAt = now;
          lastDirection = direction;
        } else if (direction.dx === 0 && direction.dy === 0) {
          lastDirection = { dx: 0, dy: 0 };
        }
      }
    }
    renderer.draw(world.state, screen);
    requestAnimationFrame(frame);
  }

  announce(`When the Mountain Calls. Seed ${seed}. Press an arrow key to begin.`);
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
