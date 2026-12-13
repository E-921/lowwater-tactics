// The cast and the three causeway maps. Terrain chars carry a height;
// the tide level decides what is mud, shallows, or deep water each round.
//   ~ channel bed h-2   s basin h-1   . mudflat h0   r reeds h0
//   = sunken road h1    B plank bridge h1 (never floods)   # high stone h2
export const TERRAIN = {
  '~': { h: -2, name: 'channel bed' },
  's': { h: -1, name: 'basin' },
  '.': { h: 0, name: 'mudflat' },
  'r': { h: 0, name: 'reeds' },
  '=': { h: 1, name: 'sunken road' },
  'B': { h: 1, name: 'plank bridge', bridge: true },
  '#': { h: 2, name: 'high stone' },
};

export const HEROES = [
  { id: 'mara', name: 'Mara', role: 'Pikewoman', hp: 24, move: 5, dmg: 8, rMin: 1, rMax: 2, speed: 6,
    weapon: 'long pike', ability: 'Brace & shove', coat: '#c98a2d', trim: '#f2d492',
    blurb: 'Hits from two tiles. Her shove puts a warden one tile nearer the deep.' },
  { id: 'tobin', name: 'Tobin', role: 'Archer', hp: 17, move: 5, dmg: 7, rMin: 2, rMax: 4, speed: 7,
    weapon: 'yew bow', ability: 'Pinning shot', coat: '#4d7c4f', trim: '#cfe3b8',
    blurb: 'Range 2-4. A pinning shot roots a warden where the tide can reach him.' },
  { id: 'sella', name: 'Sella', role: 'Tide-caller', hp: 16, move: 5, dmg: 6, rMin: 1, rMax: 3, speed: 5,
    weapon: 'salt staff', ability: 'Call the water', coat: '#2e6f8e', trim: '#a8dcf0',
    blurb: 'Range 1-3. She can flood one tile a step early, or drain it dry.' },
  { id: 'bram', name: 'Bram', role: 'Shieldbearer', hp: 32, move: 4, dmg: 7, rMin: 1, rMax: 1, speed: 4,
    weapon: 'door shield', ability: 'Shove & guard', coat: '#7a4a35', trim: '#e8c9a0',
    blurb: 'Shoves wardens off the stones. Allies beside him take 2 less damage.' },
  { id: 'wren', name: 'Wren', role: 'Skirmisher', hp: 18, move: 7, dmg: 6, rMin: 1, rMax: 1, speed: 9,
    weapon: 'twin knives', ability: 'Mark', coat: '#8e3b5c', trim: '#f0b8cd',
    blurb: 'Fastest feet on the causeway. Her mark adds +3 to every later hit.' },
];

export const FOES = {
  cudgel:  { role: 'Cudgelman', hp: 11, move: 5, dmg: 4, rMin: 1, rMax: 1, speed: 5, coat: '#8a3b2e', trim: '#d99a7a' },
  crossbow:{ role: 'Crossbowman', hp: 9, move: 4, dmg: 4, rMin: 2, rMax: 3, speed: 6, coat: '#6e3a4a', trim: '#d8a8b8' },
  hook:    { role: 'Hookman', hp: 13, move: 5, dmg: 3, rMin: 1, rMax: 2, speed: 7, coat: '#5c4a2e', trim: '#e0c88a' },
  captain: { role: 'Toll-captain', hp: 20, move: 4, dmg: 6, rMin: 1, rMax: 1, speed: 8, coat: '#93302a', trim: '#f2c14e' },
};

// tide: water level by round (index round-1, then it repeats the swing).
// Depth on a tile = tide - height. 1-2 = shallows (wade, cost 2), 3+ = deep:
// impassable, and 4 damage to anyone caught there when the round ends.
// At low tide even the channel is wadeable; at full tide only road and stone stay dry.
export const MAPS = [
  {
    name: 'The Toll Stones', foe: 'toll-wardens', tide: [0, 1, 2, 1, 0, 1, 2, 1],
    intro: 'The wardens hold the road stones and want a toll you cannot pay. The tide is coming in behind them.',
    rows: [
      'ss..rr..#..ss',
      's...rr.===..s',
      '..rr...=#=...',
      '.rr..ss===.r.',
      '~~..s.=#=..~~',
      '~~..s.===..~~',
      '.rr..ss=#=.r.',
      '..rr...===...',
      'ss..rr..#..ss',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [2, 4], [1, 7]],
    foes: [['cudgel', 8, 3], ['cudgel', 8, 5], ['crossbow', 9, 1], ['crossbow', 9, 7],
           ['hook', 7, 4], ['cudgel', 10, 4]],
  },
  {
    name: 'Reedwater Crossing', foe: 'reed-wardens', tide: [1, 2, 1, 0, 1, 2, 1, 0],
    intro: 'No road here, only reed beds and two stone islets. What is dry this round is a swimming lesson next round.',
    rows: [
      's.rr..ss..rrs',
      '.rr..#ss#..rr',
      'rr..ss..ss..r',
      '..s.rrBBrr.s.',
      '~~ss.rBBr.ss~',
      '..s.rrBBrr.s.',
      'rr..ss..ss..r',
      '.rr..#ss#..rr',
      's.rr..ss..rrs',
    ],
    heroes: [[1, 3], [0, 1], [0, 7], [2, 4], [1, 5]],
    foes: [['cudgel', 9, 3], ['cudgel', 9, 5], ['crossbow', 10, 1], ['crossbow', 10, 7],
           ['hook', 8, 4], ['hook', 11, 4]],
  },
  {
    name: "The Captain's Causeway", foe: "captain's guard", tide: [0, 1, 2, 2, 1, 0, 1, 2],
    intro: 'Captain Voss keeps the last dry stones and the strongbox. Two rounds at full tide will settle who owns them.',
    rows: [
      '~~ss..#..ss~~',
      '~s..rr=rr..s~',
      's..r.===.r..s',
      '..rr.=#=#.rr.',
      '.ss..=B=..ss.',
      '..rr.=#=#.rr.',
      's..r.===.r..s',
      '~s..rr=rr..s~',
      '~~ss..#..ss~~',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [2, 4], [1, 7]],
    foes: [['captain', 9, 4], ['cudgel', 8, 2], ['cudgel', 8, 6], ['crossbow', 10, 1],
           ['crossbow', 10, 7], ['hook', 7, 4], ['hook', 10, 4]],
  },
];
