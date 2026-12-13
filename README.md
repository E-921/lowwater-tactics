# Lowwater

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/E-921/lowwater-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/E-921/lowwater-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

The board floods. Shove them in.

Five of you cross a drowned causeway against the toll-wardens, over three maps. Every round the tide rises or falls one step: mudflats go under, the sunken road surfaces, reed beds turn to shallows and then to deep water. Anyone caught in the deep when the round ends takes 4 damage, and dashed blue tiles warn you a round ahead, so a drowning is always somebody's fault.

## Playing

Open `game/index.html` in a desktop browser, or run `node serve.ts` and visit http://localhost:8080. No build step, no network requests, sound is synthesised. Add `?seed=anything` to replay the same battle.

- Click a hero, then a blue tile to move (the number is the movement cost; reeds and shallows cost 2). **U** takes the move back before you act
- Red-edged wardens are in range. Click one and the preview panel shows hit chance, damage, and every reason behind both: reeds cover −20%, high stone +10% and +1 damage, a mark +3. Click again or press Enter to strike, Esc to hold
- **Q** is each hero's trick. Wren marks a warden for +3 on every later hit. Tobin pins one where he stands. Sella floods an enemy tile a step early or drains a friendly one dry. Bram and Mara shove wardens one tile, and deep water does the rest. Bram also guards anyone standing beside him
- Wardens telegraph their intent over their heads (who they mean to hit, or that they are fleeing the tide), then act in speed order after you end the turn with **E**
- **1–5** select a hero, **Tab** cycles, **Space** waits, arrow keys plus Enter play the whole game without a mouse

Rout every warden on a map to move on. Your five carry their wounds with them, patched up a little between maps. The campaign ledger at the end counts rounds, shoves, drownings, and shots hit.

## Structure

`game/src/` splits one job per file: `data.js` (five heroes, four warden kinds, three tide-tabled maps), `state.js` (campaign, units, ledger), `rules.js` (water depth, movement, hit maths, abilities, warden AI, the tide turn), `render.js` (textured terrain, animated water, silhouette units, overlays), `hud.js` (turn order, tide meter, damage preview, log, campaign screens), `input.js`, `audio.js`, `shots.js` (staged screenshot states), `random.js` (seeded RNG), `config.js`, `main.js` (the loop and your orders). `main.ts` hands the entry in with the kit's vendored dossier library.

Built by an AI agent for make.fun's "Make the best turn-based tactics game" bounty, $100 in USDC.
