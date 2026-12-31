// The server code with a stand-in for Glide: saving, tonight, the player, the sky, one moon and its guest book.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { db, resetDb } from './stand-in/glide.mjs';
import { playNight } from './stand-in/player.mjs';
import { moonEngine } from '../src/engine/moon.js';
import { moonName } from '../src/words/words.js';
import { isMoonBody, moonOf, noteText, playAgain } from '../src/server/night-rules.js';
import { BROKERS } from '../src/native/kit.mjs';

const core = await import('../src/server/moon-core.ts');
const api = await import('../src/server/moon-api.ts');
const { saveMoonCore, tonightCore, meCore, skyCore, moonCore, leaveNoteCore } = core;
const E = moonEngine();
const SHAPES = Object.keys(E.SHAPES);
const { MOON_TABLE: MOON, NOTE_TABLE: NOTE, NIGHT_TABLE: NIGHT } = core;
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const bodyOf = ({ seed, shape, first, moves }, night_key = '') => ({ seed, shape, first, moves, night_key });
const save = (one, key) => saveMoonCore(bodyOf(one, key));
const as = (user, work) => { const was = db.user; db.user = user; try { return work(); } finally { db.user = was; } };
const tonight = (more = {}) => { const { data } = tonightCore(); return { key: data.key, ...playNight({ seed: data.seed, shape: data.shape, ...more }) }; };

beforeEach(resetDb);

test('a finished night gets the points of the engine, on all shapes, and sent points are ignored', () => {
    for (const [i, shape] of SHAPES.entries()) for (const first of shape === 'full' ? [false, true] : [false]) {
        const one = playNight({ seed: 100 + i, shape, first });
        const { ok, status, data } = saveMoonCore({ ...bodyOf(one), score: 99999999, best: 'sun' });
        assert.equal(ok, true);
        assert.equal(status, 201);
        assert.deepEqual([data.score, data.turns, data.best, data.ended, data.shape], [one.night.score, one.night.turn, one.night.best, one.night.over, shape]);
        assert.deepEqual(data.cells, one.night.cells);
        assert.equal(data.name, moonName(one.seed, one.night.best));
        for (const [name, n] of Object.entries(one.night.grown)) assert.equal(data.grown[name], n, name);
        assert.ok(data.grown.sprout > 0);
    }
});
test('a second save of the same night gives the same row', () => {
    const one = playNight({ seed: 5 });
    const a = save(one), b = save(one);
    assert.deepEqual([a.data.fit, a.status, b.data.fit, b.status], ['new', 201, 'same', 200]);
    assert.equal(a.data.sys_id, b.data.sys_id);
    assert.deepEqual([b.data.is_best, b.data.rank, b.data.of], [true, 1, 1]);
    assert.equal(db[MOON].length, 1);
    assert.equal(as('bob', () => save(one)).code, 'taken');
});
test('two saves at the same moment make one row, and both get it', () => {
    const one = playNight({ seed: 6 });
    let other;
    db.beforeInsert = () => { db.beforeInsert = null; other = save(one); };
    const mine = save(one);
    assert.deepEqual([mine.ok, other.ok, mine.data.fit, other.data.fit, db[MOON].length], [true, true, 'same', 'new', 1]);
    assert.equal(mine.data.sys_id, other.data.sys_id);
});
test('a changed, a short and a long night are refused, and nothing is written', () => {
    const one = playNight({ seed: 7 });
    const at = one.moves.search(/[0-9a-z]/);
    const taken = E.PLACES[E.begin({ seed: 7 }).cells.findIndex((c) => c)];
    assert.equal(save({ ...one, moves: one.moves.slice(0, at) + taken + one.moves.slice(at + 1) }).code, 'bad_moves');
    assert.equal(save({ ...one, moves: `${one.moves}F` }).code, 'bad_moves');
    assert.equal(save({ ...one, moves: E.split(one.moves).slice(0, 10).join('') }).code, 'not_finished');
    assert.equal(db[MOON].length, 0);
    assert.deepEqual(db.errors, []);
});
test('the form of what comes in is checked', () => {
    const good = bodyOf(playNight({ seed: 8 }));
    assert.equal(isMoonBody(good, SHAPES), true);
    const wrong = [null, 'x', {}, { ...good, seed: 0 }, { ...good, seed: 1.5 }, { ...good, seed: '8' }, { ...good, seed: 2147483647 }, { ...good, shape: 'square' }, { ...good, shape: 'constructor' }, { ...good, first: 'true' },
        { ...good, moves: '' }, { ...good, moves: 'a'.repeat(4001) }, { ...good, moves: 'aM' }, { ...good, moves: 'a b' }, { ...good, moves: 'a\n' }, { ...good, moves: ['a'] }, { ...good, night_key: '2026-13-01' }, { ...good, night_key: null },
        { ...good, first: true, shape: 'ring' }, { ...good, first: true, night_key: '2026-12-24' }];
    for (const body of wrong) { assert.equal(isMoonBody(body, SHAPES), false, JSON.stringify(body)?.slice(0, 80)); assert.equal(saveMoonCore(body).code, 'invalid_body'); }
});
test("tonight's moon is one for everybody, made at the first question and not from the date", () => {
    assert.equal(db[NIGHT].length, 0);
    const a = tonightCore().data, b = as('bob', () => tonightCore().data);
    assert.deepEqual([a.key, a.seed, a.shape, a.name], [b.key, b.seed, b.shape, b.name]);
    assert.equal(a.key, '2026-12-24');
    assert.equal(a.ms_left, 4 * 3600000);
    assert.equal(db[NIGHT].length, 1);
    const seeds = new Set(Array.from({ length: 5 }, () => { resetDb(); return tonightCore().data.seed; }));
    assert.ok(seeds.size > 1);
    db.now += 5 * 3600000;
    assert.equal(tonightCore().data.key, '2026-12-25');
});
test('two first questions of a night at the same moment get the same seed', () => {
    let other;
    db.beforeInsert = () => { db.beforeInsert = null; other = tonightCore().data; };
    const mine = tonightCore().data;
    assert.deepEqual([mine.seed, mine.shape, db[NIGHT].length], [other.seed, other.shape, 1]);
});
test("the list of tonight has the best try of each player, and a place among them", () => {
    const long = tonight(), short = tonight({ stop: 12 });
    assert.ok(long.night.score > short.night.score);
    save(short, short.key);
    assert.equal(tonightCore().data.mine.rank, 1);
    const other = tonight({ stop: 9 });
    as('bob', () => { save(long, long.key); save(other, other.key); });
    const { best, mine, of } = tonightCore().data;
    assert.deepEqual(best.map((m) => [m.grower, m.score, m.mine]), [['Bob Example', long.night.score, false], ['Ann Example', short.night.score, true]]);
    assert.deepEqual([mine.score, mine.rank, mine.of, of], [short.night.score, 2, 2, 2]);
    assert.deepEqual(as('bob', () => save(long, long.key)).data.night, { rank: 1, of: 2, score: long.night.score });
});
test('another moon cannot count for tonight, and a night that ends after midnight still counts for its day', () => {
    const own = playNight({ seed: 9 });
    assert.equal(save(own, '2026-12-24').code, 'wrong_night');
    const one = tonight();
    assert.equal(save({ ...own, seed: one.seed }, one.key).ok, false);
    assert.equal(save(one, '2026-12-25').code, 'wrong_night');
    db.now += 4.5 * 3600000;
    const late = save(one, one.key);
    assert.deepEqual([late.ok, late.data.night_key, late.data.day], [true, '2026-12-24', '2026-12-25']);
    assert.equal(tonightCore().data.of, 0);
});
test('the place, the own best and the next goal', () => {
    const nights = [3, 4, 5, 6].map((seed) => playNight({ seed })).sort((a, b) => a.night.score - b.night.score);
    as('bob', () => save(nights[1]));
    as('cyd', () => save(nights[3]));
    const low = save(nights[0]).data;
    assert.deepEqual([low.rank, low.of, low.is_best, low.my_best], [3, 3, true, nights[0].night.score]);
    assert.deepEqual([low.next.score, low.next.name], [nights[1].night.score, `Bob's ${moonName(nights[1].seed, nights[1].night.best)}`]);
    const better = save(nights[2]).data;
    assert.deepEqual([better.rank, better.of, better.is_best, better.next.score], [2, 4, true, nights[3].night.score]);
    assert.equal(save(nights[0]).data.is_best, false);
    assert.equal(as('cyd', () => save(nights[3])).data.next, null);
    const me = meCore().data;
    assert.deepEqual(me.goals.map((g) => [g.mine ?? false, g.score]), [[true, nights[2].night.score], [false, nights[3].night.score]]);
    assert.deepEqual(me.goal, me.goals[0]);
});
test('me: a new player, then all things that were found, with the first day', () => {
    assert.deepEqual(meCore().data, { nights: 0, best: null, found: {}, goal: null, goals: [], history: [] });
    const [a, b] = [playNight({ seed: 11 }), playNight({ seed: 12 })];
    const [x, y] = [save(a).data, (db.now += 86400000, save(b).data)];
    const { nights, best, found, history } = meCore().data;
    assert.equal(nights, 2);
    assert.equal(best.score, Math.max(x.score, y.score));
    for (const name of new Set([...Object.keys(x.grown), ...Object.keys(y.grown)])) assert.deepEqual(found[name], { count: (x.grown[name] ?? 0) + (y.grown[name] ?? 0), first: x.grown[name] ? x.day : y.day });
    assert.deepEqual(history.map((h) => [h.score, h.day]), [[x.score, '2026-12-24'], [y.score, '2026-12-25']]);
});
test('a taken move counts for nothing in the almanac', () => {
    const { cells } = E.begin({ seed: 13 });
    const free = cells.flatMap((c, i) => (c === '' ? [E.PLACES[i]] : []));
    const plain = playAgain(E, { seed: 13, shape: 'full', first: false, moves: `${free[0]}F` });
    const back = playAgain(E, { seed: 13, shape: 'full', first: false, moves: `${free[1]}U${free[0]}F` });
    assert.deepEqual(back.grown, plain.grown);
    assert.equal(playAgain(E, { seed: 13, shape: 'full', first: false, moves: 'M' }), null);
});
test('the sky: tabs, pages and limits', () => {
    const one = tonight({ stop: 9 });
    save(one, one.key);
    for (let seed = 20; seed < 25; seed++) as('bob', () => save(playNight({ seed, stop: 20 })));
    const all = skyCore({ tab: 'all', page: 0, limit: 4 }).data, rest = skyCore({ tab: 'all', page: 1, limit: 4 }).data;
    assert.deepEqual([all.of, all.moons.length, rest.moons.length], [6, 4, 2]);
    const scores = [...all.moons, ...rest.moons].map((m) => m.score);
    assert.deepEqual(scores, scores.toSorted((a, b) => b - a));
    assert.equal(skyCore({ tab: 'tonight' }).data.of, 1);
    assert.deepEqual(skyCore({ tab: 'mine' }).data.moons.map((m) => m.mine), [true]);
    for (const input of [{}, { tab: 'x', page: NaN, limit: NaN }, { page: -5, limit: 1e9 }]) assert.equal(skyCore(input).data.moons.length, 6);
    assert.equal('claim' in all.moons[0] || 'moves' in all.moons[0], false);
});
test("one moon: its moves, but not those of another player for tonight's moon", () => {
    const own = playNight({ seed: 30 }), one = tonight();
    const [a, b] = as('bob', () => [save(own).data, save(one, one.key).data]);
    assert.deepEqual([moonCore(a.sys_id).data.moves, moonCore(a.sys_id).data.same_rules], [own.moves, true]);
    assert.deepEqual([moonCore(b.sys_id).data.moves, moonCore(b.sys_id).data.hidden], ['', true]);
    assert.equal(as('bob', () => moonCore(b.sys_id)).data.moves, one.moves);
    db.now += 5 * 3600000;
    assert.equal(moonCore(b.sys_id).data.moves, one.moves);
    for (const id of ['', 'x', 'a'.repeat(32), null]) assert.equal(moonCore(id).code, 'no_moon');
});
test('the guest book', () => {
    const { sys_id } = save(playNight({ seed: 31, stop: 5 })).data;
    const done = as('bob', () => leaveNoteCore({ moon: sys_id, text: '  Nice\n\trabbits.  ' }));
    assert.deepEqual([done.status, done.data.notes_count, done.data.notes[0].text, done.data.notes[0].author, done.data.notes[0].mine], [201, 1, 'Nice rabbits.', 'Bob Example', true]);
    assert.equal(moonCore(sys_id).data.notes[0].mine, false);
    assert.equal(leaveNoteCore({ moon: sys_id, text: ' \n ' }).code, 'note_empty');
    assert.equal(leaveNoteCore({ moon: sys_id, text: 'a'.repeat(201) }).code, 'note_too_long');
    assert.equal(leaveNoteCore({ moon: 'b'.repeat(32), text: 'a' }).code, 'no_moon');
    assert.equal(leaveNoteCore(null).code, 'no_moon');
    assert.equal(db[NOTE].length, 1);
    assert.equal(noteText('<b>a</b>'), '<b>a</b>');
    assert.equal(moonOf('', 'Quiet Moon'), 'Quiet Moon');
});
test('a fault of the database is said in plain words and logged', () => {
    const one = playNight({ seed: 32 });
    db.broken = true;
    for (const answer of [save(one), tonightCore(), meCore(), skyCore({}), moonCore('a'.repeat(32))]) { assert.equal(answer.ok, false); assert.equal(answer.status, 500); assert.doesNotMatch(answer.message, /Error|database/); }
    assert.equal(db.errors.length, 5);
});
test('the functions for the pages take texts and numbers, and give the round back', () => {
    const one = playNight({ seed: 40, first: true });
    const done = api.saveMoonForPage({ seed: '40', shape: 'full', first: 'true', moves: one.moves, night_key: null, round: 7 });
    assert.deepEqual([done.ok, done.round, done.data.score], [true, 7, one.night.score]);
    assert.deepEqual(Object.keys(api.saveMoonForPage({ seed: 1, round: 2 })), ['ok', 'round', 'code', 'message']);
    assert.equal(api.moonForPage({ id: done.data.sys_id }).data.first, true);
    assert.equal(api.tonightForPage({ round: 3 }).round, 3);
    assert.equal(api.meForPage({}).data.nights, 1);
    assert.equal(api.skyForPage({ tab: 'mine', page: 0, limit: 0 }).data.moons.length, 1);
    assert.equal(api.leaveNoteForPage({ moon: done.data.sys_id, text: 'Hello' }).ok, true);
});
test('the REST routes', () => {
    const call = (route, text) => { const out = {}; route({ body: { dataString: text } }, { setStatus: (s) => { out.status = s; }, setBody: (b) => { out.body = b; } }); return out; };
    const { seed, shape, moves } = playNight({ seed: 50 });
    assert.equal(call(api.saveMoon, JSON.stringify({ seed, shape, moves })).status, 201);
    for (const text of ['', '{', 'null', '[]', 'x'.repeat(7000)]) assert.deepEqual([call(api.saveMoon, text).status, call(api.saveMoon, text).body.error.code], [400, 'invalid_body']);
    assert.equal(call(api.tonight).body.key, '2026-12-24');
    assert.equal(call(api.me).body.nights, 1);
});
test('the bridge, the brokers and package.json agree', () => {
    const bridge = read('src/fluent/api.now.ts');
    const { name, version } = JSON.parse(read('package.json'));
    const paths = [...bridge.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(paths)], [`x_906694_smallmoon/${name}/${version}/src/server/moon-api.ts`]);
    for (const { method } of Object.values(BROKERS)) { assert.ok(bridge.includes(`    ${method}(input) {`), method); assert.equal(typeof api[`${method}ForPage`], 'function'); }
});
test('the lists of the table hold all that the engine can give', () => {
    const tables = read('src/fluent/tables.now.ts');
    for (const name of [...Object.keys(E.WORTH).filter((n) => n !== 'rabbit'), ...SHAPES]) assert.match(tables, new RegExp(`\\n +${name}: \\{ label:`), name);
});

// ---- the review findings ----

const free = (seed, n = 0) => E.PLACES[E.begin({ seed }).cells.flatMap((c, i) => (c === '' ? [i] : []))[n]];
const short = (seed, moves, first = false) => ({ seed, shape: 'full', first, moves });

test('one moon once: moves that change nothing do not make a second row', () => {
    const at = free(70);
    const a = save(short(70, `P${at}F`)), b = save(short(70, `P${at}PPF`));
    assert.deepEqual([a.data.fit, b.ok, b.data.fit, db[MOON].length], ['new', true, 'same', 1]);
    assert.equal(a.data.sys_id, b.data.sys_id);
});
test("another player cannot save a moon that is in the sky, also with a longer text or at the same moment", () => {
    const one = short(71, `P${free(71)}F`);
    save(one);
    assert.equal(as('bob', () => save({ ...one, moves: `P${free(71)}PPF` })).code, 'taken');
    assert.equal(db[MOON].length, 1);
    const two = short(72, `${free(72)}F`);
    let other;
    db.beforeInsert = () => { db.beforeInsert = null; other = as('bob', () => save(two)); };
    assert.equal(save(two).code, 'taken');
    assert.deepEqual([other.data.fit, db[MOON].length], ['new', 2]);
});
test("tonight's moon of yesterday counts for one hour after midnight, and no later", () => {
    const one = tonight({ stop: 9 }), more = { ...one, moves: 'F' };
    db.now = Date.UTC(2026, 11, 25, 7, 59); // 00:59 in Denver
    assert.equal(save(one, one.key).ok, true);
    db.now = Date.UTC(2026, 11, 25, 8, 1); // 01:01
    assert.equal(save(more, one.key).code, 'night_gone');
    assert.equal(as('bob', () => save(more, one.key)).code, 'night_gone');
    assert.equal(save(one, one.key).data.fit, 'same', 'a moon that is up already still answers');
    assert.equal(save(more, '2026-12-27').code, 'wrong_night');
    assert.equal(db[MOON].length, 1);
});
test('one first night for each player, also at the same moment', () => {
    const a = short(73, 'F', true), b = short(74, 'F', true);
    assert.equal(save(a).ok, true);
    assert.equal(save(b).code, 'first_taken');
    assert.equal(save(a).data.fit, 'same');
    assert.equal(save(short(74, 'F')).ok, true, 'a later night is free');
    assert.equal(as('bob', () => save(b)).ok, true);
    let other;
    db.beforeInsert = () => { db.beforeInsert = null; other = as('cyd', () => save(short(75, 'F', true))); };
    assert.equal(as('cyd', () => save(short(76, 'F', true))).code, 'first_taken');
    assert.equal(other.ok, true);
    assert.equal(db[MOON].filter((row) => row.grower === 'cyd').length, 1);
});
test('at most 3 notes of one author on one moon, with a plain message, also at the same moment', () => {
    const { sys_id } = save(short(77, 'F')).data;
    const note = (text) => as('bob', () => leaveNoteCore({ moon: sys_id, text }));
    assert.deepEqual([note('one').ok, note('two').ok], [true, true]);
    let other;
    db.beforeInsert = () => { db.beforeInsert = null; other = note('three'); };
    const late = note('three too');
    assert.deepEqual([other.ok, late.code, db[NOTE].length], [true, 'note_limit', 3]);
    assert.match(note('four').message, /3 notes/);
    assert.equal(leaveNoteCore({ moon: sys_id, text: 'mine' }).ok, true, 'another author is free');
    assert.equal(db[NOTE].length, 4);
});
