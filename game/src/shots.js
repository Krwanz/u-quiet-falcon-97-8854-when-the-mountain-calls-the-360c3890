// The screenshot scenes behind ?shot=start|encounter|return|end. Each one plays
// the real rules forward from a fresh world — a Dijkstra autopilot walks the
// actual map tile by tile, picks up real gear, opens real encounters and makes
// real choices — so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { TILE } from './world.js';
import { MAP } from './config.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Cheapest path (Dijkstra) over walkable tiles; hazards cost extra, creatures block. */
function findPath(world, sx, sy, tx, ty) {
  const { state } = world;
  const key = (x, y) => `${x},${y}`;
  const dist = new Map([[key(sx, sy), 0]]);
  const prev = new Map();
  const open = [[0, sx, sy]];
  const walkable = (x, y) => {
    if (x < 0 || y < 0 || x >= MAP.cols || y >= MAP.rows) return false;
    const tile = state.grid[y][x];
    if (tile === '#' || tile === 'T') return false;
    // The destination itself may hold a creature — stepping in is the point.
    if (x === tx && y === ty) return true;
    if (state.creatures.some((c) => c.x === x && c.y === y)) return false;
    return true;
  };
  const cost = (x, y) => {
    const tile = state.grid[y][x];
    if (tile === '^') return 40;
    if (tile === '~') return 20;
    return 1;
  };
  while (open.length > 0) {
    open.sort((a, b) => a[0] - b[0]);
    const [, x, y] = open.shift();
    const d = dist.get(key(x, y));
    if (x === tx && y === ty) {
      const path = [];
      let cur = key(tx, ty);
      while (cur !== key(sx, sy)) {
        const [cx, cy] = cur.split(',').map(Number);
        path.unshift({ x: cx, y: cy });
        cur = prev.get(cur);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!walkable(nx, ny)) continue;
      const nd = d + cost(nx, ny);
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        open.push([nd, nx, ny]);
      }
    }
  }
  return null;
}

/** The autopilot's answer to an encounter: the safe trade when it can afford it. */
function encounterChoice(world) {
  const e = world.state.encounter;
  if (e === null) return null;
  if (e.kind === 'wolf') return world.state.rations >= 1 ? '2' : '1';
  if (e.kind === 'goat') return '2';
  if (e.kind === 'troll') {
    if (world.state.rations >= 2) return '2';
    return '1';
  }
  if (e.kind === 'hermit') return world.state.clueFound ? '3' : '1';
  return '1';
}

/**
 * Walk to (tx, ty) one real turn at a time. Returns false when the run ended
 * or the destination cannot be reached; resolves any encounter met on the way.
 */
function driveTo(world, tx, ty, maxSteps = 600) {
  const { state } = world;
  for (let step = 0; step < maxSteps; step += 1) {
    if (state.outcome !== null) return false;
    if (state.player.x === tx && state.player.y === ty) return true;
    if (state.encounter !== null) {
      world.chooseEncounter(encounterChoice(world));
      continue;
    }
    if (state.summit !== null) return false;
    const path = findPath(world, state.player.x, state.player.y, tx, ty);
    if (path === null || path.length === 0) {
      // A creature may be the only thing in the way: step into the nearest one.
      const near = state.creatures
        .map((c) => ({ c, d: Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near === undefined) return false;
      const adj = findPath(world, state.player.x, state.player.y, near.c.x, near.c.y);
      if (adj !== null && adj.length > 0) {
        const next = adj[adj.length - 1];
        world.move(next.x - state.player.x, next.y - state.player.y);
        continue;
      }
      // Step toward it blindly, one axis at a time.
      const dx = Math.sign(near.c.x - state.player.x);
      const dy = Math.sign(near.c.y - state.player.y);
      const moved = world.move(dx, 0);
      if (moved.blocked) world.move(0, dy);
      continue;
    }
    const next = path[0];
    world.move(next.x - state.player.x, next.y - state.player.y);
  }
  return state.player.x === tx && state.player.y === ty;
}

/** The start scene: a few steps down the Trailhead, panels and log in view. */
function stageStart(world) {
  const { state } = world;
  driveTo(world, state.player.x + 3, state.player.y);
  return { screen: 'play' };
}

/** The encounter scene: walk up beside the nearest wolf, then step in — and
 *  leave the choice modal open for the screenshot. */
function stageEncounter(world) {
  const { state } = world;
  const wolf = state.creatures.find((c) => c.kind === 'wolf');
  const target = wolf ?? state.creatures[0];
  if (target === undefined) return { screen: 'play' };
  // Drive to the closest tile beside the wolf, resolving nothing on the way
  // except what blocks the path, then step in once and stop.
  let bestPath = null;
  for (const [dx, dy] of DIRS) {
    const ax = target.x + dx;
    const ay = target.y + dy;
    if (ax < 0 || ay < 0 || ax >= MAP.cols || ay >= MAP.rows) continue;
    if (state.grid[ay][ax] === '#' || state.grid[ay][ax] === 'T') continue;
    const path = findPath(world, state.player.x, state.player.y, ax, ay);
    if (path !== null && (bestPath === null || path.length < bestPath.length)) bestPath = path;
  }
  if (bestPath !== null) {
    for (const step of bestPath) {
      if (state.outcome !== null || state.encounter !== null) break;
      world.move(step.x - state.player.x, step.y - state.player.y);
      if (state.encounter !== null) world.chooseEncounter(encounterChoice(world));
    }
  }
  if (state.encounter === null && state.outcome === null) {
    world.move(Math.sign(target.x - state.player.x), 0);
    if (state.encounter === null) world.move(0, Math.sign(target.y - state.player.y));
  }
  return { screen: 'play' };
}

/**
 * The return scene: climb properly — gear first, shrine second, summit third —
 * resolve the quest, then walk back down the pass the mountain has changed.
 */
function stageReturn(world) {
  const { state } = world;
  const spotFor = (gear) => state.gearSpots.find((g) => g.gear === gear);
  const questGear = state.questIndex === 1 ? 'charm' : state.questIndex === 2 ? 'horn' : null;
  const order = ['crampons', 'lantern', 'cloak', 'rope', ...(questGear === null ? [] : [questGear])];
  for (const gear of order) {
    const spot = spotFor(gear);
    if (spot !== undefined) driveTo(world, spot.x, spot.y);
    if (state.outcome !== null) return { screen: 'play' };
  }
  driveTo(world, state.shrine.x, state.shrine.y);
  if (state.outcome !== null) return { screen: 'play' };
  driveTo(world, state.target.x, state.target.y);
  if (state.summit !== null) {
    // The careful choice: lift gently, charm the stone, or sound the horn.
    world.chooseSummit('1');
    if (state.summit !== null) world.chooseSummit('2');
  }
  if (state.outcome !== null) return { screen: 'play' };
  // Walk home only part of the way — far enough down the changed pass to
  // show it, not so far that the run ends before the screenshot.
  const midway = state.rooms[4];
  driveTo(world, midway.cx, midway.cy, 120);
  return { screen: 'play' };
}

/**
 * The end scene: a reckless climb — straight into rockfalls and wolves, the
 * expensive choices every time — until the mountain ends the run.
 */
function stageEnd(world) {
  const { state } = world;
  for (let step = 0; step < 800 && state.outcome === null; step += 1) {
    if (state.encounter !== null) {
      // The reckless choice: fight everything.
      world.chooseEncounter('1');
      continue;
    }
    if (state.summit !== null) {
      world.chooseSummit('2');
      continue;
    }
    // Nearest rockfall first — each one costs 2 HP.
    let goal = null;
    let best = Infinity;
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        if (state.grid[y][x] !== TILE.ROCKFALL) continue;
        const d = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
        if (d < best) {
          best = d;
          goal = { x, y };
        }
      }
    }
    if (goal !== null && driveTo(world, goal.x, goal.y, 60)) continue;
    // No rockfall in reach: pick a fight with the nearest creature.
    const near = state.creatures
      .map((c) => ({ c, d: Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (near !== undefined) {
      driveTo(world, near.c.x, near.c.y, 60);
      if (state.encounter === null && state.outcome === null) {
        world.move(Math.sign(near.c.x - state.player.x), 0);
        if (state.encounter === null) world.move(0, Math.sign(near.c.y - state.player.y));
      }
      continue;
    }
    // Last resort: wander into the storm without a cloak.
    world.move(1, 0);
  }
  return { screen: 'over' };
}

export function stageShot(name, world) {
  if (name === 'encounter') return stageEncounter(world);
  if (name === 'return') return stageReturn(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}
