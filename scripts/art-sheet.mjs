// Writes docs/art-sheet.html: every picture at several sizes, a late board, the silhouettes, the small moons and the sky.
import { mkdirSync, writeFileSync } from 'node:fs';
import { moonEngine } from '../src/engine/moon.js';
import { NAMES, svg, uri, silhouette, moonDisc, miniMoon, sky, craters, glow, dataUri, BOARD } from '../src/art/art.js';

const E = moonEngine();
const THINGS = [...E.PLANTS, 'rabbit', 'rabbit_hop', 'rabbit_sleep', ...E.RABBITS];
const REST = NAMES.filter((n) => !THINGS.includes(n));
const part = (title, body) => `<h2>${title}</h2>${body}`;
const inline = (text, size) => text.replace('<svg ', `<svg style="width:${size}px;height:${size}px" `);

/** A board as the game shows it: the disc, and a picture on each place. */
export function board(cells, shape, px, { glowing = [] } = {}) {
    const unit = px / BOARD.size;
    const at = (i) => `left:${(BOARD.edge + (i % 6) * BOARD.place) * unit}px;top:${(BOARD.edge + Math.floor(i / 6) * BOARD.place) * unit}px;width:${BOARD.place * unit}px;height:${BOARD.place * unit}px`;
    return `<div class="board" style="width:${px}px;height:${px}px">${inline(moonDisc(shape), px)}${glowing.map((i) => `<div style="${at(i)}">${glow}</div>`).join('')}${cells.map((c, i) => (c ? `<img alt="${c}" style="${at(i)}" src="${uri(c)}">` : '')).join('')}</div>`;
}
/** A night played by a simple bot, to get a real late board. */
function played(seed, shape, moves) {
    let night = E.begin({ seed, shape });
    for (let n = 0; n < moves && !night.over; n += 1) {
        const free = night.cells.map((c, i) => (c === '' ? i : -1)).filter((i) => i >= 0);
        if (!free.length) break;
        const score = (i) => { const t = E.play(night, E.PLACES[i]).night; return t.score + 12 * E.near(t.cells, i).filter((j) => t.cells[j] === t.cells[i]).length + E.chance(seed, 9, i + n * 40); };
        night = E.play(night, E.PLACES[free.sort((a, b) => score(b) - score(a))[0]]).night;
    }
    return night.cells;
}
const late = ['', 'bush', 'tree', 'flower', 'sprout', '', 'rabbit', 'treehouse', 'windmill', 'tree', 'bush', 'flower', 'carrots', 'treehouse', 'lighthouse', 'windmill', '', 'sprout',
    'town', 'burrow', 'sun', 'tree', 'rabbit', 'bush', 'burrow', 'carrots', 'rocket', 'treehouse', 'flower', 'sprout', '', 'sprout', 'burrow', 'bush', '', ''].map((c, i) => ([0, 5, 30, 35].includes(i) ? null : c));
const empty = (shape) => E.SHAPES[shape].join('').split('').map((c) => (c === '#' ? '' : null));
const first = E.begin({ seed: 1, first: true }).cells;
const minis = [late, played(5, 'full', 150), played(8, 'ring', 120), played(3, 'crescent', 90), played(4, 'twins', 110), first, empty('full')];

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>One Small Moon: the pictures</title>
<style>
body{margin:0;padding:24px;background:#111;color:#EDEDED;font:14px "Source Sans 3",sans-serif;width:1390px}
h1{font-size:28px;margin:0}h2{font-size:20px;margin:28px 0 8px;border-top:1px solid #EDEDED;padding-top:8px}
svg,img{display:block;image-rendering:pixelated}.row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.moon{background:#B0B0B0}.floor{background:#9A9A9A}.card{background:#1E1E1E}.name{font-size:12px;color:#9A9A9A}
.board{position:relative;background:#000}.board>*{position:absolute}.board>div>svg{width:100%;height:100%}
</style><h1>One Small Moon: the pictures</h1>
${part('Late in a game, 620 px, and the first night', `<div class="row" style="background:#000;gap:40px">${board(late, 'full', 620)}${board(first, 'full', 620, { glowing: [E.FIRST.press] })}</div>`)}
${part('40 px on the moon', `<div class="row moon">${[...THINGS, ...REST].map((n) => svg(n, { size: 40 })).join('')}</div>`)}
${part('48, 64, 96 and 160 px', `<div class="row">${[...THINGS, ...REST].map((n) => `<div><div class="row moon" style="gap:0">${[160, 96, 64, 48].map((s) => svg(n, { size: s })).join('')}</div><div class="name">${n}</div></div>`).join('')}</div>`)}
${part('In the hand card, 96 px', `<div class="row card">${[...THINGS, ...REST].map((n) => svg(n, { size: 96 })).join('')}</div>`)}
${part('Not found yet', `<div class="row card">${THINGS.map((n) => silhouette(n, { size: 96 })).join('')}</div>`)}
${part('Finished moons, 240 and 96 px', `<div class="row" style="background:#000">${minis.map((c) => miniMoon(c, { size: 240 })).join('')}${minis.map((c) => miniMoon(c, { size: 96 })).join('')}</div>`)}
${part('The other shapes', `<div class="row" style="background:#000">${['ring', 'crescent', 'twins'].map((s) => board(played(7, s, 40), s, 440)).join('')}</div>`)}
${part('Free places, and the one that glows', `<div class="row moon">${[...craters, glow].map((c) => inline(c, 128)).join('')}</div>`)}
${part('The sky: night, then the last 20 moves', `<div class="row">${[0, 0.87, 0.9, 0.93, 0.95, 0.98].map((n) => `<div style="width:450px;height:253px;background:url(&quot;${dataUri(sky(n))}&quot;) center/cover"></div>`).join('')}</div>`)}
</html>`;
mkdirSync(new URL('../docs/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/art-sheet.html', import.meta.url), html);
const kb = (text) => `${(text.length / 1024).toFixed(1)} KB`;
console.log('pictures', NAMES.map((n) => `${n} ${svg(n).length}`).join(', '));
console.log('disc', Object.keys(E.SHAPES).map((s) => `${s} ${kb(moonDisc(s))}`).join(', '), '| small moons', minis.map((c) => kb(miniMoon(c))).join(', '), '| sky', [0, 0.9, 1].map((n) => kb(sky(n))).join(', '), '| sheet', kb(html));
