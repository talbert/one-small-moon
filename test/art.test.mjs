// The pictures: only the colors of the design, small enough, and one for everything in the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';
import * as A from '../src/art/art.js';
import { SHAPES } from '../src/art/moon.js';
import { canvas, paths, COLORS } from '../src/art/pixels.js';
import { DRAW } from '../src/art/things.js';
import { TINY_NAMES } from '../src/art/tiny.js';

const E = moonEngine();
const THINGS = [...E.PLANTS, 'rabbit', ...E.RABBITS];
const DESIGN = '#000000 #111111 #1E1E1E #4A4A4A #5C5C5C #9A9A9A #B0B0B0 #EDEDED #FFFFFF #1F6B3A #5CC98A #1D44B8 #7FA0FF #7A2FA8 #C9A0F0 #B3261E #FF6B5E #FFD75E'.split(' ');
const long = (c) => (c.length === 4 ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c);
const good = (text, name) => {
    assert.match(text, /^<svg [^>]*shape-rendering="crispEdges"[^>]*>.*<\/svg>$/s, name);
    assert.doesNotMatch(text, /NaN|undefined|gradient|filter|opacity/, name);
    (text.match(/#[0-9A-Fa-f]{3,6}\b/g) || []).forEach((c) => assert.ok(DESIGN.includes(long(c)), `${name} has the color ${c}`));
};
/** The cells of a shape, each place filled with the next thing of a list. */
const filled = (shape, list) => { let n = 0; return E.SHAPES[shape].join('').split('').map((c) => { if (c !== '#') return null; n += 1; return list[(n * 5) % list.length]; }); };
const boards = Object.keys(E.SHAPES).flatMap((shape) => [filled(shape, THINGS), filled(shape, ['']), filled(shape, [...THINGS, ''])]);

test('the palette is the one of the design', () => assert.deepEqual([...A.PALETTE].sort(), [...DESIGN].sort()));

test('everything in the engine has a picture, in both small sizes too', () => {
    const cards = ['moonbeam', 'meteor', 'rewind', 'pocket', 'earth', 'gift', 'logo', 'rabbit_hop', 'rabbit_sleep'];
    [...THINGS, ...cards].forEach((name) => assert.ok(A.ART[name], name));
    THINGS.forEach((name) => assert.ok(TINY_NAMES.includes(name), name));
    assert.throws(() => A.svg('cow'));
});

test('each picture is short and has only good colors', () => A.NAMES.forEach((name) => {
    good(A.svg(name), name);
    assert.ok(A.svg(name).length < 1536, `${name}: ${A.svg(name).length}`);
    good(A.silhouette(name), name);
    assert.ok(A.silhouette(name).length < 1536, name);
    assert.match(A.svg(name, { size: 64 }), /width="64" height="64"/);
}));

test('a data address is safe in css and gives the same picture back', () => A.NAMES.forEach((name) => {
    assert.match(A.uri(name), /^data:image\/svg\+xml,[^"'<>#() ]+$/, name);
    assert.equal(decodeURIComponent(A.uri(name).split(',').slice(1).join(',')).replace(/'/g, '"'), A.svg(name));
}));

test('all things stand on the same ground', () => THINGS.filter((n) => n !== 'sun').forEach((name) => {
    const p = DRAW[name]();
    let low = 0;
    p.each((x, y, c) => { if (c !== '.') low = Math.max(low, y); });
    assert.equal(low, 29, name);
}));

test('the paths show exactly the pixels', () => A.NAMES.forEach((name) => {
    const from = DRAW[name]();
    const back = Array(32 * 32).fill('.');
    for (const [, fill, d] of paths(from).matchAll(/fill="([^"]+)" d="([^"]+)"/g)) {
        const letter = Object.keys(COLORS).find((c) => COLORS[c] === long(fill));
        // Each up or down side turns all pixels to its right in or out (even and odd).
        const flips = Array(32 * 32).fill(0);
        let [x, y, sx, sy] = [0, 0, 0, 0];
        const side = (to) => { for (let j = Math.min(y, to); j < Math.max(y, to); j += 1) for (let i = x; i < 32; i += 1) flips[j * 32 + i] ^= 1; y = to; };
        for (const [, kind, a, b] of d.matchAll(/([Mmhvz])(-?\d+)?(?: ?(-?\d+))?/g)) {
            if (kind === 'M') [x, y] = [+a, +b];
            if (kind === 'm') [x, y] = [x + +a, y + +b];
            if (kind === 'h') x += +a;
            if (kind === 'v') side(y + +a);
            if (kind === 'z') { side(sy); x = sx; }
            if (kind === 'M' || kind === 'm') [sx, sy] = [x, y];
        }
        flips.forEach((on, i) => { if (on) back[i] = letter; });
    }
    assert.equal(back.join(''), from.px.join(''), name);
}));

test('the moon has the shapes of the engine', () => {
    assert.deepEqual(SHAPES, E.SHAPES);
    Object.keys(SHAPES).forEach((shape) => {
        good(A.moonDisc(shape), shape);
        assert.ok(A.moonDisc(shape).length < 20480, `${shape}: ${A.moonDisc(shape).length}`);
        assert.equal(A.shapeOf(filled(shape, [''])), shape);
    });
    assert.equal(A.craters.length, 3);
    [...A.craters, A.glow].forEach((c) => good(c, 'crater'));
    for (let i = 0; i < 36; i += 1) assert.ok(A.craters[A.craterOf(i)]);
});

test('the small moons are small', () => boards.forEach((cells) => [96, 240, undefined].forEach((size) => {
    const text = A.miniMoon(cells, { size });
    good(text, 'small moon');
    assert.ok(text.length < 12288, `${size}: ${text.length} for ${cells}`);
})));

test('a moon full of one thing is still short', () => THINGS.forEach((one) => [96, 240].forEach((size) => {
    const text = A.miniMoon(filled('full', [one]), { size });
    good(text, one);
    assert.ok(text.length < 15360, `${size}: ${text.length} for ${one}`);
})));

test('the sky is still, and gets blue only in the last 20 moves', () => {
    [0, 0.5, 0.86, 0.9, 0.95, 1].forEach((n) => good(A.sky(n), `sky ${n}`));
    assert.equal(A.sky(0), A.sky(129 / 150));
    assert.notEqual(A.sky(0), A.sky(130 / 150));
    assert.deepEqual([129, 130, 134, 138, 142, 146, 150].map((turn) => A.skyStep(turn / 150)), [0, 1, 2, 3, 4, 5, 5]);
    // Other moons have shorter nights.
    Object.values(E.LENGTH).forEach((moves) => assert.deepEqual([21, 20, 16, 12, 8, 4, 0].map((left) => A.skyStep((moves - left) / moves, moves)), [0, 1, 2, 3, 4, 5, 5]));
});

test('drawing is fast enough for the page', () => {
    const start = performance.now();
    for (let n = 0; n < 10; n += 1) A.miniMoon(boards[0], { size: 240 });
    assert.ok(performance.now() - start < 1000, 'ten small moons took more than a second');
});

test('a hole in a picture stays open', () => {
    const ring = canvas(5).rect(0, 0, 5, 5, 'y').rect(2, 2, 1, 1, '.');
    assert.equal(paths(ring), '<path fill="#FFD75E" d="M0 0h5v5h-5zM2 2v1h1v-1z"/>');
});
