// Deterministic screenshot states, shared by the browser shell
// (?shot=battle|forecast|boss|victory) and tools/record-shots.mjs.
// Each is built through the real engine, then posed mid-story so the
// screenshots show a grid, move + attack ranges, the turn order and
// an enemy force on a map that ends.

import { createGame, unitById } from './engine.js';

function place(state, id, x, y, hp) {
  const u = unitById(state, id);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function battle() {
  const s = createGame(20261214, 0);
  s.turn = 3;
  place(s, 'p0', 5, 4, 26);            // Mira on the road, west bank
  place(s, 'p1', 4, 3, 22);            // Tovin selected: blue move, red 2-3 ring
  place(s, 'p2', 4, 5, 18);
  place(s, 'p3', 3, 6, 22);
  place(s, 'p4', 5, 2, 21);
  place(s, 'e0', 8, 3, 14);
  place(s, 'e3', 7, 6, 20);
  unitById(s, 'p4').acted = true;      // Wren already moved: DONE token
  s.selectedId = 'p1';
  s.cursor = { x: 4, y: 3 };
  s.log = [
    'Wren darts through the pines and holds position.',
    'Mira hits Rook for 7.',
    'Tovin is ready: blue tiles move, red tiles are bow range 2-3.',
  ];
  s.floaters = [{ x: 8, y: 3, text: '-7', color: '#ffffff', age: 0.25 }];
  return s;
}

function forecastShot() {
  const s = createGame(20261215, 0);
  s.turn = 4;
  place(s, 'p0', 8, 4, 24);            // Mira beside Old Slag the brute
  place(s, 'p1', 5, 3, 22);
  place(s, 'p2', 6, 5, 16);
  place(s, 'p3', 5, 6, 22);
  place(s, 'p4', 7, 2, 19);
  place(s, 'e5', 9, 4, 13);            // brute, forecast target
  place(s, 'e0', 8, 2, 9);
  const mira = unitById(s, 'p0');
  mira.moved = true; mira.level = 2; mira.atk += 1; mira.maxHp += 3;
  s.selectedId = 'p0';
  s.forecastId = 'e5';
  s.cursor = { x: 9, y: 4 };
  s.log = [
    'Sable hits Widow Lace for 9 — CRITICAL!',
    'Mira steps up to Old Slag. Check the forecast before striking.',
  ];
  s.floaters = [{ x: 10, y: 6, text: 'CRIT -9', color: '#ffd75e', age: 0.2 }];
  return s;
}

function boss() {
  const s = createGame(20261216, 2);
  s.turn = 5;
  place(s, 'p0', 5, 4, 22);
  place(s, 'p1', 3, 5, 15);
  place(s, 'p2', 7, 5, 13);
  place(s, 'p3', 5, 6, 19);
  place(s, 'p4', 4, 3, 17);
  for (const id of ['p0', 'p1', 'p2', 'p3', 'p4']) unitById(s, id).level = 3;
  const warden = s.units.find((u) => u.kind === 'warden');
  place(s, warden.id, 5, 2, 34);
  s.phase = 'enemy';
  s.activeEnemyId = warden.id;
  s.selectedId = 'p0';
  s.cursor = { x: 5, y: 2 };
  s.log = [
    '— Enemy phase, turn 5 —',
    'The Vale Warden descends from the Ember Fort!',
    'Its red ring reaches 1-2 tiles. Hold the hills!',
  ];
  s.floaters = [{ x: 5, y: 4, text: '-8', color: '#ffffff', age: 0.3 }];
  return s;
}

function victory() {
  const s = createGame(20261217, 2);
  s.turn = 8;
  place(s, 'p0', 5, 2, 18);
  place(s, 'p1', 4, 3, 12);
  place(s, 'p2', 6, 3, 9);
  place(s, 'p3', 5, 4, 16);
  place(s, 'p4', 4, 1, 14);
  for (const id of ['p0', 'p1', 'p2', 'p3', 'p4']) unitById(s, id).level = 4;
  for (const u of s.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
  s.phase = 'won';
  s.stats = { kills: 20, losses: 0, turns: 21, heals: 6 };
  s.selectedId = 'p0';
  s.cursor = { x: 5, y: 2 };
  s.log = [
    'Mira hits The Vale Warden for 9 — CRITICAL!',
    'The Vale Warden falls. The Ember Vale is free!',
  ];
  s.floaters = [{ x: 5, y: 1, text: 'DOWN', color: '#ffd75e', age: 0.2 }];
  return s;
}

export const PRESETS = { battle, forecast: forecastShot, boss, victory };
