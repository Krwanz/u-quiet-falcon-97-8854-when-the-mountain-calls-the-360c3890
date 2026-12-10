// The renderer: everything the player sees, painted on one canvas in ASCII.
// The map on the left, a panel on the right that always names the seed, the
// region, the quest, the clue and the gear, a message log below, and a credits
// line at the foot — so every screenshot carries what the game is about.
import { DARK_REGION, FIELD, GEAR, MAP, PALETTE, PANEL, REGION_NAMES } from './config.js';
import { TILE } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

const MAP_FONT = '15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
const UI_FONT = '13px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
const BIG_FONT = 'bold 15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
const TITLE_FONT = 'bold 34px "IBM Plex Mono", "DejaVu Sans Mono", monospace';

function tileColor(tile) {
  switch (tile) {
    case TILE.WALL:
      return PALETTE.wall;
    case TILE.FLOOR:
      return PALETTE.floor;
    case TILE.SCREE:
      return PALETTE.scree;
    case TILE.PINE:
      return PALETTE.pine;
    case TILE.ROCKFALL:
      return PALETTE.hazard;
    case TILE.SNOW:
      return PALETTE.snow;
    case TILE.SHRINE:
      return PALETTE.shrine;
    case TILE.TARGET:
      return PALETTE.target;
    case TILE.GEAR:
      return PALETTE.gear;
    default:
      return PALETTE.floor;
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.floor(FIELD.width * scale);
    canvas.height = Math.floor(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function panelRow(y, label, value, color) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = UI_FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, PANEL.x, y);
    ctx.fillStyle = color ?? PALETTE.text;
    const lines = wrapText(ctx, value, PANEL.width - 8);
    lines.forEach((line, i) => ctx.fillText(line, PANEL.x, y + 16 + i * 16));
    return y + 16 + lines.length * 16 + 6;
  }

  function drawMap(state) {
    ctx.font = MAP_FONT;
    ctx.textAlign = 'left';
    const dark = state.region === DARK_REGION && !state.gear.includes('lantern') && state.outcome === null;
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        const px = MAP.originX + x * MAP.cellW;
        const py = MAP.originY + y * MAP.cellH;
        if (dark) {
          const d = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
          if (d > 5) continue;
        }
        const creature = state.creatures.find((c) => c.x === x && c.y === y);
        if (creature !== undefined) {
          ctx.fillStyle = PALETTE.creature;
          ctx.font = 'bold 15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
          ctx.fillText(creature.kind === 'hermit' ? 'h' : creature.kind === 'goat' ? 'g' : creature.kind === 'wolf' ? 'w' : 't', px, py + 13);
          ctx.font = MAP_FONT;
          continue;
        }
        const tile = state.grid[y][x];
        ctx.fillStyle = tileColor(tile);
        ctx.fillText(tile, px, py + 13);
      }
    }
    // The adventurer.
    const px = MAP.originX + state.player.x * MAP.cellW;
    const py = MAP.originY + state.player.y * MAP.cellH;
    ctx.fillStyle = PALETTE.player;
    ctx.font = 'bold 16px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    ctx.fillText('@', px, py + 13);
    ctx.font = MAP_FONT;
  }

  function drawPanel(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL.x - 12, MAP.originY - 8, PANEL.width + 24, 596);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(PANEL.x - 12, MAP.originY - 8, PANEL.width + 24, 596);
    let y = MAP.originY + 14;
    y = panelRow(y, 'SEED', String(state.seed), PALETTE.accent);
    y = panelRow(
      y,
      'REGION',
      `${state.region + 1}/9 — ${REGION_NAMES[state.region]}`,
      PALETTE.text,
    );
    y = panelRow(y, 'QUEST', `${state.quest.name} — ${state.phase === 'back' ? 'RETURN to the Trailhead (region 1)' : state.quest.goal}`, PALETTE.accent);
    y = panelRow(
      y,
      'CLUE',
      state.clueFound ? state.clueText : '— not yet found (seek the old shrine, region 4)',
      state.clueFound ? PALETTE.good : PALETTE.muted,
    );
    const gearText = state.gear.length === 0
      ? '— empty pack'
      : state.gear.map((g) => (g === 'rations' ? `Rations x${state.rations}` : GEAR[g].name)).join(' · ');
    y = panelRow(y, 'GEAR', gearText, PALETTE.gear);
    y = panelRow(y, 'TURNS', String(state.turns), PALETTE.text);
    y = panelRow(y, 'REGIONS SEEN', `${state.visited.filter(Boolean).length}/9`, PALETTE.text);
    // Health bar.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = UI_FONT;
    ctx.fillText('HEALTH', PANEL.x, y);
    ctx.fillStyle = '#33202a';
    ctx.fillRect(PANEL.x + 70, y - 11, 180, 12);
    ctx.fillStyle = state.hp > 3 ? PALETTE.good : PALETTE.bad;
    ctx.fillRect(PANEL.x + 70, y - 11, Math.max(0, 180 * (state.hp / state.maxHp)), 12);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.hp}/${state.maxHp}`, PANEL.x + 258, y);
    y += 24;
    if (state.passChanged) {
      ctx.fillStyle = PALETTE.banner;
      ctx.font = 'bold 13px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
      const lines = wrapText(ctx, 'THE PASS HAS CHANGED — the way back is not the way up.', PANEL.width - 8);
      lines.forEach((line, i) => ctx.fillText(line, PANEL.x, y + i * 16));
    }
  }

  function drawLog(state) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = UI_FONT;
    ctx.textAlign = 'left';
    ctx.fillText('— THE MOUNTAIN SPEAKS —', 16, MAP.originY + MAP.rows * MAP.cellH + 22);
    const lines = state.log.slice(-5);
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.dim;
      const wrapped = wrapText(ctx, line, 880);
      wrapped.slice(0, 1).forEach((w) => ctx.fillText(w.length > 110 ? `${w.slice(0, 107)}…` : w, 16, MAP.originY + MAP.rows * MAP.cellH + 42 + i * 16));
    });
  }

  function drawModal(title, text, choices, accent) {
    // Centred over the map only, so the side panel stays readable behind it.
    const w = 700;
    const h = 300;
    const x = 101;
    const y = 170;
    ctx.fillStyle = 'rgba(5, 8, 12, 0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#10151d';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent ?? PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.lineWidth = 1;
    ctx.fillStyle = accent ?? PALETTE.accent;
    ctx.font = 'bold 20px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, x + w / 2, y + 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    const lines = wrapText(ctx, text, w - 80);
    lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 76 + i * 22));
    const cy = y + 76 + lines.length * 22 + 18;
    choices.forEach((choice, i) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
      ctx.fillText(`[${choice.key}]`, x + 40, cy + i * 34);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '15px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
      ctx.fillText(choice.label, x + 84, cy + i * 34);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '13px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
      ctx.fillText(`— ${choice.hint}`, x + 84 + ctx.measureText(choice.label).width + 12, cy + i * 34);
    });
    ctx.textAlign = 'left';
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(13, 17, 23, 0.94)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = TITLE_FONT;
    ctx.textAlign = 'center';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '17px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    ctx.fillText('— an ASCII roguelike in nine regions —', FIELD.width / 2, 226);
    const lines = [
      `Seed ${state.seed} — Quest: ${state.quest.name}.`,
      'Climb from the Trailhead to the Summit, find the true clue,',
      'let your gear open the way — then come back down a changed pass.',
      '',
      'Move: arrows / WASD / HJKL    Wait: .    New seed: N',
      'Step onto * for gear, S for the shrine, % for the summit.',
      'Encounters offer choices — press 1, 2 or 3.',
      '',
      'Press any arrow key to begin the climb.',
    ];
    lines.forEach((line, i) => {
      ctx.fillStyle = line === '' ? PALETTE.text : PALETTE.muted;
      ctx.fillText(line, FIELD.width / 2, 280 + i * 26);
    });
    ctx.textAlign = 'left';
  }

  function drawOutcome(state) {
    const o = state.outcome;
    ctx.fillStyle = 'rgba(5, 8, 12, 0.92)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = o.result === 'VICTORY' ? PALETTE.good : PALETTE.bad;
    ctx.font = TITLE_FONT;
    ctx.fillText(o.result === 'VICTORY' ? 'THE MOUNTAIN LETS YOU GO' : 'THE RUN ENDS HERE', FIELD.width / 2, 200);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    const outcomeLine = o.result === 'VICTORY'
      ? `OUTCOME: VICTORY — ${o.cause}`
      : `OUTCOME: DIED — ${o.cause}`;
    wrapText(ctx, outcomeLine, 900).forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 250 + i * 26));
    const stats = [
      `Seed ${state.seed} · Quest: ${state.quest.name} (${state.quest.short})`,
      `Turns ${o.turns} · Regions seen ${o.regions}/9 · Encounters met ${state.encountersMet} · Gear found ${state.gearTaken}`,
      `Gear carried home: ${o.gear.length === 0 ? 'none' : o.gear.map((g) => (g === 'rations' ? `Rations x${state.rations}` : GEAR[g].name)).join(', ')}`,
      `Clue: ${state.clueFound ? 'found — the shrine spoke true' : 'never found'}`,
      '',
      'Press R to climb again on this seed — N for a new mountain.',
    ];
    stats.forEach((line, i) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(line, FIELD.width / 2, 320 + i * 26);
    });
    ctx.textAlign = 'left';
  }

  function draw(state, screen) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Title bar.
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px "IBM Plex Mono", "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = UI_FONT;
    ctx.fillText('an ASCII roguelike · nine regions · one quest · keyboard turns', 340, 30);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(16, 44, FIELD.width - 32, 1);

    drawMap(state);
    drawPanel(state);
    drawLog(state);

    // Help + credits: always on screen, so every screenshot carries them.
    ctx.fillStyle = PALETTE.dim;
    ctx.font = UI_FONT;
    ctx.fillText('Arrows/WASD move · . wait · 1/2/3 choose · Esc step back · R retry · N new seed', 16, 690);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Credits: original ASCII roguelike by Krwanz for make.fun — no external art, no assets, no network.', 16, 708);

    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (state.encounter !== null) drawModal(state.encounter.title, state.encounter.text, state.encounter.choices, PALETTE.creature);
    else if (state.summit !== null) drawModal(state.summit.title, state.summit.text, state.summit.choices, PALETTE.target);
    else if (screen === SCREEN_OVER && state.outcome !== null) drawOutcome(state);
  }

  return { draw };
}
