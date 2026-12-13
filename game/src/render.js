// Banner of the Ember Vale — every pixel drawn with canvas 2D calls.
// No images, no gradients, no fonts to load: terrain, unit tokens,
// range highlights, the turn-order strip, forecast card and overlays
// are all plain paths, arcs, rects and text, so the same render()
// runs in the browser and in the screenshot recorder (tools/).

import {
  COLS, ROWS, terrainAt, unitAt, unitById, aliveSide,
  reachableTiles, attackTilesFrom, threatTiles, forecast, score, grade,
} from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD = { x: 24, y: 84, tile: 64 };
BOARD.w = COLS * BOARD.tile;
BOARD.h = ROWS * BOARD.tile;

const INK = '#f3ead8';
const DIM = '#b8c4c9';
const GOLD = '#ffd75e';
const EMBER = '#ff9a3c';
const PLAYER = '#2ec4b6';
const ENEMY = '#e4572e';

const HERO_COLORS = { dawnblade: '#2ec4b6', longbow: '#7bc950', sage: '#b388eb', cleric: '#ffd75e', scout: '#4cc9f0' };
const FOE_COLORS = { husk: '#9a8c7a', slinger: '#e4572e', brute: '#8d3b2f', hexer: '#7b5ea7', captain: '#c0392b', warden: '#922b21' };

function text(ctx, s, x, y, size, color, align = 'left', bold = false, serif = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${serif ? 'Georgia, serif' : 'Verdana, sans-serif'}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function wrap(ctx, s, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `${size}px Verdana, sans-serif`;
  const words = s.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color);
      line = word; cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color);
  return cy + lineHeight;
}

function panel(ctx, x, y, w, h, fill = '#1d2b36', edge = '#3d5a66') {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function tileCenter(x, y) {
  return [BOARD.x + x * BOARD.tile + BOARD.tile / 2, BOARD.y + y * BOARD.tile + BOARD.tile / 2];
}

function drawTerrain(ctx, state) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD.x + x * BOARD.tile;
    const py = BOARD.y + y * BOARD.tile;
    const ch = state.grid[y][x];
    const checker = (x + y) % 2 === 0;
    const base = {
      '.': checker ? '#7fae5a' : '#749f52',
      '=': checker ? '#c9b083' : '#bfa578',
      F: checker ? '#4e7d46' : '#47723f',
      H: checker ? '#a8a06b' : '#9c945f',
      '#': '#8d99ae',
      '~': checker ? '#3a7ca5' : '#35729a',
      M: '#6c757d',
    }[ch];
    ctx.fillStyle = base;
    ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
    ctx.strokeStyle = 'rgba(20,30,20,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, BOARD.tile - 1, BOARD.tile - 1);

    if (ch === 'F') { // pine trees
      for (const [ox, oy, s] of [[20, 26, 15], [42, 20, 12], [32, 44, 13]]) {
        ctx.fillStyle = '#2d5a34';
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy - s);
        ctx.lineTo(px + ox - s * 0.7, py + oy + s * 0.7);
        ctx.lineTo(px + ox + s * 0.7, py + oy + s * 0.7);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5a4030';
        ctx.fillRect(px + ox - 2, py + oy + s * 0.6, 4, 6);
      }
    } else if (ch === 'H') { // hill contour + peak
      ctx.strokeStyle = 'rgba(90,80,40,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px + 32, py + 40, 20, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + 32, py + 40, 11, Math.PI, Math.PI * 2); ctx.stroke();
      text(ctx, '+1 ATK', px + 32, py + 54, 10, '#4a4426', 'center', true);
    } else if (ch === '~') { // river waves
      ctx.strokeStyle = 'rgba(220,240,255,0.75)';
      ctx.lineWidth = 2;
      for (const oy of [20, 36, 50]) {
        ctx.beginPath();
        ctx.arc(px + 18, py + oy, 8, Math.PI, Math.PI * 2);
        ctx.arc(px + 38, py + oy, 8, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    } else if (ch === '#') { // fort battlements
      ctx.fillStyle = '#6c7a89';
      ctx.fillRect(px + 8, py + 14, 48, 40);
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 6, 8, 10);
      ctx.fillStyle = '#3d4754';
      ctx.fillRect(px + 26, py + 34, 12, 20);
      ctx.fillStyle = EMBER;
      ctx.beginPath();
      ctx.moveTo(px + 32, py + 8); ctx.lineTo(px + 44, py + 12); ctx.lineTo(px + 32, py + 16);
      ctx.closePath(); ctx.fill();
    } else if (ch === 'M') { // crag
      ctx.fillStyle = '#565e66';
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 54); ctx.lineTo(px + 32, py + 12); ctx.lineTo(px + 54, py + 54);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8ecef';
      ctx.beginPath();
      ctx.moveTo(px + 26, py + 24); ctx.lineTo(px + 32, py + 12); ctx.lineTo(px + 38, py + 24);
      ctx.closePath(); ctx.fill();
    } else if (ch === '.') { // meadow tufts, deterministic per tile
      ctx.strokeStyle = 'rgba(50,90,40,0.55)';
      ctx.lineWidth = 2;
      const seed = (x * 7 + y * 13) % 20;
      for (const ox of [14 + seed, 40 - seed]) {
        ctx.beginPath();
        ctx.moveTo(px + ox, py + 50); ctx.lineTo(px + ox - 3, py + 40);
        ctx.moveTo(px + ox + 4, py + 50); ctx.lineTo(px + ox + 7, py + 41);
        ctx.stroke();
      }
    }
  }
}

function drawHighlights(ctx, state, ui) {
  if (state.danger && state.phase === 'player') {
    // Enemy threat zone: every tile some foe could strike next phase.
    const threatened = new Map();
    for (const foe of aliveSide(state, 'enemy')) {
      for (const tile of threatTiles(state, foe).values()) threatened.set(tile.x + ',' + tile.y, tile);
    }
    for (const tile of threatened.values()) {
      ctx.fillStyle = 'rgba(155,89,182,0.30)';
      ctx.fillRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.strokeStyle = 'rgba(200,140,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(BOARD.x + tile.x * BOARD.tile + 6, BOARD.y + (tile.y + 1) * BOARD.tile - 6);
      ctx.lineTo(BOARD.x + (tile.x + 1) * BOARD.tile - 6, BOARD.y + tile.y * BOARD.tile + 6);
      ctx.stroke();
    }
  }
  const selected = unitById(state, state.selectedId);
  if (state.phase === 'player' && selected && selected.alive && !selected.acted) {
    if (!selected.moved) {
      for (const tile of reachableTiles(state, selected).values()) {
        ctx.fillStyle = 'rgba(64,156,255,0.52)';
        ctx.fillRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
        ctx.strokeStyle = 'rgba(140,205,255,0.9)';
        ctx.lineWidth = 1;
        ctx.strokeRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      }
    }
    // Attack range ring from where the hero stands now.
    for (const tile of attackTilesFrom(state, selected)) {
      ctx.fillStyle = 'rgba(255,70,50,0.42)';
      ctx.fillRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.strokeStyle = 'rgba(255,140,120,0.95)';
      ctx.lineWidth = 1;
      ctx.strokeRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
    }
    if (selected.heal) {
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const d = Math.abs(tx - selected.x) + Math.abs(ty - selected.y);
        if (d >= selected.healRange[0] && d <= selected.healRange[1]) {
          ctx.strokeStyle = 'rgba(120,255,150,0.95)';
          ctx.lineWidth = 3;
          ctx.strokeRect(BOARD.x + tx * BOARD.tile + 5, BOARD.y + ty * BOARD.tile + 5, BOARD.tile - 10, BOARD.tile - 10);
        }
      }
    }
  }
  if (state.phase === 'enemy' && state.activeEnemyId) {
    const foe = unitById(state, state.activeEnemyId);
    if (foe && foe.alive) {
      for (const tile of attackTilesFrom(state, foe)) {
        ctx.fillStyle = 'rgba(255,70,50,0.30)';
        ctx.fillRect(BOARD.x + tile.x * BOARD.tile + 2, BOARD.y + tile.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      }
    }
  }
  // Hover / keyboard cursor: corner brackets.
  const cur = ui.hover ?? state.cursor;
  if (cur) {
    const px = BOARD.x + cur.x * BOARD.tile;
    const py = BOARD.y + cur.y * BOARD.tile;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    for (const [cx, cy, sx, sy] of [[px + 3, py + 3, 1, 1], [px + BOARD.tile - 3, py + 3, -1, 1],
      [px + 3, py + BOARD.tile - 3, 1, -1], [px + BOARD.tile - 3, py + BOARD.tile - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 12, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * 12);
      ctx.stroke();
    }
  }
}

function drawUnit(ctx, state, unit, ui) {
  const [cx, cy] = tileCenter(unit.x, unit.y);
  const color = unit.side === 'player' ? HERO_COLORS[unit.kind] : FOE_COLORS[unit.kind];
  const big = unit.kind === 'brute' || unit.boss;
  const r = big ? 22 : 19;
  const dimmed = unit.acted && state.phase === 'player' && unit.side === 'player';

  ctx.globalAlpha = dimmed ? 0.55 : 1;
  // shadow + token base ring in side colour
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r - 2, r * 0.9, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? PLAYER : ENEMY;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

  // cloak / body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 4);
  ctx.lineTo(cx - r * 0.62, cy + r * 0.78);
  ctx.lineTo(cx + r * 0.62, cy + r * 0.78);
  ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = unit.side === 'player' ? '#f2c99a' : '#cbb9a0';
  ctx.beginPath(); ctx.arc(cx, cy - 9, 8.5, 0, Math.PI * 2); ctx.fill();
  // hair / hood / horns
  if (unit.side === 'player') {
    ctx.fillStyle = '#4a3220';
    ctx.beginPath(); ctx.arc(cx, cy - 12, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#e8dcc3';
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 6, cy - 15); ctx.lineTo(cx + s * 13, cy - 22);
      ctx.stroke();
    }
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(cx - 5, cy - 11, 3, 3); ctx.fillRect(cx + 2, cy - 11, 3, 3);
  }
  // weapon, by class
  ctx.strokeStyle = '#e8ecef';
  ctx.lineWidth = 3;
  if (unit.kind === 'dawnblade' || unit.kind === 'captain' || unit.kind === 'warden') {
    ctx.beginPath(); ctx.moveTo(cx + 12, cy + 12); ctx.lineTo(cx + 20, cy - 12); ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(cx + 9, cy + 6); ctx.lineTo(cx + 16, cy + 10); ctx.stroke();
  } else if (unit.kind === 'longbow' || unit.kind === 'slinger') {
    ctx.strokeStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(cx + 13, cy + 2, 12, -Math.PI * 0.55, Math.PI * 0.55); ctx.stroke();
    ctx.strokeStyle = '#e8ecef'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + 13 + 12 * Math.cos(-Math.PI * 0.55), cy + 2 + 12 * Math.sin(-Math.PI * 0.55));
    ctx.lineTo(cx + 13 + 12 * Math.cos(Math.PI * 0.55), cy + 2 + 12 * Math.sin(Math.PI * 0.55)); ctx.stroke();
  } else if (unit.kind === 'sage' || unit.kind === 'hexer') {
    ctx.strokeStyle = '#6b4a2b';
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 14); ctx.lineTo(cx + 16, cy - 14); ctx.stroke();
    ctx.fillStyle = unit.kind === 'sage' ? EMBER : '#b388eb';
    ctx.beginPath(); ctx.arc(cx + 16, cy - 16, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'cleric') {
    ctx.strokeStyle = '#6b4a2b';
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 12); ctx.lineTo(cx + 14, cy - 8); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(cx + 9, cy - 16, 10, 11);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(cx + 12, cy - 13, 4, 5);
  } else if (unit.kind === 'scout' || unit.kind === 'husk') {
    ctx.beginPath(); ctx.moveTo(cx + 11, cy + 10); ctx.lineTo(cx + 19, cy - 2); ctx.stroke();
  } else if (unit.kind === 'brute') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 13); ctx.lineTo(cx + 20, cy - 10); ctx.stroke();
  }
  if (unit.boss) { // crown
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 18); ctx.lineTo(cx - 9, cy - 26); ctx.lineTo(cx - 3, cy - 20);
    ctx.lineTo(cx, cy - 28); ctx.lineTo(cx + 3, cy - 20); ctx.lineTo(cx + 9, cy - 26);
    ctx.lineTo(cx + 9, cy - 18); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // HP bar, then a name pill, both inside the tile
  const bw = 44;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - bw / 2, cy + r + 1, bw, 5);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7bc950' : frac > 0.25 ? '#ffb703' : '#e4572e';
  ctx.fillRect(cx - bw / 2, cy + r + 1, bw * frac, 5);
  const shortName = unit.name.split(' ').pop();
  ctx.font = '700 11px Verdana, sans-serif';
  const nameW = ctx.measureText(shortName).width + 10;
  ctx.fillStyle = 'rgba(10,18,24,0.72)';
  ctx.fillRect(cx - nameW / 2, cy + r + 7, nameW, 14);
  text(ctx, shortName, cx, cy + r + 14, 11, '#ffffff', 'center', true);
  text(ctx, `${unit.hp}`, cx, cy - r - 8, 12, '#ffffff', 'center', true);

  if (state.selectedId === unit.id && state.phase === 'player') {
    const pulse = 3 + Math.sin((ui.time ?? 0) * 5) * 1.5;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + pulse + 3, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.activeEnemyId === unit.id && state.phase === 'enemy') {
    ctx.strokeStyle = '#ff5340';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.forecastId === unit.id) {
    ctx.strokeStyle = '#ff5340';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.stroke();
    text(ctx, 'TARGET', cx, cy - r - 22, 12, '#ff8a7a', 'center', true);
  }
  if (dimmed) text(ctx, 'DONE', cx, cy + 2, 11, '#ffffff', 'center', true);
}

function button(ctx, hits, id, x, y, w, h, label, fill, ink = '#14202a') {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  text(ctx, label, x + w / 2, y + h / 2, 16, ink, 'center', true);
  hits.push({ id, x, y, w, h });
}

function drawSidebar(ctx, state, ui, hits) {
  const x = 816, w = 440;
  panel(ctx, x, 84, w, 576);
  let y = 108;
  text(ctx, state.title, x + 18, y, 21, GOLD, 'left', true, true); y += 26;
  const phaseLabel = state.phase === 'player' ? 'YOUR PHASE'
    : state.phase === 'enemy' ? 'ENEMY PHASE'
    : state.phase === 'lost' ? 'DEFEAT' : 'VICTORY';
  const phaseColor = state.phase === 'player' ? PLAYER : state.phase === 'enemy' ? '#ff8a7a' : GOLD;
  ctx.fillStyle = phaseColor;
  ctx.fillRect(x + 18, y - 13, 224, 26);
  text(ctx, `TURN ${state.turn} · ${phaseLabel}`, x + 130, y, 14, '#14202a', 'center', true);
  text(ctx, `Heroes ${aliveSide(state, 'player').length}  vs  Foes ${aliveSide(state, 'enemy').length}`,
    x + w - 18, y, 15, INK, 'right', true);
  y += 28;
  y = wrap(ctx, 'Objective: ' + state.objective, x + 18, y, w - 36, 14, DIM, 18) + 4;

  // Turn order strip: heroes act in any order, then foes top to bottom.
  text(ctx, 'TURN ORDER', x + 18, y, 13, GOLD, 'left', true); y += 20;
  const order = [...state.units.filter((u) => u.side === 'player'),
    ...state.units.filter((u) => u.side === 'enemy')];
  let chipX = x + 18;
  for (const u of order) {
    const label = u.alive ? u.name.split(' ').pop() : '✕';
    const chipW = Math.max(38, label.length * 8 + 14);
    if (chipX + chipW > x + w - 14) { chipX = x + 18; y += 30; }
    const active = (state.phase === 'player' && state.selectedId === u.id) ||
      (state.phase === 'enemy' && state.activeEnemyId === u.id);
    ctx.fillStyle = !u.alive ? '#333c42' : active ? GOLD
      : u.side === 'player' ? (u.acted ? '#2a4a4a' : '#1f6f66') : '#6e3524';
    ctx.fillRect(chipX, y - 12, chipW, 24);
    text(ctx, label, chipX + chipW / 2, y, 12, active ? '#14202a' : INK, 'center', true);
    chipX += chipW + 6;
  }
  y += 36;

  // Focus card: forecast target, else hovered/selected unit, else terrain.
  const selected = unitById(state, state.selectedId);
  const hoverUnit = ui.hover ? unitAt(state, ui.hover.x, ui.hover.y) : null;
  const focus = unitById(state, state.forecastId) ?? hoverUnit ?? selected;
  panel(ctx, x + 14, y, w - 28, 118, '#243845', '#4a6a78');
  if (focus && focus.alive) {
    const color = focus.side === 'player' ? HERO_COLORS[focus.kind] : FOE_COLORS[focus.kind];
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 48, y + 36, 20, 0, Math.PI * 2); ctx.fill();
    text(ctx, focus.glyph, x + 48, y + 37, 20, '#14202a', 'center', true, true);
    text(ctx, `${focus.name} · Lv ${focus.level}`, x + 80, y + 24, 19, INK, 'left', true, true);
    text(ctx, focus.cls + (focus.boss ? ' · BOSS' : '') + (focus.role ? ' — ' + focus.role : ''),
      x + 80, y + 46, 13, DIM);
    const ground = terrainAt(state, focus.x, focus.y);
    text(ctx, `HP ${focus.hp}/${focus.maxHp}   ATK ${focus.atk}   DEF ${focus.def}   MOVE ${focus.move}   RANGE ${focus.range[0]}-${focus.range[1]}`,
      x + 24, y + 74, 15, INK, 'left', true);
    text(ctx, `On ${ground.name}` +
      (ground.def ? ` (+${ground.def} DEF, +${ground.avoid} avoid)` : '') +
      (ground.heal ? `, heals ${ground.heal}/turn` : '') +
      (focus.heal ? ` · Heal ${focus.heal} at ${focus.healRange[0]}-${focus.healRange[1]}` : ''),
      x + 24, y + 96, 13, DIM);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 24, y + 106, w - 76, 7);
    ctx.fillStyle = focus.side === 'player' ? PLAYER : ENEMY;
    ctx.fillRect(x + 24, y + 106, (w - 76) * (focus.hp / focus.maxHp), 7);
  }
  y += 130;

  // Combat forecast, when a target is chosen.
  const target = unitById(state, state.forecastId);
  if (target && selected && target.alive && state.phase === 'player') {
    const f = forecast(state, selected, target);
    panel(ctx, x + 14, y, w - 28, 92, '#3a2a22', EMBER);
    text(ctx, `FORECAST  ${selected.name} → ${target.name}`, x + 24, y + 20, 16, GOLD, 'left', true);
    text(ctx, `Damage ${f.damage}${f.kills ? '  (LETHAL!)' : ''}   Hit ${f.hit}%   Crit ${f.crit}%`,
      x + 24, y + 44, 16, INK, 'left', true);
    text(ctx, f.counter
      ? `Counter: ${f.counter.damage} damage at ${f.counter.hit}% — click again / Enter to strike`
      : 'No counterattack — click again / Enter to strike',
      x + 24, y + 68, 13, DIM);
    y += 104;
  } else {
    // Legend, so ranges read at a glance in screenshots.
    const legend = [
      ['rgba(64,156,255,0.85)', 'Blue = move range'],
      ['rgba(255,70,50,0.85)', 'Red = attack range'],
      ['#4e7d46', 'Forest +DEF/avoid'],
      ['#a8a06b', 'Hill +1 ATK, +hit'],
    ];
    legend.forEach(([color, label], i) => {
      const lx = x + 18 + (i % 2) * 212;
      const ly = y + 12 + Math.floor(i / 2) * 26;
      ctx.fillStyle = color;
      ctx.fillRect(lx, ly - 9, 18, 18);
      text(ctx, label, lx + 26, ly, 13, DIM);
    });
    y += 66;
  }

  // Battle log, last lines.
  text(ctx, 'BATTLE LOG', x + 18, y, 13, GOLD, 'left', true); y += 20;
  const logLines = state.forecastId ? state.log.slice(-2) : state.log.slice(-3);
  for (const line of logLines) {
    y = wrap(ctx, '· ' + line, x + 18, y, w - 36, 13, DIM, 17);
  }

  // Buttons pinned to the sidebar foot.
  const by = 84 + 576 - 58;
  if (state.phase === 'player') {
    button(ctx, hits, 'end', x + 14, by, 196, 44, 'END TURN  (E)', GOLD);
    button(ctx, hits, 'wait', x + 222, by, 104, 44, 'Wait', '#3d5a66', INK);
    button(ctx, hits, 'help', x + 338, by, 88, 44, 'Help', '#3d5a66', INK);
  } else if (state.phase === 'chapterWon') {
    button(ctx, hits, 'next', x + 14, by, 260, 44, 'NEXT CHAPTER  →', GOLD);
    button(ctx, hits, 'help', x + 286, by, 140, 44, 'Help', '#3d5a66', INK);
  } else if (state.phase === 'won' || state.phase === 'lost') {
    button(ctx, hits, 'restart', x + 14, by, 260, 44, 'PLAY AGAIN  (R)', GOLD);
    button(ctx, hits, 'help', x + 286, by, 140, 44, 'Help', '#3d5a66', INK);
  } else {
    button(ctx, hits, 'help', x + 338, by, 88, 44, 'Help', '#3d5a66', INK);
  }
}

function drawOverlay(ctx, state, ui) {
  if (ui.help) {
    ctx.fillStyle = 'rgba(10,16,22,0.88)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 290, 90, 700, 540, '#1d2b36', GOLD);
    text(ctx, 'How to command the banner', 640, 132, 30, GOLD, 'center', true, true);
    const lines = [
      'Click a hero (or Tab / 1-5), then a blue tile to move.',
      'Red tiles are attack range from where the hero stands.',
      'Click a foe in range to see the forecast; click again to strike.',
      'Pell the cleric clicks a wounded ally in green range to heal.',
      'Forest: +1 DEF, +20 avoid.  Hill: +1 ATK, +10 hit.  Fort: heals.',
      'Archers cannot shoot adjacent foes — keep Tovin at 2-3 tiles.',
      'Defenders counterattack if you end inside their range.',
      'Keys: Arrows/WASD cursor · Enter confirm · E end turn',
      'Esc cancel / undo move · X enemy threat zone · H help',
      'M mute · R restart campaign',
      'Win all three chapters. Heroes keep levels between chapters;',
      'the fallen return at level 1, so keep your veterans alive.',
    ];
    lines.forEach((line, i) => text(ctx, line, 640, 186 + i * 36, 19, INK, 'center'));
    text(ctx, 'Press H or click Help to return', 640, 596, 16, DIM, 'center', true);
    return;
  }
  if (state.phase === 'chapterWon' || state.phase === 'won' || state.phase === 'lost') {
    ctx.fillStyle = 'rgba(10,16,22,0.55)';
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
    panel(ctx, 150, 220, 540, 300, '#1d2b36', GOLD);
    const won = state.phase !== 'lost';
    text(ctx, state.phase === 'won' ? 'THE VALE IS FREE!' : won ? 'CHAPTER WON!' : 'THE BANNER FALLS',
      420, 272, 38, won ? GOLD : '#ff8a7a', 'center', true, true);
    text(ctx, state.phase === 'won'
      ? `Campaign cleared · Score ${score(state)} · Grade ${grade(state)}`
      : won ? `${state.title} cleared in ${state.turn} turns (par ${state.par})`
      : 'The Ashen Host keeps the vale... this time.',
      420, 316, 18, INK, 'center');
    text(ctx, `Foes defeated ${state.stats.kills} · Heroes fallen ${state.stats.losses} · Heals ${state.stats.heals}`,
      420, 352, 17, DIM, 'center');
    text(ctx, `Survivors: ${aliveSide(state, 'player').map((u) => `${u.name} Lv${u.level}`).join(' · ') || 'none'}`,
      420, 384, 16, DIM, 'center');
    text(ctx, state.phase === 'chapterWon' ? 'Click NEXT CHAPTER or press Enter'
      : 'Click PLAY AGAIN or press R', 420, 440, 18, GOLD, 'center', true);
  }
}

export function render(ctx, state, ui = {}) {
  const hits = [];
  ctx.fillStyle = '#16202b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title bar
  text(ctx, 'BANNER OF THE EMBER VALE', 24, 36, 30, GOLD, 'left', true, true);
  text(ctx, 'turn-based tactics · 3 chapters · keyboard + mouse', 24, 64, 14, DIM);
  text(ctx, `Score ${score(state)}`, VIEW_W - 24, 36, 20, INK, 'right', true);
  text(ctx, ui.muted ? 'muted (M)' : 'sound on (M)', VIEW_W - 24, 62, 13, DIM, 'right');

  // Board frame
  ctx.fillStyle = '#0f171f';
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
  drawTerrain(ctx, state);
  drawHighlights(ctx, state, ui);
  for (const unit of state.units) if (unit.alive) drawUnit(ctx, state, unit, ui);

  // Floating combat text
  for (const f of state.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    text(ctx, f.text, cx, cy - 44 - f.age * 26, 20, f.color, 'center', true);
    ctx.globalAlpha = 1;
  }

  drawSidebar(ctx, state, ui, hits);

  // Bottom hint bar
  const hint = state.phase === 'player'
    ? 'Click hero → blue tile moves · red = attack range · click foe = forecast, again = strike · X threat zone · E end turn'
    : state.phase === 'enemy' ? 'The Ashen Host is moving...'
    : 'Enter / R to continue';
  text(ctx, hint, 24, 688, 15, DIM);

  drawOverlay(ctx, state, ui);
  return hits;
}
