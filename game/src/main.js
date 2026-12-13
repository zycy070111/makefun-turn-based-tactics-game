// Browser shell: canvas sizing, mouse + keyboard input, the enemy
// phase timer and floater animation. All rules live in engine.js;
// this file only translates clicks and keys into engine calls.

import {
  createGame, unitAt, unitById, aliveSide, reachableTiles, targetsFrom,
  healTargetsFrom, moveUnit, performAttack, performHeal, waitUnit,
  endPlayerPhase, enemyStep, nextChapter, advanceSelection, undoMove, COLS, ROWS,
} from './engine.js';
import { render, BOARD, VIEW_W, VIEW_H } from './render.js';
import { PRESETS } from './presets.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261214;
const shot = params.get('shot');
let state = shot && PRESETS[shot] ? PRESETS[shot]() : createGame(seed);
const ui = { hover: null, time: 0, help: false, muted: false };
let hits = [];
let enemyTimer = 0;
let lastPhase = state.phase;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function announce() {
  const last = state.log[state.log.length - 1] ?? '';
  status.textContent = `${state.title}. Turn ${state.turn}, ${state.phase} phase. ${last}`;
}

function afterAction() {
  announce();
  if (state.phase === 'player' && aliveSide(state, 'player').every((u) => u.acted)) {
    endPlayerPhase(state);
    sfx.enemy();
    announce();
  }
  if (state.phase === 'won' || state.phase === 'chapterWon') sfx.win();
  if (state.phase === 'lost') sfx.lose();
}

function selected() { return unitById(state, state.selectedId); }

function clickTile(x, y) {
  if (state.phase !== 'player' || ui.help) return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const hero = selected();

  if (clicked && clicked.side === 'enemy') {
    if (hero && !hero.acted && targetsFrom(state, hero).includes(clicked)) {
      if (state.forecastId === clicked.id) {
        performAttack(state, hero, clicked);
        sfx.strike();
        if (state.phase === 'player') advanceSelection(state);
        afterAction();
      } else {
        state.forecastId = clicked.id;
        sfx.select();
      }
    } else {
      state.forecastId = null;
    }
    return;
  }

  if (clicked && clicked.side === 'player') {
    // Cleric healing a wounded ally in range takes priority over selecting.
    if (hero && hero.heal && !hero.acted && clicked.id !== hero.id &&
        healTargetsFrom(state, hero).includes(clicked)) {
      performHeal(state, hero, clicked);
      sfx.heal();
      advanceSelection(state);
      afterAction();
      return;
    }
    if (!clicked.acted) {
      state.selectedId = clicked.id;
      state.forecastId = null;
      sfx.select();
    }
    return;
  }

  // Empty tile: move the selected hero there if it is in blue range.
  if (hero && !hero.acted && !hero.moved &&
      reachableTiles(state, hero).has(x + ',' + y)) {
    moveUnit(state, hero, x, y);
    state.forecastId = null;
    sfx.move();
    announce();
  } else {
    state.forecastId = null;
  }
}

function pressButton(id) {
  if (id === 'help') { ui.help = !ui.help; return; }
  if (ui.help) return;
  if (id === 'end' && state.phase === 'player') {
    endPlayerPhase(state); sfx.enemy(); announce();
  } else if (id === 'wait' && state.phase === 'player') {
    const hero = selected();
    if (hero && !hero.acted) { waitUnit(state, hero); sfx.select(); afterAction(); }
  } else if (id === 'next' && state.phase === 'chapterWon') {
    state = nextChapter(state); sfx.turn(); announce();
  } else if (id === 'restart') {
    state = createGame(seed); sfx.turn(); announce();
  }
}

function toView(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW_W / rect.width,
    y: (event.clientY - rect.top) * VIEW_H / rect.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toView(event);
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  ui.hover = tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  canvas.style.cursor = hits.some((h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h)
    ? 'pointer' : 'crosshair';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toView(event);
  const hit = hits.find((h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h);
  if (hit) { pressButton(hit.id); return; }
  if (ui.help) { ui.help = false; return; }
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) clickTile(tx, ty);
});

addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) event.preventDefault();
  if (k === 'h') { ui.help = !ui.help; return; }
  if (k === 'm') { ui.muted = !isMuted(); setMuted(ui.muted); return; }
  if (k === 'r') { state = createGame(seed); announce(); return; }
  if (ui.help) { if (k === 'escape') ui.help = false; return; }

  const move = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
  if (move) {
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + move[0])),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + move[1])),
    };
    ui.hover = null;
    return;
  }
  if (k === 'enter' || k === ' ') {
    if (state.phase === 'chapterWon') pressButton('next');
    else if (state.phase === 'won' || state.phase === 'lost') pressButton('restart');
    else clickTile(state.cursor.x, state.cursor.y);
  } else if (k === 'e') pressButton('end');
  else if (k === 'x') { state.danger = !state.danger; sfx.select(); }
  else if (k === 'escape') {
    if (state.forecastId) state.forecastId = null;
    else if (selected() && undoMove(state, selected())) sfx.move();
  }
  else if (k === 'tab' && state.phase === 'player') {
    const ready = aliveSide(state, 'player').filter((u) => !u.acted);
    if (ready.length) {
      const i = ready.findIndex((u) => u.id === state.selectedId);
      const next = ready[(i + 1) % ready.length];
      state.selectedId = next.id;
      state.cursor = { x: next.x, y: next.y };
      state.forecastId = null;
      sfx.select();
    }
  } else if (/^[1-5]$/.test(k) && state.phase === 'player') {
    const hero = unitById(state, 'p' + (Number(k) - 1));
    if (hero && hero.alive && !hero.acted) {
      state.selectedId = hero.id;
      state.cursor = { x: hero.x, y: hero.y };
      state.forecastId = null;
      sfx.select();
    }
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  for (const f of state.floaters) f.age += dt;
  state.floaters = state.floaters.filter((f) => f.age < 1.4);

  if (state.phase === 'enemy' && !shot) {
    enemyTimer += dt;
    if (enemyTimer > 0.72) {
      enemyTimer = 0;
      enemyStep(state);
      sfx.strike();
      announce();
      if (state.phase === 'player') sfx.turn();
      if (state.phase === 'lost') sfx.lose();
    }
  }
  if (state.phase !== lastPhase) { lastPhase = state.phase; announce(); }
  hits = render(ctx, state, ui);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
