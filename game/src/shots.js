// Deterministic staged states for screenshots (?shot=cover|preview|tide|end).
// Each one plays real moves through the rules, then freezes a legible moment.
import { startMap } from './state.js';
import { preview, resolveAttack, refreshIntents, checkEnd } from './rules.js';
import { log } from './state.js';

const hero = (G, kind) => G.units.find((u) => u.kind === kind);
const foeAt = (G, x, y) => G.units.find((u) => u.side === 'foe' && u.x === x && u.y === y);

function midBattle(G) {
  startMap(G, 0, false);
  G.bannerT = 0;
  // Round 2, tide half and rising to full: heroes on the road, wardens
  // pressed to the stones. Log lines match the meter, not round 1.
  G.round = 2; G.tideNow = 1; G.tideNext = 2; G.ledger.rounds = 1;
  const place = { mara: [5, 4], tobin: [3, 2], sella: [3, 6], bram: [6, 5], wren: [5, 7] };
  for (const [kind, [x, y]] of Object.entries(place)) { const u = hero(G, kind); u.x = x; u.y = y; }
  const foes = G.units.filter((u) => u.side === 'foe');
  [[7, 3], [8, 5], [9, 2], [9, 6], [7, 4], [10, 4]].forEach(([x, y], i) => { foes[i].x = x; foes[i].y = y; });
  foes[0].hp = 9; foes[4].hp = 10; foes[4].mark = 2;
  hero(G, 'bram').hp = 24; hero(G, 'wren').hp = 13;
  G.ledger.shots = 6; G.ledger.hits = 5; G.ledger.shoved = 1;
  G.log = ['— Round 2. Tide half, full next. Dashed tiles go deep at round end.'];
  log(G, 'Wren marks Hookman 1. Every hit on him now lands +3 harder.');
  log(G, 'Bram shoves Hookman 1 onto the shallows over basin.');
  refreshIntents(G);
  return G;
}

export function stageShot(G, name) {
  if (name === 'cover') {
    // The kill shot: Mara's pike, marked target, shove note, no reply.
    midBattle(G);
    G.selected = hero(G, 'mara'); // pike in hand, move + range overlays up
    G.cursor = { x: 7, y: 4 }; G.hover = { x: 7, y: 4 };
    G.preview = preview(G, hero(G, 'mara'), foeAt(G, 7, 4));
  } else if (name === 'preview') {
    // A different question from the cover: Sella on the bridge, near-certain
    // hit on a pinned, marked hookman in the reeds, but he can reply.
    startMap(G, 1, false);
    G.bannerT = 0; G.round = 3; G.tideNow = 1; G.tideNext = 0; G.ledger.rounds = 2;
    const place = { mara: [6, 3], tobin: [4, 1], sella: [6, 4], bram: [5, 4], wren: [5, 6] };
    for (const [kind, [x, y]] of Object.entries(place)) { const u = hero(G, kind); u.x = x; u.y = y; }
    const foes = G.units.filter((u) => u.side === 'foe');
    [[8, 3], [8, 5], [9, 1], [9, 7], [8, 4], [10, 4]].forEach(([x, y], i) => { foes[i].x = x; foes[i].y = y; });
    foes[4].rooted = 1; foes[4].mark = 1; foes[1].hp = 10;
    G.lastMiss = 'Mara → Cudgelman 1: Missed — reeds cover broke the line. (75% to hit)';
    G.log = ['— Round 3. Tide half, low next. Deep tiles ease at round end.'];
    log(G, 'Wren marks Hookman 1 in the reeds.');
    log(G, 'Tobin pins him there. Sella has the shot from the bridge.');
    refreshIntents(G);
    G.selected = hero(G, 'sella');
    G.preview = preview(G, hero(G, 'sella'), foeAt(G, 8, 4));
    G.hover = { x: 8, y: 4 };
  } else if (name === 'tide') {
    midBattle(G);
    // Round 3 at full tide: the flats are gone, a warden is in the deep.
    G.round = 3; G.tideNow = 2; G.tideNext = 1; G.ledger.rounds = 2;
    const hook = G.units.find((u) => u.foeKind === 'hook');
    hook.x = 4; hook.y = 4; hook.hp = 8; // channel bed, deep at full tide
    const cud = G.units.filter((u) => u.foeKind === 'cudgel')[1];
    cud.x = 6; cud.y = 3; cud.hp = 7;
    hero(G, 'mara').x = 6; hero(G, 'mara').y = 4;
    hero(G, 'bram').x = 7; hero(G, 'bram').y = 5;
    log(G, '— Round 3. Tide full, half next. Deep tiles ease at round end.');
    log(G, 'Hookman 1 is caught in deep water as the tide turns.');
    G.floats.push({ x: 4, y: 4, text: 'DEEP −4', color: '#8fd4f2', t: 0.55 });
    refreshIntents(G);
    G.selected = hero(G, 'bram');
    G.hover = { x: 4, y: 4 };
  } else if (name === 'end') {
    startMap(G, 2, false);
    G.bannerT = 0;
    // Victory in round 4 of map 3 at full tide; the ledger's 17 rounds
    // fought covers all three maps, header and meter agree.
    G.round = 4; G.tideNow = 2; G.tideNext = 1;
    for (const u of G.units.filter((u) => u.side === 'foe')) { u.alive = false; u.hp = 0; }
    const hp = { mara: 14, tobin: 9, sella: 11, bram: 19, wren: 7 };
    for (const [kind, v] of Object.entries(hp)) hero(G, kind).hp = v;
    Object.assign(G.ledger, { rounds: 17, kills: 19, drowned: 5, shoved: 9, hits: 31, shots: 39, heroesLost: 0, mapsCleared: 2 });
    G.log = ['— Round 4. Tide full, half next.'];
    log(G, 'Captain Voss goes under in the deep water.');
    checkEnd(G); // -> victory, mapsCleared 3
  }
  return G;
}
export { resolveAttack };
