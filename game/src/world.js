// The game's rules and state, with no drawing and no browser in it: a seeded
// mountain pass of nine connected regions, one adventurer @, keyboard turns,
// one quest per seed, a true clue, gear that gates danger, a pass that changes
// on the way back, and death ending the run with its outcome.
//
// move() advances one turn and returns what happened as an object; encounters
// open a modal whose choices the caller resolves with chooseEncounter().
// Nothing here touches the DOM, so this file can be tested in plain Node.
import {
  CLUES,
  DARK_REGION,
  GEAR,
  GEAR_PLACEMENT,
  ICE_REGIONS,
  MAP,
  PLAYER_MAX_HP,
  QUESTS,
  REGION_BLURBS,
  REGION_NAMES,
  STORM_REGIONS,
} from './config.js';
import { chance, createRandom, randInt, shuffle } from './random.js';

export const TILE = {
  WALL: '#',
  FLOOR: '.',
  SCREE: ',',
  PINE: 'T',
  ROCKFALL: '^',
  SNOW: '~',
  SHRINE: 'S',
  TARGET: '%',
  GEAR: '*',
};

const WALKABLE = new Set(['.', ',', '~', '^', 'S', '%', '*']);

/** Room rectangles for the nine regions, 3 across by 3 down. */
function roomRects(random) {
  const rooms = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = 2 + c * 19 + randInt(random, 2);
      const y = 1 + r * 8 + randInt(random, 2);
      const w = 15 - randInt(random, 2);
      const h = 6 - randInt(random, 1);
      rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    }
  }
  return rooms;
}

function blankGrid() {
  const grid = [];
  for (let y = 0; y < MAP.rows; y += 1) grid.push(new Array(MAP.cols).fill(TILE.WALL));
  return grid;
}

function carveRoom(grid, room) {
  for (let y = room.y; y < room.y + room.h; y += 1) {
    for (let x = room.x; x < room.x + room.w; x += 1) grid[y][x] = TILE.FLOOR;
  }
}

function carveCorridor(grid, a, b, random) {
  let x = a.cx;
  let y = a.cy;
  const horizontalFirst = random() < 0.5;
  const carveH = () => {
    while (x !== b.cx) {
      grid[y][x] = TILE.FLOOR;
      x += Math.sign(b.cx - x);
    }
  };
  const carveV = () => {
    while (y !== b.cy) {
      grid[y][x] = TILE.FLOOR;
      y += Math.sign(b.cy - y);
    }
  };
  if (horizontalFirst) {
    carveH();
    carveV();
  } else {
    carveV();
    carveH();
  }
  grid[b.cy][b.cx] = TILE.FLOOR;
}

function randomFloorIn(grid, room, random, taken) {
  for (let tries = 0; tries < 60; tries += 1) {
    const x = room.x + 1 + randInt(random, room.w - 2);
    const y = room.y + 1 + randInt(random, room.h - 2);
    if (grid[y][x] !== TILE.FLOOR) continue;
    if (taken.has(`${x},${y}`)) continue;
    return { x, y };
  }
  return null;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const questIndex = ((seed % 3) + 3) % 3;
  const quest = QUESTS[questIndex];
  const rooms = roomRects(random);
  const grid = blankGrid();
  for (const room of rooms) carveRoom(grid, room);

  // Connect every region: across each row, and down the outer columns, plus a
  // seeded extra link or two so the pass is a web, not a single chain.
  const links = [];
  for (let r = 0; r < 3; r += 1) {
    links.push([r * 3, r * 3 + 1]);
    links.push([r * 3 + 1, r * 3 + 2]);
  }
  links.push([0, 3], [2, 5], [3, 6], [5, 8]);
  if (chance(random, 0.6)) links.push([1, 4]);
  if (chance(random, 0.6)) links.push([4, 7]);
  for (const [a, b] of links) carveCorridor(grid, rooms[a], rooms[b], random);

  const taken = new Set();
  const occupy = (x, y) => taken.add(`${x},${y}`);

  // Scatter terrain: pines in the Pinewood, scree on the goat tracks, rockfall
  // and snow higher up. Scatter never touches a room's centre tile.
  const scatter = (region, glyph, count) => {
    const room = rooms[region];
    for (let i = 0; i < count; i += 1) {
      const spot = randomFloorIn(grid, room, random, taken);
      if (spot === null) continue;
      if (spot.x === room.cx && spot.y === room.cy) continue;
      grid[spot.y][spot.x] = glyph;
    }
  };
  scatter(1, TILE.PINE, 4);
  scatter(2, TILE.SCREE, 6);
  scatter(5, TILE.SCREE, 5);
  scatter(4, TILE.ROCKFALL, 4);
  scatter(6, TILE.ROCKFALL, 4);
  scatter(7, TILE.ROCKFALL, 5);
  scatter(7, TILE.SNOW, 4);
  scatter(8, TILE.SNOW, 5);

  // The shrine (true clue) in region 4, the quest target in region 9.
  const shrineRoom = rooms[3];
  const shrine = { x: shrineRoom.cx, y: shrineRoom.cy };
  grid[shrine.y][shrine.x] = TILE.SHRINE;
  occupy(shrine.x, shrine.y);
  const targetRoom = rooms[8];
  const target = { x: targetRoom.cx, y: targetRoom.cy };
  grid[target.y][target.x] = TILE.TARGET;
  occupy(target.x, target.y);

  // Gear waits in its region, one marked tile each.
  const gearSpots = [];
  for (const place of GEAR_PLACEMENT) {
    if (place.gear === 'charm' && questIndex !== 1) continue;
    if (place.gear === 'horn' && questIndex !== 2) continue;
    const spot = randomFloorIn(grid, rooms[place.region - 1], random, taken);
    if (spot === null) continue;
    grid[spot.y][spot.x] = TILE.GEAR;
    gearSpots.push({ x: spot.x, y: spot.y, gear: place.gear });
    occupy(spot.x, spot.y);
  }

  // Creatures block the pass, one or two a region from the Pinewood up.
  const creaturePlan = [
    { region: 1, kind: 'goat' },
    { region: 2, kind: 'goat' },
    { region: 2, kind: 'wolf' },
    { region: 3, kind: 'hermit' },
    { region: 4, kind: 'wolf' },
    { region: 5, kind: 'goat' },
    { region: 5, kind: 'wolf' },
    { region: 6, kind: 'troll' },
    { region: 6, kind: 'wolf' },
    { region: 7, kind: 'troll' },
  ];
  const creatures = [];
  for (const plan of creaturePlan) {
    const spot = randomFloorIn(grid, rooms[plan.region], random, taken);
    if (spot === null) continue;
    creatures.push({ x: spot.x, y: spot.y, kind: plan.kind });
    occupy(spot.x, spot.y);
  }

  const startRoom = rooms[0];
  const state = {
    seed,
    questIndex,
    quest,
    clueFound: false,
    clueText: CLUES[questIndex],
    gear: [],
    rations: 0,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    turns: 0,
    region: 0,
    visited: [true, false, false, false, false, false, false, false, false],
    phase: 'out',
    player: { x: startRoom.cx, y: startRoom.cy },
    prev: { x: startRoom.cx, y: startRoom.cy },
    grid,
    rooms,
    creatures,
    gearSpots,
    shrine,
    target,
    encounter: null,
    summit: null,
    outcome: null,
    log: [],
    passChanged: false,
    slipSteps: 0,
    stormSteps: 0,
    encountersMet: 0,
    gearTaken: 0,
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function hasGear(name) {
    return state.gear.includes(name);
  }

  function regionAt(x, y) {
    for (let i = 0; i < rooms.length; i += 1) {
      const r = rooms[i];
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
    }
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < rooms.length; i += 1) {
      const d = Math.abs(rooms[i].cx - x) + Math.abs(rooms[i].cy - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function creatureAt(x, y) {
    return state.creatures.find((c) => c.x === x && c.y === y) ?? null;
  }

  function gearAt(x, y) {
    return state.gearSpots.find((g) => g.x === x && g.y === y) ?? null;
  }

  function die(cause) {
    if (state.outcome !== null) return;
    state.hp = 0;
    state.outcome = {
      result: 'DIED',
      cause,
      turns: state.turns,
      regions: state.visited.filter(Boolean).length,
      gear: state.gear.slice(),
      questDone: state.phase === 'back',
    };
    log(`You died — ${cause}.`);
  }

  function damage(amount, cause) {
    state.hp -= amount;
    if (state.hp <= 0) die(cause);
  }

  function removeCreature(creature) {
    state.creatures = state.creatures.filter((c) => c !== creature);
  }

  /** Breadth-first reachability over walkable tiles, used when the pass changes. */
  function reachable(fromX, fromY, toX, toY) {
    const seen = new Set([`${fromX},${fromY}`]);
    const queue = [[fromX, fromY]];
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      if (x === toX && y === toY) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP.cols || ny >= MAP.rows) continue;
        if (seen.has(`${nx},${ny}`)) continue;
        const tile = state.grid[ny][nx];
        if (tile === TILE.WALL || tile === TILE.PINE) continue;
        if (creatureAt(nx, ny) !== null) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    return false;
  }

  /** The mountain reshapes itself behind you: corridors collapse, new ones open,
   *  rockfalls appear, creatures return. Only called once the quest is resolved. */
  function reshapePass() {
    const changeRandom = createRandom(seed + 991);
    const startRoom = rooms[0];
    // Collapse a few corridor tiles — but never the only way home.
    let collapsed = 0;
    for (let tries = 0; tries < 40 && collapsed < 3; tries += 1) {
      const x = randInt(changeRandom, MAP.cols);
      const y = randInt(changeRandom, MAP.rows);
      if (state.grid[y][x] !== TILE.FLOOR) continue;
      if (regionAt(x, y) === regionAt(state.player.x, state.player.y)) continue;
      state.grid[y][x] = TILE.WALL;
      if (!reachable(state.player.x, state.player.y, startRoom.cx, startRoom.cy)) {
        state.grid[y][x] = TILE.FLOOR;
      } else {
        collapsed += 1;
      }
    }
    // Open two new shortcuts between neighbouring regions.
    const extra = shuffle(changeRandom, [
      [0, 3], [1, 4], [2, 5], [3, 6], [4, 7], [5, 8], [0, 1], [6, 7],
    ]).slice(0, 2);
    for (const [a, b] of extra) carveCorridor(state.grid, rooms[a], rooms[b], changeRandom);
    // Fresh rockfall and snow where the old path ran.
    for (let i = 0; i < 7; i += 1) {
      const x = randInt(changeRandom, MAP.cols);
      const y = randInt(changeRandom, MAP.rows);
      if (state.grid[y][x] === TILE.FLOOR) state.grid[y][x] = TILE.ROCKFALL;
    }
    for (let i = 0; i < 4; i += 1) {
      const x = randInt(changeRandom, MAP.cols);
      const y = randInt(changeRandom, MAP.rows);
      if (state.grid[y][x] === TILE.FLOOR) state.grid[y][x] = TILE.SNOW;
    }
    // The pass is peopled again: new creatures on the way down.
    const takenNow = new Set();
    for (const c of state.creatures) takenNow.add(`${c.x},${c.y}`);
    const plan = [
      { region: 4, kind: 'wolf' },
      { region: 5, kind: 'goat' },
      { region: 6, kind: 'wolf' },
      { region: 7, kind: 'troll' },
    ];
    for (const p of plan) {
      const spot = randomFloorIn(state.grid, rooms[p.region], changeRandom, takenNow);
      if (spot === null) continue;
      state.creatures.push({ x: spot.x, y: spot.y, kind: p.kind });
      takenNow.add(`${spot.x},${spot.y}`);
    }
    state.passChanged = true;
    log('THE PASS HAS CHANGED — the mountain reshapes itself behind you.');
  }

  function openEncounter(creature) {
    state.encountersMet += 1;
    if (creature.kind === 'wolf') {
      state.encounter = {
        kind: 'wolf',
        creature,
        title: 'A GREY WOLF',
        text: 'A grey wolf steps onto the path, teeth bared. It is hungry, and you are in its way.',
        choices: [
          { key: '1', label: 'Fight it off', hint: 'lose 2 HP, the wolf is gone' },
          { key: '2', label: 'Throw it a ration', hint: 'needs 1 ration — no harm done' },
          { key: '3', label: 'Back away slowly', hint: 'no harm, but the wolf stays' },
        ],
      };
    } else if (creature.kind === 'goat') {
      state.encounter = {
        kind: 'goat',
        creature,
        title: 'A MOUNTAIN GOAT',
        text: 'A mountain goat plants itself across the narrow ledge, horns lowered. It will not move for politeness.',
        choices: [
          { key: '1', label: 'Shout and wave your arms', hint: 'goat flees now — falling pebbles cost 1 HP' },
          { key: '2', label: 'Wait it out', hint: 'costs 2 turns, no harm' },
          { key: '3', label: 'Climb around the ledge', hint: 'free with Rope — without it, a slip costs 2 HP' },
        ],
      };
    } else if (creature.kind === 'troll') {
      state.encounter = {
        kind: 'troll',
        creature,
        title: 'A ROCK TROLL',
        text: 'A rock troll unfolds itself from the boulders, slow as a landslide. It wants a toll.',
        choices: [
          { key: '1', label: 'Fight it', hint: 'lose 4 HP — only 2 if your Lantern blinds it' },
          { key: '2', label: 'Pay two rations', hint: 'needs 2 rations — it lumbers off, fed' },
          { key: '3', label: 'Retreat down the path', hint: 'no harm, but the troll stays' },
        ],
      };
    } else {
      state.encounter = {
        kind: 'hermit',
        creature,
        title: 'AN OLD HERMIT',
        text: 'An old hermit warms his hands at a small fire. “The mountain talks,” he says, “if you ask it right.”',
        choices: [
          { key: '1', label: 'Ask about the mountain', hint: 'learns the true clue' },
          { key: '2', label: 'Trade a ration for a hot meal', hint: 'needs 1 ration — restores 3 HP' },
          { key: '3', label: 'Leave him be', hint: 'he stays by his fire' },
        ],
      };
    }
  }

  function openSummit() {
    if (questIndex === 0) {
      state.summit = {
        title: quest.summitTitle,
        text: quest.summitText,
        choices: [
          { key: '1', label: 'Lift it gently from the cairn', hint: 'the mountain lets it go — no harm' },
          { key: '2', label: 'Pry it loose in a hurry', hint: 'a rockfall answers — lose 3 HP' },
          { key: '3', label: 'Leave it where it lies', hint: 'the quest stays open' },
        ],
      };
    } else if (questIndex === 1) {
      state.summit = {
        title: quest.summitTitle,
        text: quest.summitText,
        choices: [
          { key: '1', label: 'Touch it with the Ember Charm', hint: 'needs the Charm — the curse cracks, no harm' },
          { key: '2', label: 'Strike it bare-handed', hint: 'lose 4 HP — the curse still breaks' },
          { key: '3', label: 'Step back from the stone', hint: 'the quest stays open' },
        ],
      };
    } else {
      state.summit = {
        title: quest.summitTitle,
        text: quest.summitText,
        choices: [
          { key: '1', label: 'Sound the Iron Horn', hint: 'needs the Horn — the beast flees, no harm' },
          { key: '2', label: 'Face it head-on', hint: 'lose 4 HP — only 2 if you know the true clue' },
          { key: '3', label: 'Slip away from the lair', hint: 'the quest stays open' },
        ],
      };
    }
  }

  function resolveQuest() {
    state.phase = 'back';
    state.grid[state.target.y][state.target.x] = TILE.FLOOR;
    reshapePass();
    log(`Quest resolved: ${quest.name}. Now — get down alive.`);
  }

  function chooseSummit(key) {
    const s = state.summit;
    if (s === null) return;
    if (key === '3') {
      state.summit = null;
      log('You step back. The summit waits.');
      return;
    }
    if (questIndex === 0) {
      if (key === '1') {
        log('You lift the Sun Relic gently. It is warm as a held coal.');
        state.summit = null;
        resolveQuest();
      } else if (key === '2') {
        state.summit = null;
        log('You pry the relic loose — stone crashes down around you. -3 HP.');
        damage(3, 'crushed by rockfall at the summit cairn');
        if (state.outcome === null) resolveQuest();
      }
    } else if (questIndex === 1) {
      if (key === '1') {
        if (!hasGear('charm')) {
          log('You have no Ember Charm — your hand finds only cold stone.');
          return;
        }
        log('The Ember Charm flares. The curse-stone cracks like river ice.');
        state.summit = null;
        resolveQuest();
      } else if (key === '2') {
        state.summit = null;
        log('You strike the stone bare-handed. Cold fire runs up your arm. -4 HP.');
        damage(4, 'burned by the curse-stone’s cold fire');
        if (state.outcome === null) resolveQuest();
      }
    } else if (key === '1') {
      if (!hasGear('horn')) {
        log('You have no Iron Horn — the beast only laughs, low and wet.');
        return;
      }
      log('The Iron Horn sounds. The beast flees down the far slope, howling.');
      state.summit = null;
      resolveQuest();
    } else if (key === '2') {
      const cost = state.clueFound ? 2 : 4;
      state.summit = null;
      log(
        state.clueFound
          ? 'You remember the clue — its blind left side. You drive it off. -2 HP.'
          : 'You meet the beast head-on, tooth and claw. -4 HP.',
      );
      damage(cost, 'torn by the beast of the pass');
      if (state.outcome === null) resolveQuest();
    }
  }

  function chooseEncounter(key) {
    const e = state.encounter;
    if (e === null) return;
    if (e.kind === 'wolf') {
      if (key === '1') {
        log('You drive the wolf off with kicks and shouting. -2 HP.');
        removeCreature(e.creature);
        state.encounter = null;
        damage(2, 'mauled by a grey wolf');
      } else if (key === '2') {
        if (state.rations < 1) {
          log('Your pack holds no rations — the wolf snarls and waits.');
          return;
        }
        state.rations -= 1;
        if (state.rations === 0) state.gear = state.gear.filter((g) => g !== 'rations');
        log('You throw a ration. The wolf snatches it and melts into the pines.');
        removeCreature(e.creature);
        state.encounter = null;
      } else if (key === '3') {
        log('You back away slowly. The wolf watches you go.');
        state.encounter = null;
      }
    } else if (e.kind === 'goat') {
      if (key === '1') {
        log('You shout and wave — the goat bolts, and loose pebbles rain down. -1 HP.');
        removeCreature(e.creature);
        state.encounter = null;
        damage(1, 'struck by falling pebbles on the Goat Track');
      } else if (key === '2') {
        state.turns += 2;
        log('You wait. Two turns pass; the goat wanders off, bored.');
        removeCreature(e.creature);
        state.encounter = null;
      } else if (key === '3') {
        if (hasGear('rope')) {
          log('Your rope holds. You climb around the ledge, past the goat.');
        } else {
          log('No rope — you slip on the ledge and catch yourself, gasping. -2 HP.');
          damage(2, 'a fall from the Goat Track ledge');
        }
        if (state.outcome === null) {
          removeCreature(e.creature);
          state.encounter = null;
        }
      }
    } else if (e.kind === 'troll') {
      if (key === '1') {
        const cost = hasGear('lantern') ? 2 : 4;
        log(
          hasGear('lantern')
            ? 'Your lantern blinds the troll — you slip past its fists. -2 HP.'
            : 'You trade blows with the troll. Stone fists are heavy. -4 HP.',
        );
        removeCreature(e.creature);
        state.encounter = null;
        damage(cost, 'beaten by a rock troll');
      } else if (key === '2') {
        if (state.rations < 2) {
          log('You need two rations — the troll counts your pack and shakes its head.');
          return;
        }
        state.rations -= 2;
        if (state.rations === 0) state.gear = state.gear.filter((g) => g !== 'rations');
        log('You pay two rations. The troll lumbers off, fed and satisfied.');
        removeCreature(e.creature);
        state.encounter = null;
      } else if (key === '3') {
        log('You retreat down the path. The troll settles back into the boulders.');
        state.encounter = null;
      }
    } else if (e.kind === 'hermit') {
      if (key === '1') {
        if (state.clueFound) {
          log('The hermit only smiles. You already know what he knows.');
          return;
        }
        state.clueFound = true;
        log(`The hermit leans close. “${state.clueText}”`);
        state.encounter = null;
      } else if (key === '2') {
        if (state.rations < 1) {
          log('You have no ration to trade — the hermit shrugs, kindly.');
          return;
        }
        state.rations -= 1;
        if (state.rations === 0) state.gear = state.gear.filter((g) => g !== 'rations');
        state.hp = Math.min(state.maxHp, state.hp + 3);
        log('Hot stew, shared in silence. +3 HP.');
        state.encounter = null;
      } else if (key === '3') {
        log('You nod to the hermit and walk on.');
        state.encounter = null;
      }
    }
  }

  function move(dx, dy) {
    if (state.outcome !== null || state.encounter !== null || state.summit !== null) return { blocked: true };
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP.cols || ny >= MAP.rows) return { blocked: true };
    const tile = state.grid[ny][nx];
    if (tile === TILE.WALL || tile === TILE.PINE) {
      log('The rock will not move.');
      return { blocked: true };
    }
    const creature = creatureAt(nx, ny);
    if (creature !== null) {
      openEncounter(creature);
      return { encounter: true };
    }
    state.prev = { x: state.player.x, y: state.player.y };
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;

    // Pick up gear.
    const spot = gearAt(nx, ny);
    if (spot !== null) {
      state.gearSpots = state.gearSpots.filter((g) => g !== spot);
      state.grid[ny][nx] = TILE.FLOOR;
      if (spot.gear === 'rations') {
        state.rations += 1;
        if (!state.gear.includes('rations')) state.gear.push('rations');
        log(`Picked up Rations. (pack: ${state.rations})`);
      } else {
        state.gear.push(spot.gear);
        state.gearTaken += 1;
        log(`Picked up ${GEAR[spot.gear].name} — ${GEAR[spot.gear].blurb}`);
      }
    }

    // The shrine tells the truth.
    if (nx === state.shrine.x && ny === state.shrine.y && !state.clueFound) {
      state.clueFound = true;
      log(`The old shrine speaks. “${state.clueText}”`);
    }

    // Hazards bite.
    if (tile === TILE.ROCKFALL) {
      state.grid[ny][nx] = TILE.FLOOR;
      log('Rockfall! Stone crashes around you. -2 HP.');
      damage(2, 'crushed by a rockfall');
    } else if (tile === TILE.SNOW) {
      state.grid[ny][nx] = TILE.FLOOR;
      if (hasGear('cloak')) log('Snow stings — your Warm Cloak shrugs it off.');
      else {
        log('A snowdrift swallows your legs. -1 HP.');
        damage(1, 'frozen in a snowdrift');
      }
    }

    // Gear gates danger: ice without crampons, storm without a cloak.
    const region = regionAt(nx, ny);
    if (state.outcome === null && ICE_REGIONS.includes(region) && !hasGear('crampons')) {
      state.slipSteps += 1;
      if (state.slipSteps % 3 === 0) {
        log('You slip on the blue ice. -1 HP.');
        damage(1, 'a slip on the Icefall');
      }
    }
    if (state.outcome === null && STORM_REGIONS.includes(region) && !hasGear('cloak')) {
      state.stormSteps += 1;
      if (state.stormSteps % 5 === 0) {
        log('The storm claws at you. -1 HP.');
        damage(1, 'the storm above the pass');
      }
    }

    // Region changes are announced; the trailhead on the way back ends the run.
    if (region !== state.region) {
      state.region = region;
      state.visited[region] = true;
      log(`Region ${region + 1}/9 — ${REGION_NAMES[region]}. ${REGION_BLURBS[region]}`);
    }
    if (state.outcome === null && state.phase === 'back' && region === 0) {
      state.outcome = {
        result: 'VICTORY',
        cause: `${quest.name} — and you walked back down alive.`,
        turns: state.turns,
        regions: state.visited.filter(Boolean).length,
        gear: state.gear.slice(),
        questDone: true,
      };
      log('You reach the Trailhead. The mountain lets you go.');
      return { moved: true };
    }

    // The summit target opens the final choice.
    if (state.outcome === null && nx === state.target.x && ny === state.target.y && state.phase === 'out') {
      openSummit();
      return { moved: true, summit: true };
    }
    return { moved: true };
  }

  function wait() {
    if (state.outcome !== null || state.encounter !== null || state.summit !== null) return;
    state.turns += 1;
    log('You wait, listening to the mountain.');
  }

  log(`Seed ${seed}. Quest: ${quest.name}. Reach the Summit (region 9), then come home.`);
  log('Region 1/9 — Trailhead. Where the path begins.');
  log('Move with arrows or WASD. Step onto * for gear, S for the shrine.');

  return {
    state,
    move,
    wait,
    chooseEncounter,
    chooseSummit,
    regionAt,
    creatureAt,
    gearAt,
    hasGear,
    quest,
  };
}
