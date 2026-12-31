// The four bursts: only what the player of the platform can draw, on the grid, in the palette, small, short, and empty at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMATION_NAMES, ANIMATION_VERSION, animationFile, animationOf } from '../src/server/animations.js';
import { PALETTE } from '../src/art/pixels.js';

const FIELDS = { gr: ['it'], fl: ['c', 'o', 'r'], rc: ['d', 'p', 's', 'r'], tr: ['o', 'r', 'p', 'a', 's'] };
/** Every object in a value, with the objects around it. */
function* objects(value, above = []) {
    if (value === null || typeof value !== 'object') return;
    if (!Array.isArray(value)) yield [value, above];
    for (const inner of Object.values(value)) yield* objects(inner, [value, ...above]);
}
/** The value at a frame. All values here stand still or jump. */
const at = (prop, t) => {
    if (!prop.a) return [prop.k].flat();
    return prop.k.reduce((now, key) => (key.t <= t ? key : now), prop.k[0]).s;
};
const hex = (color) => `#${color.slice(0, 3).map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** Paints one frame on a board of 50 x 50, as the player does: what stands first lies on top. */
function frame(film, t) {
    const board = new Map();
    const paint = (shape, x, y, see) => {
        const where = shape.it.at(-1);
        const [dx, dy] = at(where.p, t);
        const o = (see * at(where.o, t)[0]) / 100;
        if (!o) return;
        const [boxes, fill] = [shape.it.filter((one) => one.ty === 'rc'), shape.it.find((one) => one.ty === 'fl')];
        shape.it.filter((one) => one.ty === 'gr').reverse().forEach((one) => paint(one, x + dx, y + dy, o));
        for (const one of boxes) {
            const [[px, py], [w, h]] = [one.p.k, one.s.k];
            const [left, top] = [(x + dx + px - w / 2) / 4, (y + dy + py - h / 2) / 4];
            assert.ok(Number.isInteger(left) && Number.isInteger(top) && w % 4 === 0 && h % 4 === 0 && w > 0 && h > 0, `${film.nm} ${t}: ${left} ${top} ${w} ${h} is on the grid`);
            for (let j = top; j < top + h / 4; j += 1) for (let i = left; i < left + w / 4; i += 1) if (i >= 0 && j >= 0 && i < 50 && j < 50) board.set(`${i} ${j}`, [hex(fill.c.k), o]);
        }
    };
    [...film.layers].reverse().forEach((layer) => {
        const [x, y] = at(layer.ks.p, t);
        [...layer.shapes].reverse().forEach((shape) => paint(shape, x, y, at(layer.ks.o, t)[0]));
    });
    return board;
}

test('the names', () => {
    assert.deepEqual(ANIMATION_NAMES, ['discover', 'sunrise', 'wish', 'rocket']);
    assert.ok(Number.isInteger(ANIMATION_VERSION));
    for (const name of ['', 'nope', 'WISH', 'constructor', '__proto__', '../wish', undefined, null]) { assert.equal(animationOf(name), null); assert.equal(animationFile(name), null); }
});

for (const name of ANIMATION_NAMES) {
    const film = animationOf(name);

    test(`${name}: small, short, plain, the same each time`, () => {
        const text = JSON.stringify(animationFile(name));
        assert.ok(text.length < 60000, `${text.length} letters`);
        assert.match(text, /^[\x20-\x7e]*$/);
        assert.doesNotMatch(text, /null|NaN|https?:|data:|"x":/, 'no hole, no address, no expression, no split position');
        const seconds = (film.op - film.ip) / film.fr;
        assert.ok(seconds >= 1.2 && seconds <= 2.5, `${seconds} s`);
        assert.deepEqual([film.v, film.w, film.h, film.assets, film.markers, film.ddd], ['5.5.7', 200, 200, [], [], 0]);
        assert.equal(JSON.stringify(animationFile(name)), text);
        assert.notEqual(animationOf(name), film);
    });

    test(`${name}: only squares, with all their fields, and values that stand or jump`, () => {
        film.layers.forEach((layer, i) => {
            assert.deepEqual([layer.ty, layer.ind, layer.ip, layer.op, layer.st], [4, i + 1, 0, film.op, 0], layer.nm);
            assert.deepEqual(Object.keys(layer.ks).sort(), ['a', 'o', 'p', 'r', 's']);
        });
        for (const [one, above] of objects(film.layers)) {
            if (typeof one.ty === 'string') {
                assert.ok(FIELDS[one.ty], `shape ${one.ty}`);
                for (const field of FIELDS[one.ty]) assert.ok(field in one, `${one.ty}.${field}`);
            }
            if (one.ty === 'gr') assert.equal(one.it.at(-1).ty, 'tr', 'a group ends with its place');
            if (one.ty === 'fl') assert.ok(PALETTE.includes(hex(one.c.k)), hex(one.c.k));
            if (one.ty === 'tr' || (above[0]?.ty === 4 && above[0].ks === one)) assert.ok(one.p.k, 'a position in one piece');
            if (one.a === 1) {
                const times = one.k.map((key) => key.t);
                assert.ok(times.length > 1 && times.every((t, i) => i === 0 || t > times[i - 1]), `in order: ${times}`);
                assert.ok(times[0] >= 0 && times.at(-1) < film.op, `the last key frame is shown: ${times} of ${film.op}`);
                // The player reads the h of the last key frame too.
                one.k.forEach((key) => assert.ok(key.h === 1 && key.s.length === one.k[0].s.length && key.s.every(Number.isFinite)));
            }
        }
    });

    test(`${name}: something moves in each quarter of the film, and nothing is left at the end`, () => {
        const frames = Array.from({ length: film.op }, (_, t) => frame(film, t));
        assert.ok(frames[0].size > 0, 'it starts at once');
        assert.equal(frames.at(-1).size, 0, 'it ends empty');
        const texts = frames.map((one) => JSON.stringify([...one].sort()));
        for (let part = 0; part < 4; part += 1) {
            const some = texts.slice(Math.floor((film.op * part) / 4), Math.floor((film.op * (part + 1)) / 4));
            assert.ok(new Set(some).size > 2, `quarter ${part + 1}`);
        }
        const empty = frames.findIndex((one) => one.size === 0);
        assert.ok(empty >= film.op - 4, `empty from ${empty} of ${film.op}`);
    });
}

test('the rocket leaves over the top', () => {
    const film = animationOf('rocket');
    const heights = film.layers.find((layer) => layer.nm === 'rocket').ks.p.k.map((key) => key.s[1]);
    assert.ok(heights.at(-1) < -128, `${heights.at(-1)}`);
});

test('with less motion the file hides itself, and the squares stay sharp', () => {
    const { theme } = animationFile('wish');
    assert.ok(theme.some(({ selector, rules }) => /reduced-motion: reduce/.test(selector) && rules.join().includes('display: none')));
    assert.ok(theme.some(({ rules }) => rules.join().includes('crispEdges')));
});
