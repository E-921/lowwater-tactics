// The board: textured terrain, animated water, overlays that never hide
// the ground, and units drawn as silhouettes you can tell apart at a glance.
import { BX, BY, BW, BH, TILE, COLS, ROWS, tileXY, AMBER, RED, BLUE, INK } from './config.js';
import { tileHash } from './random.js';
import { depthAt, willDrown, moveRange, attackTiles } from './rules.js';
import { unitAt } from './state.js';

const DRY = {
  '~': ['#3d362a', '#463d30'], 's': ['#6b5838', '#796442'], '.': ['#9a7c4e', '#a98a58'],
  'r': ['#57742f', '#64853a'], '=': ['#ab9568', '#bba273'], 'B': ['#8a683f', '#9a7648'],
  '#': ['#92988e', '#a2a79c'],
};

function drawTile(ctx, G, x, y, t) {
  const [px, py] = tileXY(x, y);
  const ch = G.grid[y][x].ch, d = depthAt(G, x, y);
  const [base, alt] = DRY[ch];
  ctx.fillStyle = tileHash(x, y) > 0.5 ? base : alt;
  ctx.fillRect(px, py, TILE, TILE);
  // speckle / grain
  for (let i = 0; i < 9; i++) {
    const hx = px + tileHash(x, y, i) * 58 + 3, hy = py + tileHash(y, x, i + 20) * 58 + 3;
    ctx.fillStyle = tileHash(x, y, i + 40) > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,244,214,0.10)';
    ctx.fillRect(hx, hy, 3, 2);
  }
  if (ch === '=') { // cobbled sunken road
    ctx.strokeStyle = 'rgba(46,38,26,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px, py + i * 21); ctx.lineTo(px + TILE, py + i * 21); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + ((x + i) % 2) * 32 + 8, py + (i - 1) * 21);
      ctx.lineTo(px + ((x + i) % 2) * 32 + 8, py + i * 21); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(232,179,75,0.20)'; ctx.fillRect(px + 26, py, 12, TILE); // worn centre line
  }
  if (ch === 'B') { // planks
    ctx.strokeStyle = 'rgba(40,26,14,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(px, py + i * 16); ctx.lineTo(px + TILE, py + i * 16); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,20,10,0.8)';
    ctx.fillRect(px + 4, py + 4, 4, 4); ctx.fillRect(px + TILE - 8, py + TILE - 8, 4, 4);
  }
  if (ch === '#') { // high stone: bevel + crack + moss
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(px + 3, py + 3, TILE - 6, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(px + 3, py + TILE - 10, TILE - 6, 7);
    ctx.strokeStyle = 'rgba(30,32,28,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 12 + tileHash(x, y, 3) * 20, py + 8);
    ctx.lineTo(px + 26, py + 30); ctx.lineTo(px + 18 + tileHash(y, x, 5) * 24, py + 54);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,120,60,0.5)';
    ctx.beginPath(); ctx.ellipse(px + 14, py + TILE - 12, 11, 5, 0, 0, 7); ctx.fill();
  }
  if (ch === 'r' && d < 3) { // reed blades with seed heads
    for (let i = 0; i < 13; i++) {
      const rx = px + 5 + tileHash(x, y, i + 60) * 54;
      const sway = Math.sin(t * 1.4 + x + i) * 2.5;
      const rh = 26 + tileHash(y, x, i + 80) * 26;
      ctx.strokeStyle = i % 3 ? '#7d9450' : '#a8b464'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(rx, py + TILE - 4);
      ctx.quadraticCurveTo(rx + sway, py + TILE - rh * 0.6, rx + sway * 1.7, py + TILE - rh);
      ctx.stroke();
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(rx + sway * 1.7 - 1.5, py + TILE - rh - 6, 3, 7);
    }
  }
  if (ch === '.' && d <= 0) { // mud puddles
    ctx.fillStyle = 'rgba(70,90,80,0.45)';
    ctx.beginPath();
    ctx.ellipse(px + 18 + tileHash(x, y, 9) * 28, py + 20 + tileHash(y, x, 9) * 26, 13, 6, 0.4, 0, 7);
    ctx.fill();
  }
  if (d >= 1) { // water: shallows show the ground, deep hides it
    const deep = d >= 3;
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, deep ? 'rgba(13,58,84,0.97)' : 'rgba(38,122,152,0.48)');
    grad.addColorStop(1, deep ? 'rgba(6,34,56,0.98)' : 'rgba(24,96,124,0.56)');
    ctx.fillStyle = grad; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = deep ? 'rgba(140,210,235,0.5)' : 'rgba(200,240,248,0.5)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 20 + Math.sin(t * 2 + x * 1.3 + y + i * 2) * 2.5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 13, off = Math.sin(t * 3 + s * 1.6 + x + i) * 2;
        s === 0 ? ctx.moveTo(wx, wy + off) : ctx.lineTo(wx, wy + off);
      }
      ctx.stroke();
    }
    if (deep) {
      ctx.fillStyle = 'rgba(210,240,250,0.85)';
      ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('≈', px + TILE / 2, py + 20);
    }
  }
  ctx.strokeStyle = 'rgba(12,20,16,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  // Next-tide warning: this tile goes deep when the round ends.
  if (willDrown(G, x, y)) {
    const pulse = 0.55 + Math.sin(t * 4) * 0.3;
    ctx.strokeStyle = `rgba(87,182,232,${pulse})`; ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]); ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(160,220,250,${pulse + 0.25})`;
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('~↑', px + TILE - 5, py + 16);
  }
}

function drawUnit(ctx, G, u, t) {
  const [px, py] = tileXY(u.x, u.y);
  const cx = px + TILE / 2 + (u.lunge > 0 ? u.lx * 9 * Math.sin(u.lunge / 0.3 * Math.PI) : 0);
  const cy = py + TILE / 2 + 6 + (u.lunge > 0 ? u.ly * 9 * Math.sin(u.lunge / 0.3 * Math.PI) : 0)
    + Math.sin(t * 2 + u.uid) * 0.8;
  const foe = u.side === 'foe';
  const done = foe ? u.acted : u.acted;
  ctx.save();
  if (done && G.phase === 'player' && !foe) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, py + TILE - 8, 17, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = foe ? RED : AMBER; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(cx, py + TILE - 8, 20, 7, 0, 0, 7); ctx.stroke();
  const coat = u.flash > 0 ? '#f5e9d0' : u.coat;
  const dir = foe ? -1 : 1;
  // legs
  ctx.strokeStyle = '#2c2620'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 3, cy + 8); ctx.lineTo(cx - 7, cy + 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 3, cy + 8); ctx.lineTo(cx + 8, cy + 20); ctx.stroke();
  // body by silhouette
  ctx.fillStyle = coat;
  if (u.kind === 'sella') { // robe triangle
    ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx - 13, cy + 18); ctx.lineTo(cx + 13, cy + 18);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 16); ctx.lineTo(cx - 8, cy - 12); ctx.lineTo(cx + 8, cy - 12);
    ctx.lineTo(cx + 10, cy + 16); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = u.trim; ctx.fillRect(cx - 9, cy + 2, 18, 4); // belt/sash
  // head + headgear
  ctx.fillStyle = '#e3b98d';
  ctx.beginPath(); ctx.arc(cx, cy - 19, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = foe ? '#4a2c22' : u.coat;
  if (u.kind === 'mara') { // pointed helm
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 21); ctx.lineTo(cx, cy - 36); ctx.lineTo(cx + 8, cy - 21);
    ctx.closePath(); ctx.fill();
  } else if (u.kind === 'tobin' || u.kind === 'wren') { // hood
    ctx.beginPath(); ctx.arc(cx, cy - 20, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 20); ctx.lineTo(cx + 9, cy - 20); ctx.lineTo(cx, cy - 8);
    ctx.closePath(); ctx.globalAlpha *= 0.85; ctx.fill(); ctx.globalAlpha = done && !foe ? 0.55 : 1;
  } else if (u.foeKind === 'captain') { // plume
    ctx.fillRect(cx - 8, cy - 27, 16, 6);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy - 27); ctx.quadraticCurveTo(cx - 12, cy - 40, cx - 18, cy - 30); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy - 21, 8.5, Math.PI, 0); ctx.fill(); // cap/helm band
    ctx.fillRect(cx - 8.5, cy - 22, 17, 3.5);
  }
  // weapons: the silhouette tells the class
  ctx.lineCap = 'round';
  if (u.kind === 'mara') { // long pike, diagonal
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx - 16, cy + 16); ctx.lineTo(cx + 24, cy - 34); ctx.stroke();
    ctx.fillStyle = '#d7dde2';
    ctx.beginPath(); ctx.moveTo(cx + 24, cy - 34); ctx.lineTo(cx + 31, cy - 42); ctx.lineTo(cx + 27, cy - 29);
    ctx.closePath(); ctx.fill();
  } else if (u.kind === 'tobin') { // bow arc
    ctx.strokeStyle = '#7a5326'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(cx + 13, cy - 8, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,220,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 13 + Math.cos(-1.25) * 17, cy - 8 + Math.sin(-1.25) * 17);
    ctx.lineTo(cx + 13 + Math.cos(1.25) * 17, cy - 8 + Math.sin(1.25) * 17); ctx.stroke();
  } else if (u.kind === 'sella') { // tall staff + tide orb
    ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 18); ctx.lineTo(cx + 15, cy - 38); ctx.stroke();
    const glow = 0.6 + Math.sin(t * 3) * 0.25;
    ctx.fillStyle = `rgba(87,182,232,${glow})`;
    ctx.beginPath(); ctx.arc(cx + 15, cy - 43, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#dff4fc'; ctx.beginPath(); ctx.arc(cx + 13, cy - 45, 2.6, 0, 7); ctx.fill();
  } else if (u.kind === 'bram') { // door shield, front and centre
    ctx.fillStyle = '#5e4630';
    ctx.fillRect(cx + 2, cy - 24, 21, 42);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(cx + 2, cy - 24, 21, 42);
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(cx + 12.5, cy - 3, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + 9, cy - 24); ctx.lineTo(cx + 9, cy + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 16, cy - 24); ctx.lineTo(cx + 16, cy + 18); ctx.stroke();
  } else if (u.kind === 'wren') { // twin knives + scarf
    ctx.strokeStyle = '#d7dde2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 11, cy + 2); ctx.lineTo(cx - 20, cy - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 11, cy + 2); ctx.lineTo(cx + 20, cy - 10); ctx.stroke();
    ctx.strokeStyle = u.trim; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 4, cy - 14);
    ctx.quadraticCurveTo(cx - 18, cy - 10 + Math.sin(t * 4) * 2, cx - 23, cy - 2); ctx.stroke();
  } else if (u.foeKind === 'crossbow') {
    ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 4, cy - 6); ctx.lineTo(cx - 22, cy - 8); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 20, cy - 18); ctx.lineTo(cx - 20, cy + 2); ctx.stroke();
  } else if (u.foeKind === 'hook') { // boat hook
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 16); ctx.lineTo(cx - 20, cy - 30); ctx.stroke();
    ctx.strokeStyle = '#c8ccd0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - 24, cy - 32, 7, -0.4, 2.4); ctx.stroke();
  } else { // cudgel / captain sword
    ctx.strokeStyle = u.foeKind === 'captain' ? '#d7dde2' : '#7a5326'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 4); ctx.lineTo(cx - 22, cy - 24); ctx.stroke();
    if (u.foeKind !== 'captain') {
      ctx.fillStyle = '#8a6238'; ctx.beginPath(); ctx.arc(cx - 23, cy - 26, 6.5, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  // name + HP bar
  ctx.font = 'bold 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,14,11,0.72)';
  const label = foe ? u.role.replace('man', '') : u.name;
  const tw = ctx.measureText(label).width + 10;
  ctx.fillRect(cx - tw / 2, py + 1, tw, 16);
  ctx.fillStyle = foe ? '#f0b8a0' : '#f6e7bd';
  ctx.fillText(label, cx, py + 13);
  const bw = 44, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(8,14,11,0.8)'; ctx.fillRect(cx - bw / 2 - 1, py + TILE - 6, bw + 2, 6);
  ctx.fillStyle = frac > 0.5 ? '#7fc46a' : frac > 0.25 ? AMBER : RED;
  ctx.fillRect(cx - bw / 2, py + TILE - 5, bw * frac, 4);
  ctx.fillStyle = INK; ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.fillText(`${u.hp}`, cx + bw / 2 + 8, py + TILE - 1);
  if (u.mark > 0) {
    ctx.fillStyle = '#f0b8cd'; ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('◆', px + TILE - 11, py + 17);
  }
  if (u.rooted > 0) {
    ctx.fillStyle = AMBER; ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('⚓', px + 11, py + 17);
  }
}

export function drawBoard(ctx, G, t) {
  // frame + backdrop wash
  ctx.fillStyle = '#101a15'; ctx.fillRect(BX - 8, BY - 8, BW + 16, BH + 16);
  ctx.strokeStyle = '#3d5546'; ctx.lineWidth = 2; ctx.strokeRect(BX - 8, BY - 8, BW + 16, BH + 16);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, G, x, y, t);

  const sel = G.selected;
  if (G.screen === 'battle' && sel && sel.alive && G.phase === 'player' && !sel.acted) {
    if (G.mode === 'move' && !sel.moved) {
      for (const [key, v] of moveRange(G, sel)) {
        const [x, y] = key.split(',').map(Number);
        const [px, py] = tileXY(x, y);
        ctx.fillStyle = willDrown(G, x, y) ? 'rgba(87,182,232,0.38)' : 'rgba(64,146,232,0.44)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(150,205,250,0.75)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.font = 'bold 13px "Segoe UI", sans-serif'; ctx.textAlign = 'left';
        ctx.strokeStyle = 'rgba(8,20,32,0.9)'; ctx.lineWidth = 3.4;
        ctx.strokeText(String(v.cost), px + 5, py + TILE - 6);
        ctx.fillStyle = '#eaf6ff';
        ctx.fillText(String(v.cost), px + 5, py + TILE - 6);
      }
    }
    // attack range: red edge only, board stays readable
    for (const { x, y } of attackTiles(G, sel)) {
      const occ = unitAt(G, x, y);
      const [px, py] = tileXY(x, y);
      if (occ && occ.side === 'foe') {
        ctx.strokeStyle = RED; ctx.lineWidth = 3.4;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = 'rgba(228,87,61,0.16)'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      } else if (G.mode === 'ability') {
        ctx.strokeStyle = 'rgba(240,184,205,0.55)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
      }
    }
    const [sx, sy] = tileXY(sel.x, sel.y);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4;
    const c = 13;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(sx + ox + dx * c, sy + oy); ctx.lineTo(sx + ox, sy + oy); ctx.lineTo(sx + ox, sy + oy + dy * c);
      ctx.stroke();
    }
  }
  if (G.preview) { // line from attacker to the shot being weighed
    const a = G.preview.atk, d = G.preview.def;
    const [ax, ay] = tileXY(a.x, a.y), [dx, dy] = tileXY(d.x, d.y);
    ctx.strokeStyle = 'rgba(232,179,75,0.9)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(ax + 32, ay + 26); ctx.lineTo(dx + 32, dy + 26); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = RED; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(dx + 32, dy + 30, 25, 0, 7); ctx.stroke();
  }
  const sorted = G.units.filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, G, u, t);
  // intent badges over wardens
  if (G.screen === 'battle') {
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    for (const u of G.units.filter((u) => u.alive && u.side === 'foe' && u.intent)) {
      const [px, py] = tileXY(u.x, u.y);
      const w = ctx.measureText(u.intent).width + 10;
      ctx.fillStyle = 'rgba(60,18,12,0.88)';
      ctx.beginPath(); ctx.roundRect(px + 2, py + 17, w, 17, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(228,87,61,0.8)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#ffd9c9'; ctx.textAlign = 'left';
      ctx.fillText(u.intent, px + 7, py + 29);
    }
  }
  // hover / cursor
  const cur = G.hover || G.cursor;
  if (cur && G.screen === 'battle') {
    const [px, py] = tileXY(cur.x, cur.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  // floating combat text
  ctx.textAlign = 'center';
  for (const f of G.floats) {
    const [px, py] = tileXY(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.font = 'bold 19px Georgia, serif';
    ctx.strokeStyle = 'rgba(8,14,11,0.9)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, px + 32, py + 14 - f.t * 26);
    ctx.fillStyle = f.color; ctx.fillText(f.text, px + 32, py + 14 - f.t * 26);
    ctx.globalAlpha = 1;
  }
  if (G.bannerT > 0 && G.banner) {
    ctx.globalAlpha = Math.min(1, G.bannerT);
    ctx.fillStyle = 'rgba(10,18,14,0.78)';
    ctx.fillRect(BX + 90, BY + BH / 2 - 40, BW - 180, 74);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
    ctx.strokeRect(BX + 90, BY + BH / 2 - 40, BW - 180, 74);
    ctx.fillStyle = '#f6e7bd'; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(G.banner, BX + BW / 2, BY + BH / 2 + 2);
    ctx.font = '15px "Segoe UI", sans-serif'; ctx.fillStyle = '#cfe0c8';
    ctx.fillText(G.map.intro, BX + BW / 2, BY + BH / 2 + 26);
    ctx.globalAlpha = 1;
  }
}
