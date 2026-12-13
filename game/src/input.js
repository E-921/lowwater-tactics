// Mouse and keyboard translation. main.js owns what the actions mean.
import { BX, BY, TILE, COLS, ROWS, W, H } from './config.js';
import { BUTTONS } from './hud.js';

export function attachInput(canvas, handlers) {
  const toLogical = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  };
  const toTile = (p) => {
    const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };
  canvas.addEventListener('mousemove', (e) => handlers.hover(toTile(toLogical(e))));
  canvas.addEventListener('click', (e) => {
    const p = toLogical(e);
    const btn = BUTTONS.find((b) => b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (btn) { handlers.button(btn.id); return; }
    const tile = toTile(p);
    if (tile) handlers.tile(tile.x, tile.y);
  });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    handlers.key(e.code, e.key);
  });
}
