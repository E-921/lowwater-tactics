// The rules: water depth, movement, hit maths, abilities, the warden AI,
// and what the tide does when a round ends. No DOM in here.
import { COLS, ROWS, inBoard, dist } from './config.js';
import { heroes, foes, unitAt, log, floatText, tideWord } from './state.js';

export const tile = (G, x, y) => G.grid[y][x];
export function depthAt(G, x, y, tide = G.tideNow) {
  const t = tile(G, x, y);
  if (t.bridge) return 0;
  return tide - t.h + (G.flood[`${x},${y}`] || 0);
}
export const isDeep = (G, x, y, tide) => depthAt(G, x, y, tide) >= 3;
export const isShallow = (G, x, y, tide) => { const d = depthAt(G, x, y, tide); return d === 1 || d === 2; };
export function willDrown(G, x, y) { // dry/shallow now, deep after the tide turns
  return !isDeep(G, x, y) && depthAt(G, x, y, G.tideNext) >= 3;
}
export function terrainLabel(G, x, y) {
  const t = tile(G, x, y), d = depthAt(G, x, y);
  if (d >= 3) return 'deep water';
  if (d >= 1) return `shallows over ${t.name}`;
  return t.name;
}
function stepCost(G, x, y) {
  const d = depthAt(G, x, y);
  if (d >= 3) return Infinity;
  if (d >= 1) return 2; // wading
  const ch = tile(G, x, y).ch;
  return ch === 'r' ? 2 : 1; // reed beds snag your legs
}
// Dijkstra over the board for one unit; returns Map "x,y" -> {cost, from}
export function moveRange(G, unit) {
  const out = new Map();
  if (unit.rooted > 0) return out;
  const start = `${unit.x},${unit.y}`;
  out.set(start, { cost: 0, from: null });
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = queue.shift();
    if (cost > out.get(`${x},${y}`).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBoard(nx, ny)) continue;
      const occ = unitAt(G, nx, ny);
      if (occ && occ !== unit) continue;
      const c = cost + stepCost(G, nx, ny);
      if (c > unit.move || !isFinite(c)) continue;
      const key = `${nx},${ny}`;
      if (!out.has(key) || c < out.get(key).cost) {
        out.set(key, { cost: c, from: `${x},${y}` });
        queue.push([c, nx, ny]);
      }
    }
  }
  out.delete(start);
  return out;
}
export function pathTo(range, unit, x, y) {
  const path = []; let key = `${x},${y}`;
  while (key && key !== `${unit.x},${unit.y}`) {
    const [px, py] = key.split(',').map(Number);
    path.unshift({ x: px, y: py });
    key = range.get(key)?.from;
  }
  return path;
}
export const inRange = (u, t) => { const d = dist(u, t); return d >= u.rMin && d <= u.rMax; };
export function attackTiles(G, unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= unit.rMin && d <= unit.rMax) tiles.push({ x, y });
  }
  return tiles;
}

// Hit maths with every reason spelled out: the preview panel and the
// miss message both read from this, so they can never disagree.
export function preview(G, atk, def) {
  const reasons = [];
  let hit = 85;
  const aH = tile(G, atk.x, atk.y).h, dH = tile(G, def.x, def.y).h;
  if (tile(G, def.x, def.y).ch === 'r' && depthAt(G, def.x, def.y) < 3) {
    hit -= 20; reasons.push({ text: 'reeds cover −20%', good: false });
  }
  if (aH > dH) { hit += 10; reasons.push({ text: 'higher ground +10%', good: true }); }
  if (aH < dH) { hit -= 10; reasons.push({ text: 'shooting uphill −10%', good: false }); }
  if (isShallow(G, atk.x, atk.y)) { hit -= 10; reasons.push({ text: 'footing in shallows −10%', good: false }); }
  if (def.mark > 0) { hit += 10; reasons.push({ text: 'marked +10%', good: true }); }
  if (def.rooted > 0) { hit += 15; reasons.push({ text: 'pinned fast +15%', good: true }); }
  let dmg = atk.dmg;
  if (def.mark > 0) { dmg += 3; reasons.push({ text: 'mark +3 dmg', good: true }); }
  if (aH > dH) { dmg += 1; reasons.push({ text: 'high stone +1 dmg', good: true }); }
  const guarded = def.side === 'hero' && heroes(G).some((h) =>
    h.kind === 'bram' && h !== def && dist(h, def) === 1);
  if (guarded) { dmg = Math.max(1, dmg - 2); reasons.push({ text: "Bram's guard −2 dmg", good: false }); }
  if (atk.foeKind === 'captain') dmg += 1;
  hit = Math.max(5, Math.min(98, hit));
  const kill = dmg >= def.hp;
  const pushNote = atk.kind === 'bram' || atk.kind === 'mara'
    ? 'On a hit: shoves the target 1 tile away.' : '';
  // No counterattack rule: wardens reply on their own turn. Say whether
  // this target can do that from where he stands, with his real odds.
  let counter = '', counterKind = '';
  if (atk.side === 'hero' && def.side === 'foe') {
    if (kill) { counter = 'Kill — no reply on the warden turn.'; counterKind = 'safe'; }
    else if (inRange(def, atk)) {
      const back = preview(G, def, atk);
      counter = `Reply: hits back ${back.hit}% · ${back.dmg} dmg, warden turn.`;
      counterKind = 'risk';
    } else {
      counter = `Out of his range ${def.rMin}–${def.rMax}; he must move to reply.`;
      counterKind = 'safe';
    }
  }
  return { atk, def, hit, dmg, reasons, kill, pushNote, counter, counterKind };
}

export function hurt(G, unit, amount, cause) {
  unit.hp -= amount; unit.flash = 0.35;
  floatText(G, unit.x, unit.y, `−${amount}`, '#ffb59d');
  if (unit.hp <= 0 && unit.alive) {
    unit.alive = false; unit.hp = 0;
    floatText(G, unit.x, unit.y, cause === 'deep' ? 'DROWNED' : 'DOWN', '#e4573d');
    if (unit.side === 'foe') { G.ledger.kills++; if (cause === 'deep') G.ledger.drowned++; }
    else G.ledger.heroesLost++;
    log(G, cause === 'deep'
      ? `${unit.name} goes under in the deep water.`
      : `${unit.name} is down.`);
  }
}

function shove(G, atk, def, dirSign = 1) {
  const dx = Math.sign(def.x - atk.x) * dirSign, dy = Math.sign(def.y - atk.y) * dirSign;
  const nx = def.x + (Math.abs(def.x - atk.x) >= Math.abs(def.y - atk.y) ? dx : 0);
  const ny = def.y + (Math.abs(def.x - atk.x) >= Math.abs(def.y - atk.y) ? 0 : dy);
  if (!inBoard(nx, ny) || unitAt(G, nx, ny)) {
    log(G, `${def.name} has nowhere to be shoved and takes the blow standing.`);
    return;
  }
  def.x = nx; def.y = ny; G.ledger.shoved++;
  if (isDeep(G, nx, ny)) {
    log(G, `${atk.name} shoves ${def.name} into deep water!`);
    hurt(G, def, 4, 'deep');
  } else log(G, `${atk.name} shoves ${def.name} onto the ${terrainLabel(G, nx, ny)}.`);
}

export function resolveAttack(G, atk, def, opts = {}) {
  const p = preview(G, atk, def);
  G.ledger.shots++;
  atk.lunge = 0.3; atk.lx = Math.sign(def.x - atk.x); atk.ly = Math.sign(def.y - atk.y);
  if (G.rng.chance(p.hit)) {
    G.ledger.hits++;
    log(G, `${atk.name} hits ${def.name} for ${p.dmg} (${p.hit}% shot).`);
    hurt(G, def, p.dmg, 'hit');
    if (def.alive && (atk.kind === 'bram' || atk.kind === 'mara')) shove(G, atk, def);
    if (def.alive && atk.foeKind === 'hook') shove(G, atk, def, -1); // hook drags you in
    if (def.alive && opts.pin) { def.rooted = 1; log(G, `${def.name} is pinned where he stands.`); }
    return { hit: true, ...p };
  }
  const why = p.reasons.find((r) => !r.good);
  const miss = why
    ? `Missed — ${why.text.replace(/ [−+].*/, '')} broke the line.`
    : 'Missed — a clean whiff, no cover to blame.';
  G.lastMiss = `${atk.name} → ${def.name}: ${miss} (${p.hit}% to hit)`;
  floatText(G, def.x, def.y, 'MISS', '#a9b4a4');
  log(G, `${atk.name} misses ${def.name}. ${miss}`);
  return { hit: false, ...p };
}

// Hero abilities (Q). Each returns true if the action was spent.
export function useAbility(G, unit, tx, ty) {
  const target = unitAt(G, tx, ty);
  if (unit.kind === 'wren') { // mark
    if (!target || target.side !== 'foe' || dist(unit, target) > 3) return false;
    target.mark = 2; floatText(G, tx, ty, 'MARKED', '#f0b8cd');
    log(G, `Wren marks ${target.name}. Every hit on him now lands +3 harder.`);
    return true;
  }
  if (unit.kind === 'sella') { // flood or drain one tile within 3
    if (Math.abs(tx - unit.x) + Math.abs(ty - unit.y) > 3) return false;
    const key = `${tx},${ty}`;
    const now = G.flood[key] || 0;
    const occupant = target;
    // Flood an enemy tile, drain a friendly one; empty tiles flood.
    G.flood[key] = occupant && occupant.side === 'hero' ? now - 1 : now + 1;
    const d = depthAt(G, tx, ty);
    floatText(G, tx, ty, d >= 3 ? 'DEEP!' : d >= 1 ? 'FLOODED' : 'DRAINED', '#57b6e8');
    log(G, `Sella ${G.flood[key] > now ? 'calls water onto' : 'pulls water off'} the ${tile(G, tx, ty).name} — it is ${terrainLabel(G, tx, ty)} now.`);
    if (occupant && d >= 3) hurt(G, occupant, 4, 'deep');
    return true;
  }
  if (unit.kind === 'tobin') { // pinning shot: an attack that roots
    if (!target || target.side !== 'foe' || !inRange(unit, target)) return false;
    resolveAttack(G, unit, target, { pin: true });
    return true;
  }
  if (unit.kind === 'bram' || unit.kind === 'mara') { // shove without damage roll
    if (!target || target.side !== 'foe' || dist(unit, target) > (unit.kind === 'mara' ? 2 : 1)) return false;
    log(G, `${unit.name} puts a shoulder in.`);
    shove(G, unit, target);
    return true;
  }
  return false;
}
export function abilityHint(unit) {
  return {
    wren: 'Mark a warden within 3: +3 dmg on every hit against him.',
    sella: 'Pick a tile within 3: flood an enemy tile, drain a friendly one.',
    tobin: 'Pinning shot: attack a warden in range; a hit roots him for the tide.',
    bram: 'Shove an adjacent warden one tile. Deep water does the rest.',
    mara: 'Shove a warden within 2 one tile away from you.',
  }[unit.kind] || '';
}

// --- Warden AI -----------------------------------------------------------
// Score every tile a warden could end on: can I hit someone, do I die to
// the tide, am I standing in cover. Then take the best shot from there.
export function planFoe(G, foe) {
  const range = moveRange(G, foe);
  const spots = [{ x: foe.x, y: foe.y, cost: 0 }, ...[...range.entries()].map(([k, v]) => {
    const [x, y] = k.split(',').map(Number); return { x, y, cost: v.cost };
  })];
  let best = null;
  for (const spot of spots) {
    let score = -spot.cost * 0.4;
    if (willDrown(G, spot.x, spot.y)) score -= 60;
    if (isShallow(G, spot.x, spot.y)) score -= 6;
    if (tile(G, spot.x, spot.y).ch === 'r') score += 4;
    if (tile(G, spot.x, spot.y).h === 2) score += 5;
    const ghost = { ...foe, x: spot.x, y: spot.y };
    let target = null, shot = -Infinity;
    for (const h of heroes(G)) {
      if (!inRange(ghost, h)) continue;
      const p = preview(G, ghost, h);
      let s = p.dmg * (p.hit / 100) + (p.kill ? 25 : 0) + (h.hp <= 8 ? 4 : 0);
      if (foe.foeKind === 'hook') s += 3; // dragging heroes toward water is the job
      if (s > shot) { shot = s; target = h; }
    }
    if (target) score += 30 + shot;
    else { // close the distance to the nearest hero, prefer dry ground
      const near = Math.min(...heroes(G).map((h) => Math.abs(h.x - spot.x) + Math.abs(h.y - spot.y)));
      score -= near * 2.2;
    }
    // Wardens shy from standing beside Bram and his guard.
    if (heroes(G).some((h) => h.kind === 'bram' && Math.abs(h.x - spot.x) + Math.abs(h.y - spot.y) === 1)) score -= 3;
    if (!best || score > best.score) best = { ...spot, score, target };
  }
  return best;
}
export function foeIntent(G, foe) {
  const plan = planFoe(G, foe);
  if (plan?.target) return `⚔ ${plan.target.name}`;
  if (willDrown(G, foe.x, foe.y)) return '↗ fleeing tide';
  return '→ closing';
}
export function takeFoeTurn(G, foe) {
  if (!foe.alive || !heroes(G).length) return;
  const plan = planFoe(G, foe);
  if (plan && (plan.x !== foe.x || plan.y !== foe.y)) { foe.x = plan.x; foe.y = plan.y; foe.moved = true; }
  const target = plan?.target && plan.target.alive && inRange(foe, plan.target)
    ? plan.target
    : heroes(G).filter((h) => inRange(foe, h)).sort((a, b) => a.hp - b.hp)[0];
  if (target) resolveAttack(G, foe, target);
  foe.acted = true;
}

// --- Round end: the tide turns ------------------------------------------
export function endRound(G) {
  G.ledger.rounds++;
  const map = G.map;
  G.tideNow = G.tideNext;
  G.tideNext = map.tide[G.round % map.tide.length];
  G.round++;
  G.flood = {};
  log(G, `— Round ${G.round}. The tide is ${tideWord(G.tideNow)}; ${tideWord(G.tideNext)} next.`);
  for (const u of G.units.filter((u) => u.alive)) {
    if (isDeep(G, u.x, u.y)) {
      log(G, `${u.name} is caught in deep water as the tide turns.`);
      hurt(G, u, 4, 'deep');
    }
    if (u.mark > 0) u.mark--;
    if (u.rooted > 0) u.rooted--;
    u.moved = false; u.acted = false; u.intent = '';
  }
  for (const f of foes(G)) f.intent = foeIntent(G, f);
  G.phase = 'player'; G.preview = null; G.undo = null; G.mode = 'move';
  G.selected = heroes(G).find((h) => !h.acted) || heroes(G)[0] || null;
  return checkEnd(G);
}
export function checkEnd(G) {
  if (!foes(G).length) {
    G.ledger.mapsCleared++;
    G.carryHp = {};
    for (const h of G.units.filter((u) => u.side === 'hero')) G.carryHp[h.kind] = h.alive ? h.hp : 6;
    G.screen = G.mapIndex >= 2 ? 'victory' : 'interlude';
    return 'won';
  }
  if (!heroes(G).length) { G.screen = 'defeat'; return 'lost'; }
  return null;
}
export function refreshIntents(G) { for (const f of foes(G)) f.intent = foeIntent(G, f); }
