// Thousands of nights by chance, in all shapes, with every rule that must always hold checked after each move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';

const E = moonEngine();
const { PLACES } = E;
const MANY = Number(process.env.NIGHTS || 1); // NIGHTS=10 for a long run
const dice = (seed) => { let r = (seed * 48271 + 11) % 2147483647 || 1; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };
const places = (night, want) => night.cells.map((what, i) => (want(what) ? i : -1)).filter((i) => i >= 0);
const free = (night) => places(night, (what) => what === '');
const things = (night) => places(night, (what) => !!what);
const freeze = (one) => { if (one && typeof one === 'object' && !Object.isFrozen(one)) { Object.freeze(one); Object.values(one).forEach(freeze); } return one; };
const names = new Set([...E.PLANTS, ...E.RABBITS, 'rabbit', '']);

/** A night by chance. `wild` from 0 to 1 says how often the tools are used. Every old night is frozen, so a write to it is an error. */
function wander(seed, shape, first, watch) {
    const rnd = dice(seed + 1);
    const pick = (all) => all[Math.floor(rnd() * all.length)];
    const wild = rnd() * 0.5;
    const greedy = rnd();
    let night = freeze(E.begin({ seed: seed * 7919 + 13, shape, first }));
    for (let k = 0; !night.over; k += 1) {
        assert.ok(k < 3000, 'a night has an end');
        const open = free(night);
        const good = open.filter((i) => E.hint(night, i));
        let move = open.length ? PLACES[pick(good.length && rnd() < greedy ? good : open)] : 'U';
        if (rnd() < wild || !open.length) move = pick(['P', 'U', `M${PLACES[pick(things(night))]}`, move]);
        const done = E.play(night, move);
        if (done) { watch(night, move, done); night = freeze(done.night); }
        else assert.ok(move === 'U' ? !E.canRewind(night) : move[0] === 'M' ? !night.meteor : false, `${move} refused`);
    }
    return night;
}

/** All that must be true of a night after each move. */
function check(old, move, { night, story }) {
    const ground = E.begin({ seed: 1, shape: night.shape }).cells;
    const awake = places(night, (what) => what === 'rabbit');
    night.cells.forEach((what, i) => {
        assert.equal(what === null, ground[i] === null, 'nothing stands where there is no ground');
        if (what !== null) assert.ok(names.has(what), what);
        // No three alike are left standing. The last thing of a line, and rabbits that are awake, may stand in any number.
        if (E.GROWS[what]) assert.ok(E.group(night.cells, i).length < 3, `three times ${what} after ${night.moves}`);
    });
    assert.deepEqual(Object.keys(night.ages).map(Number).sort((a, b) => a - b), awake, 'each rabbit has its age, and nothing else has');
    if (!night.over) awake.forEach((i) => assert.ok(E.group(night.cells, i).some((j) => E.near(night.cells, j).some((n) => night.cells[n] === '')), 'no rabbit is shut in and awake'));
    assert.ok(night.meteor >= 0 && night.rewind >= 0 && night.turn <= night.length);
    // The points of the story are the points of the score.
    const points = story.reduce((sum, one) => sum + (one.points || 0) + (one.tally || 0), 0);
    if (move !== 'U') assert.equal(night.score - old.score, points, `points after ${night.moves}`);
    // At every moment there is something to press, or the night is over.
    if (!night.over) assert.ok(free(night).length || night.meteor || E.canRewind(night), `stuck after ${night.moves}`);
    if (night.over === 'full' && move !== 'F') assert.ok(!free(night).length && !night.meteor && !E.canRewind({ ...night, over: '' }));
    if (night.over) assert.equal(night.turn === night.length || !free(night).length || move === 'F', true);
    // All helps ever given: the start, and one for each wish.
    assert.ok(night.meteor + night.rewind + night.undone <= 4 + night.granted, 'no help from nowhere');
}

for (const shape of Object.keys(E.SHAPES)) test(`many nights on ${shape}: the rules hold after every move, and the night played again is the same`, () => {
    for (let s = 0; s < 200 * MANY; s += 1) {
        const night = wander(s, shape, s % 6 === 0, check);
        const again = E.again({ seed: night.seed, shape: night.shape, first: night.first, moves: night.moves });
        assert.deepEqual(again, night);
        assert.ok(night.moves.length < 1200, 'fits in the field for the moves');
    }
});

test('rewind gives exactly the old moon, in any order with pocket and meteor, and never a wish or a help twice', () => {
    const same = ['cells', 'ages', 'born', 'hand', 'next', 'pocket', 'drawn', 'score', 'turn', 'meteor', 'wish', 'granted', 'grown', 'best'];
    for (let s = 0; s < 200 * MANY; s += 1) {
        const past = []; // the nights before each put or meteor
        wander(s, Object.keys(E.SHAPES)[s % 4], false, (old, move, { night }) => {
            if (move === 'U') {
                const before = past.pop();
                same.forEach((key) => assert.deepEqual(night[key], before[key], `${key} after ${night.moves}`));
                assert.equal(night.undone, old.undone + 1);
                assert.ok(night.rewind < old.rewind);
            } else if (move !== 'P') past.push(old);
        });
    }
});

test('no draw is lost: the things put down, in the hand, next and in the pocket are the things of the seed in their order', () => {
    for (let s = 0; s < 100 * MANY; s += 1) {
        const used = []; // what left the hand; a meteor is an empty step
        const night = wander(s, 'full', false, (old, move, { night: now }) => { if (move === 'U') used.pop(); else if (move !== 'P') used.push(move[0] === 'M' ? '' : old.hand); assert.equal(used.filter(Boolean).length, now.turn); });
        if (night.over && night.cells) {
            const all = [...used, night.hand, night.next, night.pocket].filter(Boolean).sort();
            let clean = E.begin({ seed: night.seed });
            const drawn = [clean.hand, clean.next];
            // The same seed on an empty moon, to read the row of things.
            while (drawn.length < night.drawn) { clean = E.play({ ...clean, turn: 1, over: '', cells: clean.cells.map((what) => (what === null ? null : '')), ages: {} }, PLACES[1]).night; drawn.push(clean.next); }
            assert.deepEqual(all, drawn.sort());
        }
    }
});

test('another way of play does not change what comes next', () => {
    for (let s = 0; s < 200; s += 1) {
        const rows = [0, 1].map((other) => { let night = E.begin({ seed: s }); const row = []; for (let k = 0; k < 15; k += 1) { const open = free(night); row.push(night.hand); night = E.play(night, PLACES[open[other ? 0 : open.length - 1]]).night; } return row; });
        assert.deepEqual(rows[0], rows[1]);
    }
});

test('the hint is true: it says what a press then grows', () => {
    for (let s = 0; s < 300; s += 1) wander(s, Object.keys(E.SHAPES)[s % 4], s % 5 === 0, (old, move, done) => {
        if (move.length > 1 || /[PUF]/.test(move) || old.hand === 'rabbit') return;
        const at = PLACES.indexOf(move);
        const grown = done.story.filter((one) => one.kind === 'grow' && one.at === at);
        const first = done.story.findIndex((one) => one.kind === 'sleep');
        const own = first < 0 ? grown : done.story.slice(0, first).filter((one) => one.kind === 'grow' && one.at === at);
        assert.equal(E.hint(old, at), own.length ? own[own.length - 1].next : '');
    });
});

test('fast: a move under 1 ms, a hint for all places under 5 ms', () => {
    let moves = 0; let hints = 0;
    const nights = [];
    for (let s = 0; s < 60; s += 1) wander(s, 'full', false, (old, move) => nights.push([old, move]));
    let start = performance.now();
    nights.forEach(([old, move]) => { E.play(old, move); moves += 1; });
    const move = (performance.now() - start) / moves;
    start = performance.now();
    nights.forEach(([old]) => { for (let i = 0; i < 36; i += 1) E.hint(old, i); hints += 1; });
    const hint = (performance.now() - start) / hints;
    assert.ok(move < 1, `a move takes ${move} ms`);
    assert.ok(hint < 5, `hints take ${hint} ms`);
    console.log(`a move ${(move * 1000).toFixed(0)} µs, the hints of a whole moon ${(hint * 1000).toFixed(0)} µs`);
});
