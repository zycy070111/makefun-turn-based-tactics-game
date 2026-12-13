// Headless playtest: a heuristic commander plays whole campaigns
// through the real engine — every hero evaluates each reachable tile
// against each target in range (expected damage, kills, shelter,
// counterattack risk), Pell heals the wounded, and the enemy AI
// answers. Asserts every campaign terminates, units never stack,
// hit points stay in bounds, and the heroes can actually win.

import {
  createGame, aliveSide, reachableTiles, targetsFrom, healTargetsFrom,
  forecast, terrainAt, moveUnit, performAttack, performHeal, waitUnit,
  endPlayerPhase, enemyStep, nextChapter, score, grade,
} from '../game/src/engine.js';

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures++;
};

function invariants(state, where) {
  const seen = new Set();
  for (const u of state.units) {
    if (!Number.isFinite(u.hp) || u.hp < 0 || u.hp > u.maxHp) throw new Error(`${where}: ${u.name} hp ${u.hp}/${u.maxHp}`);
    if (!u.alive) continue;
    const k = u.x + ',' + u.y;
    if (seen.has(k)) throw new Error(`${where}: two units share tile ${k}`);
    seen.add(k);
    if (!Number.isFinite(terrainAt(state, u.x, u.y).cost)) {
      throw new Error(`${where}: ${u.name} stands on impassable terrain`);
    }
  }
}

function heroTurn(state, hero) {
  if (!hero.alive || hero.acted) return;
  // Heal first when a wounded ally is reachable.
  if (hero.heal) {
    let bestHeal = null;
    for (const tile of reachableTiles(state, hero).values()) {
      for (const ally of healTargetsFrom(state, hero, tile.x, tile.y)) {
        const missing = ally.maxHp - ally.hp;
        if (missing >= 6 && (!bestHeal || missing > bestHeal.missing)) {
          bestHeal = { tile, ally, missing };
        }
      }
    }
    if (bestHeal) {
      moveUnit(state, hero, bestHeal.tile.x, bestHeal.tile.y);
      performHeal(state, hero, bestHeal.ally);
      return;
    }
  }
  let best = null;
  for (const tile of reachableTiles(state, hero).values()) {
    const ground = terrainAt(state, tile.x, tile.y);
    const shelter = ground.def * 1.2 + ground.avoid * 0.04;
    for (const target of targetsFrom(state, hero, tile.x, tile.y)) {
      const f = forecast(state, hero, target, tile.x, tile.y);
      let value = (f.damage * f.hit) / 10 + shelter;
      if (f.damage >= target.hp) value += 40;
      value += (target.maxHp - target.hp) * 0.15;
      if (f.counter && f.damage < target.hp) value -= (f.counter.damage * f.counter.hit) / 16;
      if (f.counter && f.counter.damage >= hero.hp) value -= 25;
      if (!best || value > best.value) best = { value, tile, target };
    }
  }
  if (best) {
    moveUnit(state, hero, best.tile.x, best.tile.y);
    performAttack(state, hero, best.target);
    return;
  }
  // Advance toward the nearest foe, stopping at firing distance.
  const foes = aliveSide(state, 'enemy');
  let bestTile = null;
  let bestValue = -Infinity;
  for (const tile of reachableTiles(state, hero).values()) {
    const ground = terrainAt(state, tile.x, tile.y);
    const d = Math.min(...foes.map((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y)));
    const value = -Math.abs(d - hero.range[1]) * 3 - d * 0.4 + ground.def + ground.avoid * 0.03;
    if (value > bestValue) { bestValue = value; bestTile = tile; }
  }
  if (bestTile) moveUnit(state, hero, bestTile.x, bestTile.y);
  waitUnit(state, hero);
}

function playCampaign(seed) {
  let state = createGame(seed);
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost') {
    if (++guard > 400) throw new Error(`seed ${seed}: campaign did not terminate`);
    if (state.phase === 'chapterWon') { state = nextChapter(state); continue; }
    if (state.phase === 'player') {
      for (const hero of aliveSide(state, 'player')) {
        heroTurn(state, hero);
        invariants(state, `seed ${seed} ch${state.chapter + 1} turn ${state.turn}`);
        if (state.phase !== 'player') break;
      }
      if (state.phase === 'player') endPlayerPhase(state);
    }
    while (state.phase === 'enemy') {
      enemyStep(state);
      invariants(state, `seed ${seed} enemy phase`);
      if (++guard > 4000) throw new Error(`seed ${seed}: enemy phase wedged`);
    }
  }
  return state;
}

let wins = 0;
const seeds = [20261214, 7, 991, 4242, 31337, 555, 8080, 123456];
for (const seed of seeds) {
  const end = playCampaign(seed);
  if (end.phase === 'won') wins++;
  console.log(
    `seed ${seed}: ${end.phase} · kills ${end.stats.kills} · fallen ${end.stats.losses}` +
    ` · heals ${end.stats.heals} · turns ${end.stats.turns} · score ${score(end)} · grade ${grade(end)}`,
  );
  check(end.phase === 'won' || end.phase === 'lost', `seed ${seed} campaign ends`);
}
check(wins >= seeds.length / 2, `heuristic commander wins ${wins}/${seeds.length} campaigns (game is winnable, not trivial)`);

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('simulate: all checks passed');
