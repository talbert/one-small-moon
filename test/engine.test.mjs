// Every rule of DESIGN section 1, one by one, on small moons made by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';

const E = moonEngine();
const { PLACES } = E;
/** A full moon with nothing on it but `things` ({ place number: name }), and a hand. */
const moon = (things = {}, more = {}) => {
    const night = E.begin({ seed: 1 });
    night.cells = night.cells.map((what) => (what === null ? null : ''));
    let born = 0;
    Object.entries(things).forEach(([i, what]) => { night.cells[i] = what; if (what === 'rabbit') { born += 1; night.ages[i] = born; } });
    return { ...night, born, hand: 'sprout', ...more };
};
/** Fills all free ground with things that never grow together: sprout and flower like a chess board. */
const fill = (night, but = []) => {
    night.cells = night.cells.map((what, i) => (what !== '' || but.includes(i) ? what : (i + Math.floor(i / 6)) % 2 ? 'sprout' : 'flower'));
    return night;
};
const kinds = (done) => done.story.map((one) => one.kind);
const of = (done, kind) => done.story.filter((one) => one.kind === kind);

test('the four moons: 36 places, as many with ground as the shape says, and their own length', () => {
    const ground = {};
    for (const shape of Object.keys(E.SHAPES)) {
        const night = E.begin({ seed: 5, shape });
        assert.equal(night.cells.length, 36);
        ground[shape] = night.cells.filter((what) => what !== null).length;
        assert.equal(night.length, E.LENGTH[shape]);
        assert.ok(night.cells.some((what) => what), 'something grows at the start');
        // All ground hangs together.
        const flat = night.cells.map((what) => (what === null ? null : 'x'));
        assert.equal(E.group(flat, flat.indexOf('x')).length, ground[shape]);
    }
    assert.deepEqual(ground, { full: 32, ring: 28, crescent: 22, twins: 22 });
    assert.equal(E.LENGTH.full, E.NIGHT);
});

test('a start: one meteor, three rewinds, no score, nothing in the pocket, no three alike', () => {
    for (let seed = 0; seed < 500; seed += 1) {
        const night = E.begin({ seed, shape: Object.keys(E.SHAPES)[seed % 4] });
        assert.deepEqual([night.meteor, night.rewind, night.score, night.turn, night.pocket, night.over], [1, 3, 0, 0, '', '']);
        night.cells.forEach((what, i) => { if (what) assert.ok(E.group(night.cells, i).length < 3); });
        assert.ok(E.PLANTS.includes(night.hand) && E.PLANTS.includes(night.next));
    }
});

test('a shape that is not known is a full moon', () => {
    for (const shape of ['', 'square', 'constructor', null]) assert.equal(E.begin({ seed: 5, shape }).shape, 'full');
});

test('the first night: one place glows, and a press there makes sprout, flower, bush, tree', () => {
    const night = E.begin({ seed: 77, first: true });
    const glows = night.cells.map((what, i) => (what === '' && E.hint(night, i) ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(glows, [E.FIRST.press]);
    assert.equal(E.hint(night, E.FIRST.press), 'tree');
    const done = E.play(night, PLACES[E.FIRST.press]);
    assert.deepEqual(of(done, 'grow').map((one) => [one.next, one.chain]), [['flower', 1], ['bush', 2], ['tree', 3]]);
    assert.equal(night.length, E.FIRST.length);
});

test('a first night is always on the full moon, so nothing stands where there is no ground', () => {
    for (const shape of Object.keys(E.SHAPES)) assert.deepEqual(E.begin({ seed: 3, shape, first: true }), E.begin({ seed: 3, first: true }));
});

test('three alike grow on the pressed place, two do not', () => {
    const two = E.play(moon({ 14: 'sprout' }), PLACES[15]);
    assert.deepEqual(kinds(two), ['put']);
    const three = E.play(moon({ 14: 'sprout', 13: 'sprout' }), PLACES[15]);
    assert.deepEqual([13, 14, 15].map((i) => three.night.cells[i]), ['', '', 'flower']);
    assert.deepEqual(of(three, 'grow')[0], { kind: 'grow', at: 15, from: [14, 13], what: 'sprout', next: 'flower', points: 20, size: 3, chain: 1 });
});

test('corners do not touch', () => {
    assert.deepEqual(kinds(E.play(moon({ 15: 'sprout', 22: 'sprout' }), PLACES[21])), ['put', 'grow']);
    assert.deepEqual(kinds(E.play(moon({ 14: 'sprout', 16: 'sprout' }), PLACES[21])), ['put']);
    // The right end of a row does not touch the left end of the next.
    assert.deepEqual(kinds(E.play(moon({ 11: 'sprout', 10: 'sprout' }), PLACES[12])), ['put']);
});

test('each thing grows into the next of its line, and the last ones stay', () => {
    for (const line of [E.PLANTS, E.RABBITS]) line.forEach((what, k) => {
        const done = E.play(moon({ 14: what, 13: what }, { hand: what }), PLACES[15]);
        assert.equal(done.night.cells[15], line[k + 1] || what);
        assert.equal(of(done, 'grow').length, line[k + 1] ? 1 : 0);
    });
});

test('four or more pay double, a chain pays 2 and 3 times', () => {
    const four = E.play(moon({ 14: 'bush', 13: 'bush', 21: 'bush' }, { hand: 'bush' }), PLACES[15]);
    assert.equal(of(four, 'grow')[0].points, 600);
    const chain = E.play(moon({ 14: 'sprout', 13: 'sprout', 9: 'flower', 3: 'flower', 21: 'bush', 27: 'bush' }), PLACES[15]);
    assert.deepEqual(of(chain, 'grow').map((one) => one.points), [20, 160, 900]);
    assert.equal(chain.night.score, 5 + 20 + 160 + 900);
});

test('a rabbit hops to a free place beside it after every move, also after the move that brings it', () => {
    const done = E.play(moon({}, { hand: 'rabbit' }), PLACES[15]);
    const [hop] = of(done, 'hop');
    assert.equal(hop.from, 15);
    assert.ok(E.near(done.night.cells, 15).includes(hop.at));
    assert.equal(done.night.cells[hop.at], 'rabbit');
    assert.deepEqual(Object.keys(done.night.ages), [String(hop.at)]);
});

test('a rabbit with no way out sleeps, and three burrows are a carrot farm', () => {
    const one = E.play(fill(moon({}, { hand: 'rabbit' }), [15, 35 - 7]), PLACES[15]);
    assert.equal(one.night.cells[15], 'burrow');
    assert.equal(of(one, 'sleep')[0].points, 30);
    const three = fill(moon({ 13: 'burrow', 14: 'burrow' }, { hand: 'rabbit' }), [15, 28]);
    assert.equal(E.hint(three, 15), 'carrots');
    assert.equal(E.play(three, PLACES[15]).night.cells[15], 'carrots');
});

test('rabbits side by side wait for each other: while one can get out, none sleeps', () => {
    const night = fill(moon({ 14: 'rabbit', 15: 'rabbit' }), [16, 28]);
    // 16 is free beside 15: one of them hops out, the other gets the place of the first.
    const done = E.play(night, PLACES[28]);
    assert.equal(of(done, 'sleep').length, 0);
    assert.equal(done.night.cells.filter((what) => what === 'rabbit').length, 2);
    const shut = E.play(fill(moon({ 14: 'rabbit', 15: 'rabbit' }), [16, 28]), PLACES[16]);
    assert.equal(of(shut, 'sleep').length, 2);
});

test('a moonbeam becomes what grows best there, copies the best neighbor, or is a sprout', () => {
    const beam = (things) => E.play(moon(things, { hand: 'moonbeam' }), PLACES[15]);
    const grows = beam({ 14: 'sprout', 13: 'sprout', 21: 'bush', 27: 'bush' });
    assert.equal(of(grows, 'beam')[0].what, 'bush');
    assert.equal(grows.night.cells[15], 'tree');
    assert.equal(beam({ 14: 'sprout', 21: 'windmill' }).night.cells[15], 'windmill');
    assert.equal(beam({}).night.cells[15], 'sprout');
    // The page can ask before the press, also where nothing grows.
    assert.equal(E.beam(moon({ 14: 'sprout', 21: 'windmill' }, { hand: 'moonbeam' }), 15), 'windmill');
    // It never becomes a rabbit.
    const rabbit = beam({ 14: 'rabbit' });
    assert.equal(rabbit.night.cells[15] === 'sprout' || rabbit.night.cells[15] === 'rabbit', true);
    assert.equal(of(rabbit, 'beam')[0].what, 'sprout');
});

test('the pocket costs no move, and no thing that was drawn is lost', () => {
    const start = E.begin({ seed: 9 });
    const one = E.play(start, 'P').night;
    assert.deepEqual([one.pocket, one.hand, one.turn], [start.hand, start.next, 0]);
    const two = E.play(one, 'P').night;
    assert.deepEqual([two.pocket, two.hand, two.next], [one.hand, one.pocket, one.next]);
});

test('many pocket presses do not make the text of a night longer', () => {
    let night = E.begin({ seed: 9 });
    const seen = [];
    for (let k = 0; k < 50; k += 1) { night = E.play(night, 'P').night; seen.push(night.hand); assert.deepEqual(E.again(night).cells, night.cells); assert.equal(E.again(night).hand, night.hand); }
    assert.ok(night.moves.length <= 2);
    assert.notEqual(seen[48], undefined);
});

test('a meteor takes one thing and one meteor, and costs no move', () => {
    const done = E.play(moon({ 14: 'tree' }), 'Me');
    assert.deepEqual([done.night.cells[14], done.night.meteor, done.night.turn], ['', 0, 0]);
    assert.equal(E.play(done.night, 'Mf'), null, 'no meteor left');
    assert.equal(E.play(moon(), 'Mf'), null, 'nothing there');
});

test('a meteor does not hurt a rabbit: it hides, and the ones it shuts in sleep too', () => {
    const done = E.play(moon({ 14: 'rabbit' }), 'Me');
    assert.equal(done.night.cells[14], 'burrow');
    assert.deepEqual(done.night.ages, {});
    // The rabbit on 15 could only get out past the one on 14.
    const both = fill(moon({ 14: 'rabbit', 15: 'rabbit' }), [13]);
    const after = E.play(both, 'Me');
    assert.equal(of(after, 'sleep').length, 2);
    assert.ok(!after.night.cells.includes('rabbit'));
});

test('rewind gives the moon, the hand, the pocket and the score of one move before, and costs one rewind', () => {
    const start = E.begin({ seed: 9 });
    const put = E.play(start, PLACES[start.cells.indexOf('')]).night;
    const back = E.play(put, 'U').night;
    for (const key of ['cells', 'hand', 'next', 'pocket', 'score', 'turn', 'ages', 'wish', 'grown', 'meteor', 'drawn']) assert.deepEqual(back[key], start[key], key);
    assert.equal(back.rewind, 2);
    assert.equal(E.play(start, 'U'), null, 'nothing to take back');
});

test('rewind goes back up to three moves', () => {
    const nights = [E.begin({ seed: 9 })];
    for (let k = 0; k < 4; k += 1) nights.push(E.play(nights[k], PLACES[nights[k].cells.indexOf('')]).night);
    let night = nights[4];
    for (let k = 3; k > 0; k -= 1) { assert.ok(E.canRewind(night)); night = E.play(night, 'U').night; assert.deepEqual(night.cells, nights[k].cells); }
    assert.equal(night.rewind, 0);
    assert.equal(E.canRewind(night), false);
    assert.equal(E.play(night, 'U'), null);
});

test('rewind takes back a put, not a press on the pocket', () => {
    const start = E.begin({ seed: 9 });
    const put = E.play(start, PLACES[start.cells.indexOf('')]).night;
    const back = E.play(E.play(put, 'P').night, 'U').night;
    assert.deepEqual([back.cells, back.pocket, back.hand], [start.cells, '', start.hand]);
});

test('a wish gives its gift, once, also when the move is taken back', () => {
    const night = moon({ 14: 'flower', 13: 'flower' }, { hand: 'flower' });
    night.wish = { n: 0, kind: 'grow', what: 'bush', need: 1, have: 0, gift: 'meteor' };
    const done = E.play(night, PLACES[15]);
    assert.equal(of(done, 'wish')[0].gift, 'meteor');
    assert.deepEqual([done.night.meteor, done.night.granted, done.night.wish.n], [2, 1, 1]);
    const back = E.play(done.night, 'U').night;
    assert.deepEqual([back.meteor, back.granted, back.wish.have], [1, 0, 0]);
    // A rewind as a gift cannot pay for taking back the move that gave it.
    const last = { ...night, rewind: 0, wish: { ...night.wish, gift: 'rewind' } };
    const gift = E.play(last, PLACES[15]).night;
    assert.equal(gift.rewind, 1);
    assert.equal(E.canRewind(gift), false);
    // It is good for the next one.
    assert.ok(E.canRewind(E.play(gift, PLACES[gift.cells.indexOf('')]).night));
});

test('each kind of wish counts the right thing', () => {
    const wish = (kind, what, need = 9) => ({ n: 0, kind, what, need, have: 0, gift: 'meteor' });
    const have = (things, hand, w) => E.play(moon(things, { hand, wish: w }), PLACES[15]).night.wish.have;
    assert.equal(have({ 14: 'sprout', 13: 'sprout' }, 'sprout', wish('grow', 'flower')), 1);
    assert.equal(have({ 14: 'sprout', 13: 'sprout' }, 'sprout', wish('grow', 'bush')), 0);
    assert.equal(have({ 14: 'sprout', 13: 'sprout' }, 'sprout', wish('four', '')), 0);
    assert.equal(have({ 14: 'sprout', 13: 'sprout', 21: 'sprout' }, 'sprout', wish('four', '')), 1);
    assert.equal(have({ 14: 'sprout', 13: 'sprout', 21: 'flower', 27: 'flower' }, 'sprout', wish('chain', '')), 2);
    assert.equal(E.play(moon({ 14: 'rabbit' }, { wish: wish('asleep', 'burrow') }), 'Me').night.wish.have, 1);
});

test('the wishes of a night: easy ones first, no two nights must be the same, a first night is always the same', () => {
    const list = (seed, first) => { let night = { ...E.begin({ seed, first }) }; const all = [];
        for (let k = 0; k < 14; k += 1) { all.push(`${night.wish.kind} ${night.wish.what} ${night.wish.need}`); const w = { ...night.wish, have: night.wish.need }; const next = E.play({ ...night, wish: w }, 'F').night; night = { ...next, over: '' }; }
        return all; };
    const plain = E.WISHES.map((one) => one.join(' '));
    assert.deepEqual(list(1, true), plain);
    const orders = new Set();
    for (let seed = 0; seed < 40; seed += 1) { const all = list(seed, false); orders.add(all.join()); assert.deepEqual(all.slice().sort(), plain.slice().sort()); all.forEach((one, k) => assert.equal(plain.indexOf(one) >> 1, k >> 1)); }
    assert.ok(orders.size > 20);
});

test('sunrise comes after the last move, and all that stands pays once more', () => {
    const night = moon({ 7: 'tree', 9: 'burrow' }, { turn: 149, score: 100 });
    const done = E.play(night, PLACES[20]);
    assert.equal(done.night.over, 'sunrise');
    assert.deepEqual(of(done, 'over')[0], { kind: 'over', why: 'sunrise', tally: 300 + 30 + 5 });
    assert.equal(done.night.score, 100 + 5 + 335);
    assert.equal(done.night.best, 'tree');
    for (const move of ['1', 'P', 'U', 'F', 'M7']) assert.equal(E.play(done.night, move), null);
});

test('a full moon is over only when no help is left', () => {
    const full = (more) => E.play(fill(moon({}, { rewind: 0, meteor: 0, hand: 'bush', ...more }), [15]), PLACES[15]).night;
    assert.equal(full({}).over, 'full');
    assert.equal(full({ meteor: 1 }).over, '');
    assert.equal(full({ rewind: 1 }).over, '');
    // The gift of a wish that comes with the last place is one that helps.
    const wish = { n: 1, kind: 'grow', what: 'flower', need: 0, have: 0, gift: 'rewind' };
    const saved = full({ wish });
    assert.deepEqual([saved.over, saved.meteor, saved.rewind], ['', 1, 0]);
});

test('the player can end the night', () => {
    const done = E.play(moon({ 14: 'tree' }), 'F');
    assert.deepEqual([done.night.over, done.night.score], ['full', 300]);
});

test('a move that is not allowed gives null', () => {
    const night = E.begin({ seed: 4, shape: 'twins' });
    for (const move of ['', 'M', 'Px', 'Uz', 'Mab', 'X', '01', 'M*', ' ', 'p1', '3', 'z0']) assert.equal(E.play(night, move), null, JSON.stringify(move));
    assert.equal(E.play(night, PLACES[night.cells.findIndex((what) => what)]), null, 'a place that is not free');
    assert.equal(E.again({ seed: 4, moves: '4*' }), null);
});

test('hint says what the last thing of the chain would be, and changes nothing', () => {
    const night = moon({ 14: 'sprout', 13: 'sprout', 9: 'flower', 3: 'flower' });
    const before = JSON.stringify(night);
    assert.equal(E.hint(night, 15), 'bush');
    assert.equal(E.hint(night, 28), '');
    assert.equal(E.hint(night, 14), '');
    assert.equal(JSON.stringify(night), before);
});

test('the things of a night are fair: each bag of 40 holds the same, and no crowd of rabbits comes at once', () => {
    for (let seed = 0; seed < 200; seed += 1) {
        let night = E.begin({ seed });
        const got = [night.hand, night.next];
        while (got.length < 160) { night = E.play({ ...night, cells: night.cells.map((what) => (what === null ? null : '')), ages: {}, over: '', turn: 1 }, PLACES[1]).night; got.push(night.next); }
        const second = got.slice(40, 80);
        for (const [what, many] of E.BAG) assert.equal(second.filter((one) => one === what || (what === 'bush' && one === 'tree')).length, many, what);
        got.forEach((_, i) => assert.ok(got.slice(i, i + 6).filter((one) => one === 'rabbit').length <= 3));
        assert.ok(!got.slice(0, 7).some((one) => one === 'rabbit' || one === 'moonbeam'));
    }
});
