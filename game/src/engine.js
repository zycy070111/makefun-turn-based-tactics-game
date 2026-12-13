// Banner of the Ember Vale — rules engine (no DOM, no rendering).
//
// A complete turn-based tactics game in one module: three hand-built
// grid maps, five named heroes against the Ashen Host, terrain that
// costs movement and grants defence, move/attack ranges computed by
// Dijkstra, combat forecasts with counterattacks, healing, experience
// and level-ups, and an enemy AI that picks its tile and target by
// expected damage, kill value, terrain and counterattack risk.
// The same module drives the browser shell, the screenshot presets
// and the headless simulator in tools/, so what is tested is what plays.

export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0 },
  '=': { name: 'Old Road', cost: 1, def: 0, avoid: 0 },
  F: { name: 'Pinewood', cost: 2, def: 1, avoid: 20 },
  H: { name: 'High Hill', cost: 2, def: 1, avoid: 10, high: true },
  '#': { name: 'Ember Fort', cost: 1, def: 2, avoid: 15, heal: 4 },
  '~': { name: 'River', cost: Infinity, def: 0, avoid: 0 },
  M: { name: 'Crag', cost: Infinity, def: 0, avoid: 0 },
};

// cls: display class, glyph drawn on the token, base stats.
// range is [min, max] Manhattan distance; heal is hit points restored.
export const CLASSES = {
  dawnblade: { cls: 'Dawnblade', glyph: 'M', hp: 40, atk: 13, def: 7, move: 5, range: [1, 1], hit: 92, crit: 8 },
  longbow: { cls: 'Longbow', glyph: 'T', hp: 32, atk: 12, def: 4, move: 5, range: [2, 3], hit: 90, crit: 12 },
  sage: { cls: 'Ember Sage', glyph: 'S', hp: 30, atk: 14, def: 3, move: 5, range: [1, 2], hit: 88, crit: 10 },
  cleric: { cls: 'Lantern Cleric', glyph: 'P', hp: 32, atk: 8, def: 5, move: 5, range: [1, 1], hit: 85, crit: 0, heal: 12, healRange: [1, 2] },
  scout: { cls: 'Thorn Scout', glyph: 'W', hp: 34, atk: 11, def: 5, move: 7, range: [1, 1], hit: 95, crit: 20 },
  husk: { cls: 'Ash Husk', glyph: 'h', hp: 18, atk: 8, def: 3, move: 4, range: [1, 1], hit: 85, crit: 4 },
  slinger: { cls: 'Cinder Slinger', glyph: 'c', hp: 15, atk: 7, def: 2, move: 5, range: [2, 2], hit: 86, crit: 6 },
  brute: { cls: 'Slag Brute', glyph: 'B', hp: 32, atk: 12, def: 5, move: 4, range: [1, 1], hit: 80, crit: 6 },
  hexer: { cls: 'Gloam Hexer', glyph: 'x', hp: 16, atk: 10, def: 2, move: 5, range: [1, 2], hit: 86, crit: 8 },
  captain: { cls: 'Ash Captain', glyph: 'A', hp: 38, atk: 13, def: 7, move: 5, range: [1, 1], hit: 90, crit: 10 },
  warden: { cls: 'Vale Warden', glyph: 'V', hp: 46, atk: 14, def: 8, move: 5, range: [1, 2], hit: 92, crit: 12 },
};

const HEROES = [
  { kind: 'dawnblade', name: 'Mira', role: 'Banner captain. Holds the line.' },
  { kind: 'longbow', name: 'Tovin', role: 'Shoots over the river, 2-3 tiles.' },
  { kind: 'sage', name: 'Sable', role: 'Ember magic at 1-2 tiles.' },
  { kind: 'cleric', name: 'Pell', role: 'Heals allies at 1-2 tiles.' },
  { kind: 'scout', name: 'Wren', role: 'Fastest feet, sharpest crits.' },
];

export const CHAPTERS = [
  {
    title: 'Chapter 1 · The Ford of Bells',
    objective: 'Rout the Ashen Host — defeat every enemy.',
    intro: 'Ash raiders hold the ford. Cross the river, use the pinewood, and break them.',
    par: 7,
    map: [
      '..FF....F...',
      '.F....~~..F.',
      '...H..~~....',
      '..=======#..',
      '.F.===~~....',
      '....==~~.F..',
      '..F...~~..H.',
      '.H....~~.F..',
      '...FF....F..',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 2]],
    enemies: [
      ['husk', 'Rook', 8, 3], ['husk', 'Vetch', 9, 5], ['slinger', 'Ember Imp', 10, 2],
      ['husk', 'Marrow', 8, 6], ['hexer', 'Widow Lace', 10, 6], ['brute', 'Old Slag', 9, 4],
    ],
  },
  {
    title: 'Chapter 2 · Pinewood Ambush',
    objective: 'Rout the ambush — defeat every enemy.',
    intro: 'The pines are full of cinders. Forest gives +1 DEF and +20 avoid: fight from the trees.',
    par: 8,
    map: [
      '.FF..M...FF.',
      'FF...MM..F..',
      '..F.H....F#.',
      '.F..===..F..',
      '...F===H....',
      '.H..===..FF.',
      '..FF....F...',
      '.F...MM...F.',
      '..FF.MM..FF.',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4]],
    enemies: [
      ['husk', 'Briar', 6, 2], ['slinger', 'Pip', 8, 1], ['hexer', 'Mother Moth', 9, 4],
      ['husk', 'Tallow', 6, 6], ['brute', 'Grind', 8, 5], ['slinger', 'Soot', 10, 7],
      ['captain', 'Captain Varg', 9, 2],
    ],
  },
  {
    title: 'Chapter 3 · The Ember Fort',
    objective: 'Defeat the Vale Warden and the garrison.',
    intro: 'The last banner flies over the fort. Take the high hills, heal on the fort, end it.',
    par: 9,
    map: [
      '..F..HH..F..',
      '.F...##...F.',
      '....H##H....',
      '..F..==..F..',
      '.H...==...H.',
      '....F==F....',
      '..F..==..F..',
      '.F.H....H.F.',
      '...F....F...',
    ],
    heroes: [[5, 8], [4, 7], [6, 7], [5, 7], [3, 8]],
    enemies: [
      ['husk', 'Gate Husk', 4, 4], ['husk', 'Wall Husk', 7, 4], ['slinger', 'Roof Slinger', 3, 2],
      ['hexer', 'Chapel Hex', 8, 2], ['brute', 'Fort Brute', 5, 3], ['captain', 'Captain Varg', 6, 3],
      ['warden', 'The Vale Warden', 5, 1],
    ],
  },
];

const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function nextRandom(state) {
  // mulberry32, state kept on the game so presets/sims are reproducible.
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeUnit(id, side, kind, name, x, y, carry) {
  const base = CLASSES[kind];
  const level = carry?.level ?? 1;
  const bonus = level - 1;
  const maxHp = base.hp + bonus * 3;
  return {
    id, side, kind, name, role: carry?.role ?? '',
    cls: base.cls, glyph: base.glyph,
    x, y, hp: carry?.hp != null ? Math.min(maxHp, carry.hp + 10) : maxHp, maxHp,
    atk: base.atk + bonus, def: base.def + Math.floor(bonus / 2),
    move: base.move, range: [...base.range], hit: base.hit, crit: base.crit,
    heal: base.heal ?? 0, healRange: base.healRange ? [...base.healRange] : null,
    level, xp: carry?.xp ?? 0,
    boss: kind === 'captain' || kind === 'warden',
    acted: false, moved: false, alive: true,
  };
}

export function createGame(seed = 20261214, chapter = 0, carryHeroes = null, totals = null) {
  const spec = CHAPTERS[chapter];
  const units = [];
  spec.heroes.forEach(([x, y], i) => {
    const hero = HEROES[i];
    units.push(makeUnit('p' + i, 'player', hero.kind, hero.name, x, y,
      carryHeroes ? { ...carryHeroes[i], role: hero.role } : { role: hero.role }));
  });
  spec.enemies.forEach(([kind, name, x, y], i) => {
    const u = makeUnit('e' + i, 'enemy', kind, name, x, y, null);
    if (chapter > 0) { // the Host hardens as the campaign goes on
      u.maxHp += chapter * 3; u.hp = u.maxHp; u.atk += chapter;
    }
    units.push(u);
  });
  return {
    seed, rngState: (seed >>> 0) || 1,
    chapter, title: spec.title, objective: spec.objective, intro: spec.intro, par: spec.par,
    grid: spec.map.map((row) => row.split('')),
    units, turn: 1, phase: 'player', // player | enemy | chapterWon | won | lost
    selectedId: 'p0', cursor: { x: spec.heroes[0][0], y: spec.heroes[0][1] },
    forecastId: null, enemyQueue: [], activeEnemyId: null,
    log: [spec.intro, 'Your move: select a hero, blue tiles are movement, red tiles are attack range.'],
    floaters: [], // {x,y,text,color,age} drawn by render, aged by the shell
    stats: totals ?? { kills: 0, losses: 0, turns: 0, heals: 0 },
    message: null, help: false, danger: false,
  };
}

export const unitById = (state, id) => state.units.find((u) => u.id === id) ?? null;
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
export const terrainAt = (state, x, y) => TERRAIN[state.grid[y][x]];
export const aliveSide = (state, side) => state.units.filter((u) => u.alive && u.side === side);

/** Dijkstra over terrain costs. Enemies block; allies may be passed, not landed on. */
export function reachableTiles(state, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curNode = best.get(key(cur.x, cur.y));
    if (cur.cost > curNode.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = terrainAt(state, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) {
        best.set(key(x, y), { x, y, cost, path: [...curNode.path, { x, y }] });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Cannot end on an ally's tile (own start tile stays, for "stay and act").
  for (const [k, tile] of best) {
    const occupant = unitAt(state, tile.x, tile.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

/** Tiles a unit could strike from (x, y): the red range ring. */
export function attackTilesFrom(state, unit, x = unit.x, y = unit.y) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x: tx, y: ty });
  }
  return tiles;
}

/** Every tile threatened after moving: union of attack rings over reachable tiles. */
export function threatTiles(state, unit) {
  const seen = new Map();
  for (const tile of reachableTiles(state, unit).values()) {
    for (const t of attackTilesFrom(state, unit, tile.x, tile.y)) seen.set(key(t.x, t.y), t);
  }
  return seen;
}

export function targetsFrom(state, unit, x = unit.x, y = unit.y) {
  return state.units.filter((u) => u.alive && u.side !== unit.side &&
    dist({ x, y }, u) >= unit.range[0] && dist({ x, y }, u) <= unit.range[1]);
}

export function healTargetsFrom(state, unit, x = unit.x, y = unit.y) {
  if (!unit.heal) return [];
  return state.units.filter((u) => u.alive && u.side === unit.side && u.id !== unit.id &&
    u.hp < u.maxHp && dist({ x, y }, u) >= unit.healRange[0] && dist({ x, y }, u) <= unit.healRange[1]);
}

function strikeNumbers(state, attacker, defender, fromX, fromY) {
  const atkGround = terrainAt(state, fromX, fromY);
  const defGround = terrainAt(state, defender.x, defender.y);
  const damage = Math.max(1, attacker.atk + (atkGround.high ? 1 : 0) - defender.def - defGround.def);
  const hit = Math.max(35, Math.min(100, attacker.hit + (atkGround.high ? 10 : 0) - defGround.avoid));
  return { damage, hit, crit: attacker.crit };
}

/** The forecast card: what happens if attacker strikes defender from (fromX, fromY). */
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const main = strikeNumbers(state, attacker, defender, fromX, fromY);
  const d = dist({ x: fromX, y: fromY }, defender);
  const canCounter = d >= defender.range[0] && d <= defender.range[1];
  const counter = canCounter
    ? strikeNumbers(state, defender, attacker, defender.x, defender.y)
    : null;
  // Counter numbers must price the attacker's ground, not the defender's tile.
  if (counter) {
    const ground = terrainAt(state, fromX, fromY);
    counter.damage = Math.max(1, defender.atk + (terrainAt(state, defender.x, defender.y).high ? 1 : 0) - attacker.def - ground.def);
    counter.hit = Math.max(35, Math.min(100, defender.hit - ground.avoid));
  }
  return { ...main, kills: main.damage >= defender.hp, counter };
}

function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.splice(0, state.log.length - 30);
}

function addFloater(state, unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, age: 0 });
}

function gainXp(state, unit, amount) {
  if (unit.side !== 'player' || !unit.alive) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    unit.atk += 1; if (unit.level % 2 === 0) unit.def += 1;
    pushLog(state, `${unit.name} reaches level ${unit.level}! (+3 HP, +1 ATK)`);
    addFloater(state, unit, 'LEVEL UP!', '#ffd75e');
  }
}

function hurt(state, unit, amount) {
  unit.hp -= amount;
  if (unit.hp <= 0) {
    unit.hp = 0; unit.alive = false;
    if (unit.side === 'enemy') state.stats.kills += 1; else state.stats.losses += 1;
    pushLog(state, unit.side === 'enemy' ? `${unit.name} is defeated!` : `${unit.name} has fallen!`);
    addFloater(state, unit, 'DOWN', '#ff8a7a');
  }
}

function oneStrike(state, attacker, defender, fromX, fromY) {
  const numbers = strikeNumbers(state, attacker, defender, fromX, fromY);
  if (nextRandom(state) * 100 >= numbers.hit) {
    pushLog(state, `${attacker.name} strikes at ${defender.name} — miss!`);
    addFloater(state, defender, 'MISS', '#cfd8dc');
    return 0;
  }
  const crit = nextRandom(state) * 100 < numbers.crit;
  const damage = crit ? Math.floor(numbers.damage * 1.5) : numbers.damage;
  pushLog(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' — CRITICAL!' : ''}.`);
  addFloater(state, defender, (crit ? 'CRIT ' : '') + '-' + damage, crit ? '#ffd75e' : '#ffffff');
  hurt(state, defender, damage);
  return damage;
}

/** Attack, then counterattack if the defender survives and can reach. */
export function performAttack(state, attacker, defender) {
  const fromX = attacker.x, fromY = attacker.y;
  const dealt = oneStrike(state, attacker, defender, fromX, fromY);
  gainXp(state, attacker, defender.alive ? 30 : 60);
  if (defender.alive) {
    const d = dist(attacker, defender);
    if (d >= defender.range[0] && d <= defender.range[1]) {
      oneStrike(state, defender, attacker, defender.x, defender.y);
      gainXp(state, defender, 15);
    }
  }
  attacker.acted = true; attacker.preMove = null;
  state.forecastId = null;
  checkEnd(state);
  return dealt;
}

export function performHeal(state, healer, ally) {
  const amount = Math.min(healer.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  state.stats.heals += 1;
  pushLog(state, `${healer.name} rings the lantern: ${ally.name} recovers ${amount} HP.`);
  addFloater(state, ally, '+' + amount, '#9fe8a8');
  gainXp(state, healer, 40);
  healer.acted = true; healer.preMove = null;
  state.forecastId = null;
  return amount;
}

export function moveUnit(state, unit, x, y) {
  const tile = reachableTiles(state, unit).get(key(x, y));
  if (!tile) return false;
  if (!unit.moved) unit.preMove = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y; unit.moved = true;
  state.cursor = { x, y };
  return true;
}

/** Take back a move that has not been followed by an action yet. */
export function undoMove(state, unit) {
  if (!unit.moved || unit.acted || !unit.preMove) return false;
  if (unitAt(state, unit.preMove.x, unit.preMove.y)) return false;
  unit.x = unit.preMove.x; unit.y = unit.preMove.y;
  unit.moved = false; unit.preMove = null;
  state.cursor = { x: unit.x, y: unit.y };
  state.forecastId = null;
  return true;
}

export function waitUnit(state, unit) {
  unit.acted = true; unit.preMove = null;
  state.forecastId = null;
  pushLog(state, `${unit.name} holds position.`);
  advanceSelection(state);
}

export function advanceSelection(state) {
  const next = aliveSide(state, 'player').find((u) => !u.acted);
  if (next) { state.selectedId = next.id; state.cursor = { x: next.x, y: next.y }; }
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return state.phase;
  if (aliveSide(state, 'enemy').length === 0) {
    state.stats.turns += state.turn;
    state.phase = state.chapter >= CHAPTERS.length - 1 ? 'won' : 'chapterWon';
    pushLog(state, state.phase === 'won'
      ? 'The Vale Warden falls. The Ember Vale is free!'
      : `${state.title} — victory in ${state.turn} turns!`);
  } else if (aliveSide(state, 'player').length === 0) {
    state.phase = 'lost';
    pushLog(state, 'The banner falls in the ash...');
  }
  return state.phase;
}

function phaseStartHealing(state, side) {
  for (const u of aliveSide(state, side)) {
    const ground = terrainAt(state, u.x, u.y);
    if (ground.heal && u.hp < u.maxHp) {
      const amount = Math.min(ground.heal, u.maxHp - u.hp);
      u.hp += amount;
      pushLog(state, `${u.name} rests on the fort and recovers ${amount} HP.`);
      addFloater(state, u, '+' + amount, '#9fe8a8');
    }
  }
}

export function endPlayerPhase(state) {
  if (state.phase !== 'player') return false;
  state.phase = 'enemy';
  state.forecastId = null;
  state.enemyQueue = aliveSide(state, 'enemy').map((u) => u.id);
  pushLog(state, `— Enemy phase, turn ${state.turn} —`);
  phaseStartHealing(state, 'enemy');
  return true;
}

function startPlayerPhase(state) {
  state.turn += 1;
  state.phase = 'player';
  state.activeEnemyId = null;
  for (const u of state.units) { u.acted = false; u.moved = false; u.preMove = null; }
  phaseStartHealing(state, 'player');
  pushLog(state, `— Your phase, turn ${state.turn} —`);
  advanceSelection(state);
}

// Enemy AI: score every (tile, target) pair it can reach. Expected
// damage is worth most, a kill is worth a fortune, standing in trees
// or on a fort is worth a little, and eating a counterattack costs.
function bestEnemyAction(state, unit) {
  const tiles = [...reachableTiles(state, unit).values()];
  let best = null;
  for (const tile of tiles) {
    const ground = terrainAt(state, tile.x, tile.y);
    const shelter = ground.def * 1.2 + ground.avoid * 0.04;
    for (const target of targetsFrom(state, unit, tile.x, tile.y)) {
      const f = forecast(state, unit, target, tile.x, tile.y);
      let score = (f.damage * f.hit) / 10 + shelter;
      if (f.damage >= target.hp) score += 40 + (target.kind === 'cleric' ? 8 : 0);
      if (target.kind === 'cleric') score += 4;
      score += (target.maxHp - target.hp) * 0.15; // finish the wounded
      if (f.counter && f.damage < target.hp) score -= (f.counter.damage * f.counter.hit) / 16;
      if (f.counter && f.counter.damage >= unit.hp) score -= 25;
      if (!best || score > best.score) best = { score, tile, target };
    }
  }
  if (best) return best;
  // Nobody in reach: advance on the nearest hero, preferring shelter,
  // but a boss guards its ground until the heroes close in.
  const heroes = aliveSide(state, 'player');
  const nearest = Math.min(...heroes.map((h) => dist(unit, h)));
  if (unit.boss && nearest > 6 && state.turn < 4) return { tile: { x: unit.x, y: unit.y }, target: null };
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const tile of tiles) {
    const ground = terrainAt(state, tile.x, tile.y);
    const d = Math.min(...heroes.map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    // Ranged enemies stop at firing distance instead of hugging heroes.
    const ideal = unit.range[1];
    const score = -Math.abs(d - ideal) * 3 - d * 0.4 + ground.def + ground.avoid * 0.03 - tile.cost * 0.05;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { tile: bestTile, target: null };
}

/** Run one enemy's whole action. Returns false when the enemy phase is over. */
export function enemyStep(state) {
  if (state.phase !== 'enemy') return false;
  while (state.enemyQueue.length) {
    const unit = unitById(state, state.enemyQueue.shift());
    if (!unit || !unit.alive) continue;
    state.activeEnemyId = unit.id;
    state.cursor = { x: unit.x, y: unit.y };
    const action = bestEnemyAction(state, unit);
    if (action.tile.x !== unit.x || action.tile.y !== unit.y) {
      unit.x = action.tile.x; unit.y = action.tile.y; unit.moved = true;
      state.cursor = { x: unit.x, y: unit.y };
    }
    if (action.target && action.target.alive) performAttack(state, unit, action.target);
    else { unit.acted = true; pushLog(state, `${unit.name} advances.`); }
    if (state.phase === 'enemy' && state.enemyQueue.length === 0) startPlayerPhase(state);
    return true;
  }
  startPlayerPhase(state);
  return false;
}

export function nextChapter(state) {
  if (state.phase !== 'chapterWon') return state;
  const carry = HEROES.map((_, i) => {
    const u = unitById(state, 'p' + i);
    return u && u.alive
      ? { level: u.level, xp: u.xp, hp: u.hp }
      : { level: 1, xp: 0, hp: CLASSES[HEROES[i].kind].hp }; // the fallen return, humbled
  });
  return createGame(state.seed + state.chapter + 1, state.chapter + 1, carry, { ...state.stats });
}

export function score(state) {
  const survivors = aliveSide(state, 'player').length;
  const levels = aliveSide(state, 'player').reduce((sum, u) => sum + u.level, 0);
  return state.stats.kills * 100 + survivors * 150 + levels * 40 +
    state.stats.heals * 25 - Math.max(0, state.stats.turns - 20) * 10;
}

export function grade(state) {
  const s = score(state);
  if (state.phase !== 'won') return '—';
  return s >= 3600 ? 'S' : s >= 3200 ? 'A' : s >= 2700 ? 'B' : s >= 2100 ? 'C' : 'D';
}
