// The page view: it never throws, its css does not change without a reason, the spoken names are right, and it stays small.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';
import { moonView } from '../src/view/moon-view.js';

const E = moonEngine();
const SHAPES = Object.keys(E.SHAPES);
const size = (view) => JSON.stringify(view).length;

/** A bot: mostly the best place, sometimes anything, now and then a tool. */
function moves(night, n) {
    const free = night.cells.map((c, i) => (c === '' ? i : -1)).filter((i) => i >= 0);
    const full = night.cells.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
    const pick = (all, k) => all[Math.floor(E.chance(night.seed, 9, n * 7 + k) * all.length)];
    const roll = E.chance(night.seed, 8, n);
    if (roll < 0.03) return 'P';
    if (roll < 0.05 && E.canRewind(night)) return 'U';
    if (night.meteor && full.length && (!free.length || roll > 0.97)) return `M${E.PLACES[pick(full, 1)]}`;
    if (!free.length) return E.canRewind(night) ? 'U' : 'F';
    const good = free.filter((i) => E.hint(night, i));
    return E.PLACES[good.length && roll < 0.8 ? pick(good, 2) : pick(free, 3)];
}

test('200 bot nights: the view never throws and stays under 150 KB', () => {
    let most = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
        let night = E.begin({ seed, shape: SHAPES[seed % 4], first: seed % 10 === 0 });
        const found = [];
        const taught = [];
        for (let n = 0; !night.over && n < 400; n += 1) {
            const done = E.play(night, moves(night, n));
            if (!done) continue;
            const more = { before: night.cells, beat: n, found, taught, settings: { calm: seed % 13 === 0 }, mode: n % 37 === 5 ? 'meteor' : 'play', nope: n % 29 === 0 ? 14 : null };
            night = done.night;
            const view = moonView(night, done.story, more);
            done.story.forEach((one) => { if (one.kind === 'grow') found.push(one.next); });
            if (view.line.taught) taught.push(view.line.taught);
            assert.equal(view.cells.length, 36);
            assert.ok(view.line.text, `no line, seed ${seed} move ${n}`);
            assert.ok(!/undefined|NaN|\[object/.test(view.cells.map((c) => c.css).join('')), `bad css, seed ${seed} move ${n}`);
            if (n % 5 === 0 || night.over) most = Math.max(most, size(view));
        }
        const end = moonView(night, [], { save: 'failed', saved: { rank: 4, of: 31, is_best: false, my_best: 9000 } });
        if (night.over) assert.ok(end.result.name.endsWith('Moon') && end.result.canSaveAgain);
    }
    assert.ok(most < 150000, `largest view: ${most}`);
    console.log(`largest view ${most} characters`);
});

test('a place where nothing changes keeps the same css', () => {
    const night = E.begin({ seed: 7, shape: 'full' });
    const a = moonView(night, []);
    assert.deepEqual(moonView(night, []).cells.map((c) => c.css), a.cells.map((c) => c.css));
    const at = night.cells.indexOf('');
    const done = E.play(night, E.PLACES[at]);
    const b = moonView(done.night, done.story, { before: night.cells, beat: 1 });
    const c = moonView(done.night, done.story, { before: night.cells, beat: 1 });
    assert.deepEqual(b.cells, c.cells);
    assert.equal(b.disc.css, a.disc.css);
    assert.equal(b.sky.css, a.sky.css);
    night.cells.forEach((what, i) => {
        if (what && done.night.cells[i] === what && !done.story.some((s) => s.at === i || s.from === i || s.from?.includes?.(i))) assert.equal(b.cells[i].css, a.cells[i].css, `place ${i}`);
    });
});

test('spoken names', () => {
    const night = E.begin({ seed: 1, first: true });
    const view = moonView(night, []);
    assert.equal(view.cells[0].name, '');
    assert.equal(view.cells[14].name, 'Row 3, place 3, sprout.');
    assert.equal(view.cells[15].name, 'Row 3, place 4, free. Would grow into a tree.'.replace('tree', E.hint(night, 15)));
    assert.equal(view.cells[1].name, 'Row 1, place 2, free.');
});

test('the first night: one place glows, little else shows, and one press makes a chain that moves', () => {
    const night = E.begin({ seed: 1, first: true });
    const view = moonView(night, []);
    assert.equal(view.cells.filter((c) => c.css.includes('outline:3px solid')).length, 1);
    assert.equal(view.line.text, 'Press the glowing place.');
    assert.deepEqual([view.pocket.shown, view.meteor.shown, view.wish.shown, view.score.shown, view.links.change], [false, false, false, false, false]);
    const done = E.play(night, E.PLACES[E.FIRST.press]);
    const after = moonView(done.night, done.story, { before: night.cells, beat: 1 });
    assert.ok(done.story.filter((s) => s.kind === 'grow').length >= 3);
    assert.match(after.cells[15].css, /chain x3/);
    assert.equal(after.burst.name, 'tree');
    assert.ok(after.score.shown);
});

test('with less movement nothing is animated', () => {
    const night = E.begin({ seed: 1, first: true });
    const done = E.play(night, E.PLACES[E.FIRST.press]);
    const view = moonView(done.night, done.story, { before: night.cells, settings: { calm: true } });
    assert.ok(!JSON.stringify(view).includes('animation:'));
    assert.equal(view.burst, null);
});
