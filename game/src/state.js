// Campaign state: units, tide, ledger. Pure data, no DOM, so the Node
// simulation can play whole campaigns through the same code.
import { MAPS, HEROES, FOES, TERRAIN } from './data.js';
import { makeRng, seedFrom } from './random.js';

let uid = 1;
export function makeUnit(spec, side, x, y, name) {
  return {
    uid: uid++, side, x, y, name: name || spec.name || spec.role,
    role: spec.role, kind: spec.id || null, foeKind: spec.foeKind || null,
    hp: spec.hp, maxHp: spec.hp, move: spec.move, dmg: spec.dmg,
    rMin: spec.rMin, rMax: spec.rMax, speed: spec.speed,
    weapon: spec.weapon || spec.role.toLowerCase(), ability: spec.ability || '',
    coat: spec.coat, trim: spec.trim, blurb: spec.blurb || '',
    moved: false, acted: false, mark: 0, rooted: 0, alive: true,
    intent: '', flash: 0, lunge: 0, lx: 0, ly: 0,
  };
}

export function newCampaign(seedText = 'lowwater') {
  uid = 1;
  const G = {
    seedText, rng: makeRng(seedFrom(seedText)),
    screen: 'title',           // title | battle | interlude | victory | defeat
    mapIndex: 0, round: 1, phase: 'player', // player | enemy | tide
    units: [], grid: [], tideNow: 0, tideNext: 0, flood: {}, // "x,y" -> +/-1 until round end
    selected: null, hover: null, cursor: { x: 1, y: 4 },
    mode: 'move',              // move | ability
    preview: null,             // {attacker, target, ...} awaiting confirm
    undo: null,                // {unit, x, y} before an uncommitted move
    log: [], floats: [], shake: 0, banner: '', bannerT: 0,
    ledger: { rounds: 0, kills: 0, drowned: 0, shoved: 0, heroesLost: 0, mapsCleared: 0, hits: 0, shots: 0 },
    carryHp: null, lastMiss: '', enemyQueue: [], activeUid: null, time: 0,
  };
  return G;
}

export function startMap(G, index, keepHp = true) {
  const map = MAPS[index];
  G.mapIndex = index; G.map = map; G.round = 1; G.phase = 'player';
  G.grid = map.rows.map((row) => [...row].map((ch) => ({ ch, ...TERRAIN[ch] })));
  G.tideNow = map.tide[0]; G.tideNext = map.tide[1 % map.tide.length];
  G.flood = {}; G.preview = null; G.undo = null; G.mode = 'move'; G.lastMiss = '';
  G.units = [];
  HEROES.forEach((spec, i) => {
    const [x, y] = map.heroes[i];
    const u = makeUnit(spec, 'hero', x, y);
    if (keepHp && G.carryHp && G.carryHp[spec.id] != null) {
      u.hp = Math.min(u.maxHp, Math.max(1, G.carryHp[spec.id] + 10)); // a breather between maps
    }
    G.units.push(u);
  });
  const counts = {};
  for (const [kind, x, y] of map.foes) {
    counts[kind] = (counts[kind] || 0) + 1;
    const spec = { ...FOES[kind], foeKind: kind };
    const u = makeUnit(spec, 'foe', x, y, `${FOES[kind].role} ${counts[kind]}`);
    if (kind === 'captain') u.name = 'Captain Voss';
    G.units.push(u);
  }
  G.selected = G.units.find((u) => u.side === 'hero');
  G.cursor = { x: G.selected.x, y: G.selected.y };
  G.screen = 'battle';
  G.banner = `Map ${index + 1} of 3 — ${map.name}`; G.bannerT = 2.6;
  log(G, map.intro);
  log(G, `Tide ${tideWord(G.tideNow)} now, ${tideWord(G.tideNext)} next round.` +
    (G.tideNext > G.tideNow ? ' Dashed tiles go deep at round end.'
      : G.tideNext < G.tideNow ? ' Deep tiles ease at round end.' : ' The water holds.'));
  return G;
}

export const tideWord = (t) => ['low', 'half', 'full'][t] || String(t);
export const heroes = (G) => G.units.filter((u) => u.side === 'hero' && u.alive);
export const foes = (G) => G.units.filter((u) => u.side === 'foe' && u.alive);
export const unitAt = (G, x, y) => G.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export function log(G, text) { G.log.push(text); if (G.log.length > 40) G.log.shift(); }
export function floatText(G, x, y, text, color) {
  G.floats.push({ x, y, text, color, t: 0 });
  if (G.floats.length > 14) G.floats.shift();
}
export function initiative(G) {
  return G.units.filter((u) => u.alive)
    .sort((a, b) => (a.side === b.side ? b.speed - a.speed : a.side === 'hero' ? -1 : 1));
}
