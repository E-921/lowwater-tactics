// Everything around the board: turn-order bar, tide meter, the damage
// preview, buttons, the battle log, and the campaign screens.
import { W, H, PX, PW, BX, BY, BH, INK, DIM, FAINT, PANEL, PANEL2, LINE, AMBER, RED, BLUE, GREEN, SERIF, SANS } from './config.js';
import { heroes, foes, initiative, tideWord } from './state.js';
import { terrainLabel, willDrown, abilityHint } from './rules.js';

export const BUTTONS = [];
function button(ctx, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  BUTTONS.push({ id, x, y, w, h, enabled });
  ctx.fillStyle = opts.hot ? '#8a5a1d' : enabled ? PANEL2 : '#141d18';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = opts.hot ? AMBER : enabled ? LINE : '#2a3830'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = enabled ? (opts.hot ? '#ffe9b8' : INK) : FAINT;
  ctx.font = `bold ${opts.size || 15}px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5.5);
}
function wrap(ctx, text, x, y, maxW, lh, maxLines = 3) {
  const words = String(text).split(' '); let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lh); lines++; line = word;
      if (lines >= maxLines) return y + lines * lh;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lh); lines++; }
  return y + lines * lh;
}

function tideMeter(ctx, G, x, y) {
  ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.font = `bold 11px ${SANS}`;
  ctx.fillText('TIDE', x, y - 6);
  for (let i = 0; i < 3; i++) {
    const level = i; // 0 low, 1 half, 2 full
    const filled = level <= G.tideNow;
    const next = level === G.tideNext;
    ctx.fillStyle = filled ? BLUE : '#22362c';
    ctx.beginPath(); ctx.roundRect(x + i * 34, y, 30, 16, 3); ctx.fill();
    if (next) { ctx.strokeStyle = '#bfe6fa'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = filled ? '#0b2a3a' : FAINT;
    ctx.font = `bold 11px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(['low', 'half', 'full'][i], x + i * 34 + 15, y + 12);
  }
  ctx.textAlign = 'left'; ctx.fillStyle = '#bfe6fa'; ctx.font = `bold 13px ${SANS}`;
  const arrow = G.tideNext > G.tideNow ? '▲ rising' : G.tideNext < G.tideNow ? '▼ falling' : '— holding';
  ctx.fillText(`${tideWord(G.tideNow)} now · ${arrow} to ${tideWord(G.tideNext)}`, x + 110, y + 13);
  ctx.fillStyle = FAINT; ctx.font = `12px ${SANS}`;
  ctx.fillText(G.tideNext > G.tideNow
    ? 'dashed blue tiles go deep at round end (4 dmg)'
    : G.tideNext < G.tideNow
      ? 'water drops at round end; deep tiles ease'
      : 'water holds at round end', x + 110, y + 30);
}

function turnOrder(ctx, G) {
  const order = initiative(G);
  ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.font = `bold 11px ${SANS}`;
  ctx.fillText(G.phase === 'enemy' ? 'WARDENS ACTING' : 'TURN ORDER — your five, then the wardens', 24, 30);
  order.forEach((u, i) => {
    const x = 24 + i * 58, y = 38, w = 54, h = 42;
    const active = G.selected === u || G.activeUid === u.uid;
    ctx.fillStyle = u.side === 'hero' ? '#24382c' : '#3a241f';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = active ? AMBER : u.side === 'hero' ? LINE : '#6e4034';
    ctx.lineWidth = active ? 2.6 : 1.3; ctx.stroke();
    if (u.acted && u.side === 'hero') { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = u.coat; ctx.beginPath(); ctx.arc(x + 11, y + 15, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = u.trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'left';
    const short = { Cudgelman: 'Cudgel', Crossbowman: 'Cross', Hookman: 'Hook', 'Toll-captain': 'Captain' };
    const chipName = u.side === 'hero' ? u.name : (short[u.role] || u.role);
    let chipSize = 11.5;
    ctx.font = `bold ${chipSize}px ${SANS}`;
    while (ctx.measureText(chipName).width > w - 24 && chipSize > 8.5) {
      chipSize -= 0.5; ctx.font = `bold ${chipSize}px ${SANS}`;
    }
    ctx.fillText(chipName, x + 20, y + 19);
    ctx.fillStyle = DIM; ctx.font = `bold 11px ${SANS}`;
    ctx.fillText(`${u.hp} hp`, x + 5, y + 35);
    ctx.fillStyle = u.side === 'hero' ? (u.acted ? FAINT : GREEN) : RED;
    ctx.beginPath(); ctx.arc(x + w - 8, y + 30, 3.4, 0, 7); ctx.fill();
  });
}

function previewPanel(ctx, G, y) {
  const p = G.preview;
  ctx.fillStyle = '#2a1f14'; ctx.beginPath(); ctx.roundRect(PX, y, PW, 240, 9); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER; ctx.font = `bold 12px ${SANS}`;
  ctx.fillText('DAMAGE PREVIEW — before you commit', PX + 14, y + 24);
  ctx.fillStyle = INK; ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText(`${p.atk.name} → ${p.def.name}`, PX + 14, y + 50);
  ctx.font = `bold 30px ${SANS}`; ctx.fillStyle = p.hit >= 75 ? GREEN : p.hit >= 55 ? AMBER : RED;
  ctx.fillText(`${p.hit}%`, PX + 14, y + 88);
  ctx.font = `13px ${SANS}`; ctx.fillStyle = DIM;
  ctx.fillText('to hit', PX + 14, y + 106);
  ctx.font = `bold 30px ${SANS}`; ctx.fillStyle = INK;
  ctx.fillText(`${p.dmg}`, PX + 108, y + 88);
  ctx.font = `13px ${SANS}`; ctx.fillStyle = DIM;
  ctx.fillText(`damage · foe at ${p.def.hp} hp${p.kill ? ' — KILL' : ''}`, PX + 108, y + 106);
  let ry = y + 121;
  ctx.font = `bold 14px ${SANS}`;
  for (const r of p.reasons.slice(0, 3)) {
    ctx.fillStyle = r.good ? GREEN : '#f0a58e';
    ctx.fillText(`${r.good ? '▲' : '▼'} ${r.text}`, PX + 14, ry); ry += 17;
  }
  if (!p.reasons.length) { ctx.fillStyle = DIM; ctx.fillText('No cover, no height edge. Clean shot.', PX + 14, ry); ry += 17; }
  ctx.font = `bold 13px ${SANS}`;
  if (p.pushNote) { ctx.fillStyle = BLUE; ctx.fillText(p.pushNote, PX + 14, ry); ry += 16; }
  if (p.counter) {
    ctx.fillStyle = p.counterKind === 'risk' ? '#f0a58e' : GREEN;
    ctx.fillText(`${p.counterKind === 'risk' ? '⚠ ' : ''}${p.counter}`, PX + 14, ry);
  }
  button(ctx, 'confirm', PX + 14, y + 240 - 48, 168, 36, 'Strike  ⏎', { hot: true });
  button(ctx, 'cancel', PX + 194, y + 240 - 48, 130, 36, 'Hold  Esc');
  return y + 240 + 12;
}

function unitPanel(ctx, G, y) {
  const u = G.selected;
  ctx.fillStyle = PANEL; ctx.beginPath(); ctx.roundRect(PX, y, PW, 196, 9); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  if (!u) { ctx.fillStyle = DIM; ctx.font = `15px ${SANS}`; ctx.fillText('No one left standing.', PX + 14, y + 34); return y + 208; }
  ctx.fillStyle = u.coat; ctx.beginPath(); ctx.arc(PX + 26, y + 30, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = u.trim; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `bold 21px ${SERIF}`;
  ctx.fillText(`${u.name} — ${u.role}`, PX + 50, y + 30);
  ctx.fillStyle = DIM; ctx.font = `13px ${SANS}`;
  ctx.fillText(`${u.weapon} · range ${u.rMin}–${u.rMax} · dmg ${u.dmg} · move ${u.move}`, PX + 50, y + 50);
  // hp bar
  ctx.fillStyle = '#22362c'; ctx.fillRect(PX + 14, y + 62, PW - 28, 13);
  ctx.fillStyle = u.hp / u.maxHp > 0.4 ? GREEN : RED;
  ctx.fillRect(PX + 14, y + 62, (PW - 28) * Math.max(0, u.hp / u.maxHp), 13);
  ctx.fillStyle = INK; ctx.font = `bold 12px ${SANS}`;
  ctx.fillText(`${u.hp} / ${u.maxHp} hp`, PX + 20, y + 73);
  ctx.fillStyle = '#cfe0c8'; ctx.font = `13.5px ${SANS}`;
  wrap(ctx, u.blurb, PX + 14, y + 96, PW - 28, 18, 2);
  ctx.fillStyle = AMBER; ctx.font = `bold 13px ${SANS}`;
  ctx.fillText(`Q · ${u.ability}`, PX + 14, y + 140);
  ctx.fillStyle = DIM; ctx.font = `12.5px ${SANS}`;
  wrap(ctx, abilityHint(u), PX + 14, y + 158, PW - 28, 16, 2);
  const ground = terrainLabel(G, u.x, u.y);
  ctx.fillStyle = willDrown(G, u.x, u.y) ? RED : FAINT; ctx.font = `bold 12.5px ${SANS}`;
  ctx.fillText(willDrown(G, u.x, u.y)
    ? `⚠ Standing on ${ground} — deep next round. Move.`
    : `Standing on ${ground}.`, PX + 14, y + 188);
  return y + 208;
}

export function drawHud(ctx, G) {
  BUTTONS.length = 0;
  ctx.fillStyle = '#0d1511'; ctx.fillRect(0, 0, W, H);
  // subtle backdrop: distant water bands
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(46,111,142,${0.05 + i * 0.012})`;
    ctx.fillRect(0, H - 60 - i * 26, W, 12);
  }
  if (G.screen === 'title') return drawTitle(ctx, G);
  turnOrder(ctx, G);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK; ctx.font = `bold 24px ${SERIF}`;
  ctx.fillText('LOWWATER', W - 24, 34);
  ctx.fillStyle = DIM; ctx.font = `13px ${SANS}`;
  ctx.fillText(`Map ${G.mapIndex + 1} of 3 · Round ${G.round}`, W - 24, 54);
  tideMeter(ctx, G, 688, 52);
  // right column
  let y = BY;
  if (G.preview) y = previewPanel(ctx, G, y);
  else y = unitPanel(ctx, G, y);
  const sel = G.selected;
  const canAct = G.screen === 'battle' && G.phase === 'player' && sel && !sel.acted;
  button(ctx, 'ability', PX, y, 168, 40, `Q · ${sel ? sel.ability : 'Ability'}`,
    { enabled: !!canAct, hot: G.mode === 'ability', size: 14 });
  button(ctx, 'wait', PX + 178, y, 146, 40, 'Wait  Space', { enabled: !!canAct, size: 14 });
  y += 50;
  button(ctx, 'undo', PX, y, 168, 38, 'Undo move  U', { enabled: !!G.undo && G.phase === 'player', size: 14 });
  button(ctx, 'endturn', PX + 178, y, 146, 38, 'End turn  E',
    { enabled: G.phase === 'player' && G.screen === 'battle', hot: true, size: 14 });
  y += 50;
  // hover readout
  const cur = G.hover || G.cursor;
  ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.font = `13px ${SANS}`;
  if (cur && G.screen === 'battle') {
    const extra = willDrown(G, cur.x, cur.y) ? ' · goes DEEP next round' : '';
    ctx.fillText(`Tile: ${terrainLabel(G, cur.x, cur.y)}${extra}`, PX, y + 4);
  }
  if (G.lastMiss) {
    ctx.fillStyle = '#f0a58e'; ctx.font = `bold 13px ${SANS}`;
    wrap(ctx, G.lastMiss, PX, y + 24, PW, 17, 2);
  }
  y += 62;
  // log
  ctx.fillStyle = PANEL; ctx.beginPath(); ctx.roundRect(PX, y, PW, H - y - 52, 9); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = DIM; ctx.font = `bold 11px ${SANS}`;
  ctx.fillText('BATTLE LOG', PX + 14, y + 22);
  ctx.font = `13px ${SANS}`;
  const lines = G.log.slice(-6);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    wrap(ctx, line, PX + 14, y + 44 + i * 29, PW - 28, 15, 2);
  });
  const forecast = [0, 1, 2, 3].map((i) => tideWord(G.map.tide[(G.round - 1 + i) % G.map.tide.length])).join(' → ');
  ctx.fillStyle = BLUE; ctx.font = `bold 12.5px ${SANS}`; ctx.textAlign = 'left';
  ctx.fillText(`Tide forecast: ${forecast}`, PX + 14, H - 68);
  ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.font = `bold 18px ${SERIF}`;
  ctx.fillText(`Objective: rout the ${G.map.foe} — ${foes(G).length} left on ${G.map.name}. The water is right there.`, BX, BY + BH + 34);
  ctx.fillStyle = DIM; ctx.font = `13px ${SANS}`;
  ctx.fillText('Blue = move (number = cost) · red edge = in range · ◆ marked · ⚓ pinned · reeds −20% to be hit · high stone +10% / +1 dmg', BX, BY + BH + 58);
  // bottom help strip
  ctx.fillStyle = FAINT; ctx.font = `13px ${SANS}`; ctx.textAlign = 'left';
  ctx.fillText('Click a hero, blue tiles to move, a red-edged warden to weigh the shot.  1–5 select · Tab next · Q ability · U undo · E end turn · arrows + Enter work too.',
    24, H - 18);
  ctx.textAlign = 'right';
  ctx.fillText(`${heroes(G).length} heroes · ${foes(G).length} wardens left`, W - 24, H - 18);
}

function drawTitle(ctx, G) {
  BUTTONS.length = 0;
  // dawn over the causeway: sky bands, water, a road of stones
  const sky = ctx.createLinearGradient(0, 0, 0, 460);
  sky.addColorStop(0, '#1c3038'); sky.addColorStop(0.55, '#3d5a52'); sky.addColorStop(1, '#c98a4a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 470);
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(1132, 132, 44, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(242,193,78,0.25)'; ctx.beginPath(); ctx.arc(1132, 132, 72, 0, 7); ctx.fill();
  ctx.fillStyle = '#17323e'; ctx.fillRect(0, 470, W, H - 470);
  ctx.strokeStyle = 'rgba(150,210,235,0.4)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wy = 492 + i * 12, off = Math.sin(G.time * 1.6 + i) * 18;
    ctx.beginPath(); ctx.moveTo(60 + (i % 5) * 90 + off, wy); ctx.lineTo(150 + (i % 5) * 90 + off, wy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(760 + (i % 4) * 110 - off, wy); ctx.lineTo(850 + (i % 4) * 110 - off, wy); ctx.stroke();
  }
  // the stone road running to the horizon
  for (let i = 0; i < 9; i++) {
    const w = 440 - i * 42, y = 742 - i * 34;
    ctx.fillStyle = i % 2 ? '#7c7f78' : '#8b8e84';
    ctx.beginPath();
    ctx.moveTo(640 - w / 2, y); ctx.lineTo(640 + w / 2, y);
    ctx.lineTo(640 + (w - 42) / 2, y - 30); ctx.lineTo(640 - (w - 42) / 2, y - 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,20,0.6)'; ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6e7bd'; ctx.font = `bold 96px ${SERIF}`;
  ctx.fillText('LOWWATER', W / 2, 190);
  ctx.fillStyle = '#ffe9b8'; ctx.font = `italic 24px ${SERIF}`;
  ctx.fillText('The board floods. Shove them in.', W / 2, 236);
  ctx.fillStyle = 'rgba(10,18,14,0.82)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 360, 272, 720, 158, 12); ctx.fill();
  ctx.strokeStyle = LINE; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `16.5px ${SANS}`;
  const lines = [
    'Five of you cross a drowned causeway against the toll-wardens, over three maps.',
    'Every round the tide rises or falls a step: mudflats drown, the sunken road surfaces,',
    'and anyone caught in deep water takes 4. Dashed tiles warn you a round ahead.',
    'Mark, pin, flood, shove — then let the water finish the job.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 308 + i * 27));
  ctx.fillStyle = AMBER; ctx.font = `bold 14px ${SANS}`;
  ctx.fillText('Mara the pike · Tobin the bow · Sella calls water · Bram the door · Wren marks', W / 2, 416);
  button(ctx, 'start', W / 2 - 170, 468, 340, 58, 'Cross at low water  ⏎', { hot: true, size: 19 });
  ctx.fillStyle = DIM; ctx.font = `14px ${SANS}`;
  ctx.fillText('Mouse + keyboard · every shot shows its odds before you take it · seed in the URL (?seed=) replays a battle', W / 2, 566);
}

export function drawEndScreen(ctx, G) {
  const L = G.ledger;
  ctx.fillStyle = 'rgba(7,13,10,0.72)'; ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 330, y = 92, w = 660, h = 572;
  ctx.fillStyle = '#16241d'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.textAlign = 'center';
  const titles = {
    interlude: [`${G.map.name} — held`, 'The wardens are routed. The water drops, and the next stretch shows.'],
    victory: ['The causeway is yours', 'Captain Voss pays no toll today. Neither do you.'],
    defeat: ['The water keeps the road', 'Your five are down or drowned. The tide does not care.'],
  };
  const [title, sub] = titles[G.screen];
  ctx.fillStyle = '#f6e7bd'; ctx.font = `bold 40px ${SERIF}`;
  ctx.fillText(title, W / 2, y + 66);
  ctx.fillStyle = DIM; ctx.font = `16px ${SANS}`;
  ctx.fillText(sub, W / 2, y + 96);
  // counted ledger: the validation, on screen
  const rows = [
    ['Maps cleared', `${L.mapsCleared} of 3`],
    ['Rounds fought', String(L.rounds)],
    ['Wardens routed', String(L.kills)],
    ['Drowned by tide or shove', String(L.drowned)],
    ['Shoves landed', String(L.shoved)],
    ['Shots hit / taken', `${L.hits} / ${L.shots}`],
    ['Heroes lost', String(L.heroesLost)],
  ];
  ctx.font = `17px ${SANS}`;
  rows.forEach(([k, v], i) => {
    const ry = y + 144 + i * 33;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'transparent';
    ctx.fillRect(x + 60, ry - 22, w - 120, 32);
    ctx.fillStyle = DIM; ctx.textAlign = 'left'; ctx.fillText(k, x + 84, ry);
    ctx.fillStyle = INK; ctx.font = `bold 19px ${SANS}`; ctx.textAlign = 'right';
    ctx.fillText(v, x + w - 84, ry); ctx.font = `17px ${SANS}`;
  });
  // surviving heroes with hp
  ctx.textAlign = 'center'; ctx.fillStyle = DIM; ctx.font = `bold 12px ${SANS}`;
  ctx.fillText('YOUR FIVE', W / 2, y + 144 + rows.length * 33 + 14);
  G.units.filter((u) => u.side === 'hero').forEach((u, i) => {
    const hx = W / 2 - 220 + i * 110, hy = y + 144 + rows.length * 33 + 48;
    ctx.fillStyle = u.alive ? u.coat : '#333'; ctx.beginPath(); ctx.arc(hx, hy, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = u.alive ? u.trim : '#555'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = u.alive ? INK : FAINT; ctx.font = `bold 14px ${SANS}`;
    ctx.fillText(u.name, hx, hy + 36);
    ctx.fillStyle = DIM; ctx.font = `12.5px ${SANS}`;
    ctx.fillText(u.alive ? `${u.hp} hp left` : 'down', hx, hy + 54);
  });
  const label = G.screen === 'interlude' ? `On to map ${G.mapIndex + 2}  ⏎`
    : G.screen === 'victory' ? 'Cross again  ⏎' : 'Try the crossing again  ⏎';
  button(ctx, 'next', W / 2 - 170, y + h - 72, 340, 50, label, { hot: true, size: 17 });
}
