// Lowwater: five cross a drowned causeway; the tide moves every round.
// This file runs the loop and the player's orders. Rules live in rules.js.
import { W, H } from './config.js';
import { newCampaign, startMap, heroes, foes, unitAt, log } from './state.js';
import {
  moveRange, inRange, preview, resolveAttack, useAbility, takeFoeTurn,
  endRound, checkEnd, refreshIntents,
} from './rules.js';
import { drawBoard } from './render.js';
import { drawHud, drawEndScreen } from './hud.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const params = new URLSearchParams(location.search);
const G = newCampaign(params.get('seed') || 'lowwater');
if (params.get('shot')) stageShot(G, params.get('shot'));
else { startMap(G, 0, false); G.screen = 'title'; refreshIntents(G); }

const status = document.getElementById('status');
function announce() {
  status.textContent = G.screen === 'battle'
    ? `Map ${G.mapIndex + 1}, round ${G.round}. ${heroes(G).length} heroes, ${foes(G).length} wardens. ${G.log[G.log.length - 1] || ''}`
    : G.screen;
}

function select(u) {
  if (!u || u.side !== 'hero') return;
  G.selected = u; G.mode = 'move'; G.preview = null;
  G.cursor = { x: u.x, y: u.y };
  sfx.select(); announce();
}
function nextHero() {
  const ready = heroes(G).filter((h) => !h.acted);
  const pool = ready.length ? ready : heroes(G);
  const i = pool.indexOf(G.selected);
  select(pool[(i + 1) % pool.length]);
}
function afterAction(unit) {
  unit.acted = true; G.preview = null; G.mode = 'move'; G.undo = null;
  if (checkEnd(G)) { G.screen === 'defeat' ? sfx.lose() : sfx.win(); announce(); return; }
  refreshIntents(G);
  const ready = heroes(G).filter((h) => !h.acted);
  if (ready.length) select(ready[0]);
  else beginEnemyPhase();
  announce();
}
function beginEnemyPhase() {
  G.phase = 'enemy'; G.preview = null;
  G.enemyQueue = foes(G).sort((a, b) => b.speed - a.speed);
  G.enemyTimer = 0.55;
  log(G, 'The wardens answer.');
}
function stepEnemy(dt) {
  G.enemyTimer -= dt;
  if (G.enemyTimer > 0) return;
  const foe = G.enemyQueue.shift();
  if (!foe) {
    G.activeUid = null;
    sfx.tide();
    const ended = endRound(G);
    if (ended) { G.screen === 'defeat' ? sfx.lose() : sfx.win(); }
    announce();
    return;
  }
  G.activeUid = foe.uid;
  const before = heroes(G).reduce((s, h) => s + h.hp, 0);
  takeFoeTurn(G, foe);
  const after = heroes(G).reduce((s, h) => s + h.hp, 0);
  after < before ? sfx.hit() : sfx.miss();
  G.enemyTimer = 0.62;
  if (checkEnd(G)) { sfx.lose(); G.enemyQueue = []; }
  announce();
}

function onTile(x, y) {
  if (G.screen !== 'battle' || G.phase !== 'player') return;
  G.cursor = { x, y };
  const clicked = unitAt(G, x, y);
  const sel = G.selected;
  if (clicked && clicked.side === 'hero' && clicked !== sel) { select(clicked); return; }
  if (!sel || sel.acted) return;
  if (G.mode === 'ability') {
    if (useAbility(G, sel, x, y)) {
      sel.kind === 'sella' ? sfx.splash() : sfx.mark();
      afterAction(sel);
    } else log(G, 'That target is out of reach for the ability.');
    return;
  }
  if (clicked && clicked.side === 'foe') {
    if (inRange(sel, clicked)) {
      if (G.preview && G.preview.def === clicked) confirmAttack();
      else { G.preview = preview(G, sel, clicked); sfx.select(); }
    } else log(G, `${clicked.name} is out of ${sel.name}'s range (${sel.rMin}–${sel.rMax}). Move closer.`);
    announce(); return;
  }
  if (!sel.moved && moveRange(G, sel).has(`${x},${y}`)) {
    G.undo = { unit: sel, x: sel.x, y: sel.y };
    sel.x = x; sel.y = y; sel.moved = true;
    G.preview = null; sfx.move();
    announce();
  }
}
function confirmAttack() {
  if (!G.preview) return;
  const { atk, def } = G.preview;
  sfx.shoot();
  const result = resolveAttack(G, atk, def);
  result.hit ? sfx.hit() : sfx.miss();
  afterAction(atk);
}
function onButton(id) {
  if (id === 'start') { startMap(G, 0, false); refreshIntents(G); sfx.tide(); }
  else if (id === 'next') {
    if (G.screen === 'interlude') { startMap(G, G.mapIndex + 1); refreshIntents(G); }
    else { const fresh = newCampaign(G.seedText + Math.floor(Math.random() * 1e6)); Object.assign(G, fresh); startMap(G, 0, false); refreshIntents(G); }
    sfx.tide();
  }
  else if (id === 'confirm') confirmAttack();
  else if (id === 'cancel') G.preview = null;
  else if (id === 'ability' && G.selected && !G.selected.acted) {
    G.mode = G.mode === 'ability' ? 'move' : 'ability'; G.preview = null; sfx.select();
  }
  else if (id === 'wait' && G.selected) { log(G, `${G.selected.name} holds position.`); afterAction(G.selected); }
  else if (id === 'undo' && G.undo) {
    const { unit, x, y } = G.undo;
    unit.x = x; unit.y = y; unit.moved = false; G.undo = null; G.selected = unit; sfx.move();
  }
  else if (id === 'endturn' && G.phase === 'player') beginEnemyPhase();
  announce();
}
function onKey(code, key) {
  if (G.screen === 'title' && (code === 'Enter' || code === 'Space')) return onButton('start');
  if (G.screen !== 'battle' && code === 'Enter') return onButton('next');
  if (G.screen !== 'battle' || G.phase !== 'player') return;
  const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (dirs[code]) {
    G.cursor.x = Math.max(0, Math.min(12, G.cursor.x + dirs[code][0]));
    G.cursor.y = Math.max(0, Math.min(8, G.cursor.y + dirs[code][1]));
    G.hover = null;
  }
  else if (code === 'Enter') G.preview ? confirmAttack() : onTile(G.cursor.x, G.cursor.y);
  else if (code === 'Escape') { G.preview = null; G.mode = 'move'; }
  else if (code === 'Tab') nextHero();
  else if (code === 'Space') onButton('wait');
  else if (key >= '1' && key <= '5') select(heroes(G)[Number(key) - 1]);
  else if (key === 'q' || key === 'Q') onButton('ability');
  else if (key === 'u' || key === 'U') onButton('undo');
  else if (key === 'e' || key === 'E') onButton('endturn');
}
attachInput(canvas, {
  hover: (tile) => { G.hover = tile; },
  tile: onTile, button: onButton, key: onKey,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.time += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  for (const u of G.units) { if (u.flash > 0) u.flash -= dt; if (u.lunge > 0) u.lunge -= dt; }
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter((f) => f.t < 1.5);
  if (G.phase === 'enemy' && G.screen === 'battle') stepEnemy(dt);
  drawHud(ctx, G);
  if (G.screen !== 'title') drawBoard(ctx, G, G.time);
  if (G.screen !== 'title' && G.screen !== 'battle') drawEndScreen(ctx, G);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
