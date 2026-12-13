// Board geometry and palette. One place so render, hud and input agree.
export const W = 1280, H = 800;
export const COLS = 13, ROWS = 9, TILE = 64;
export const BX = 24, BY = 112;                 // board origin
export const BW = COLS * TILE, BH = ROWS * TILE;
export const PX = BX + BW + 16, PW = W - PX - 20; // right panel
export const tileXY = (x, y) => [BX + x * TILE, BY + y * TILE];
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export const INK = '#e9e2cf', DIM = '#a9b4a4', FAINT = '#77836f';
export const PANEL = '#17231f', PANEL2 = '#1f2f28', LINE = '#3d5546';
export const AMBER = '#e8b34b', RED = '#e4573d', BLUE = '#57b6e8', GREEN = '#7fc46a';
export const SERIF = 'Georgia, "Times New Roman", serif';
export const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';
