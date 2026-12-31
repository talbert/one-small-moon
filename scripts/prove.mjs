// Proves the installed app on the developer instance (alias pdi, always). It plays nights in Node, saves them through the server code
// of the app and compares. At the end it deletes only the rows that it made itself.
//   node scripts/prove.mjs
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { moonEngine } from '../src/engine/moon.js';
import { moonName } from '../src/words/words.js';
import { playAgain } from '../src/server/night-rules.js';
import { nightKey } from '../src/server/calendar.js';
import { playNight, playWell } from '../test/stand-in/player.mjs';
import { PROJECT, modules } from './modules.mjs';

const E = moonEngine();
const SCOPE = 'x_906694_smallmoon';
let failed = 0;
const say = (ok, words) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${words}`); };

/** Runs a script in the scope of the app and gives what it returns. */
function server(body) {
    return new Promise((resolve, reject) => {
        const run = spawn(join(modules(), '.bin/now-sdk'), ['exec', '-a', 'pdi', '--scope', SCOPE, '--no-record-for-rollback', '--reason', 'One Small Moon proof', '-o', 'json'], { cwd: PROJECT });
        let out = '', faults = '';
        run.stdout.on('data', (d) => { out += d; });
        run.stderr.on('data', (d) => { faults += d; });
        run.on('close', () => {
            try {
                const line = JSON.parse(out).output.map((o) => (typeof o === 'string' ? o : o.message ?? JSON.stringify(o))).find((o) => o.includes('ANSWER'));
                resolve(JSON.parse(line.slice(line.indexOf('ANSWER') + 6)));
            } catch { reject(new Error(`The instance gave no answer: ${out}${faults}`.slice(0, 2000))); }
        });
        run.stdin.end(`gs.info('ANSWER' + JSON.stringify((function () { ${body} })()))`);
    });
}
/** One call of the script include, as a data broker makes it. */
const call = (method, input = {}) => server(`var from = new Date().getTime(); var a = new ${SCOPE}.MoonServer().${method}(${JSON.stringify({ round: 9, ...input })}); a.ms = new Date().getTime() - from; return a;`);
const bodyOf = ({ seed, shape, first, moves }, night_key = '') => ({ seed, shape, first, moves, night_key });
const mine = new Set();
async function save(one, key) {
    const answer = await call('saveMoon', bodyOf(one, key));
    if (answer.ok && answer.data.fit === 'new') mine.add(answer.data.sys_id);
    return answer;
}
const seedOf = () => 1 + Math.floor(Math.random() * 2147483645);
let madeNight = '';

try {
    const today = nightKey(Date.now());
    const state = await server(`var out = {}; ['moon', 'note', 'night'].forEach(function (t) { var g = new GlideRecord('${SCOPE}_' + t); out[t] = g.isValid(); });
        var n = new GlideRecord('${SCOPE}_night'); n.addQuery('night_key', '${today}'); n.query(); out.there = n.next(); return out;`);
    say(state.moon && state.note && state.night, 'the three tables are there');

    const tonight = await call('tonight');
    if (!state.there) madeNight = today;
    say(tonight.ok && tonight.round === 9 && tonight.data.key === today && Object.keys(E.SHAPES).includes(tonight.data.shape) && tonight.data.seed > 0, `tonight answers in ${tonight.ms} ms: ${tonight.data?.key}, ${tonight.data?.shape}, ${tonight.data?.name}, ${tonight.data?.of} players`);
    const twice = await call('tonight');
    say(twice.data.seed === tonight.data.seed && twice.data.shape === tonight.data.shape, 'a second question gives the same moon');

    const nights = [...Object.keys(E.SHAPES).map((shape) => playWell({ seed: seedOf(), shape })), playWell({ seed: seedOf(), first: true }), playNight({ seed: seedOf() })];
    // A player has one first night. When this player has one already, the proof must be refused here.
    const had = await server(`var g = new GlideRecord('${SCOPE}_moon'); g.addQuery('grower', gs.getUserID()); g.addQuery('first', true); g.query(); return g.next();`);
    for (const one of nights) {
        const { ok, data, ms, code } = await save(one);
        if (one.first && had) { say(!ok && code === 'first_taken', `a second first night of this player is refused: ${code}`); continue; }
        const { grown } = playAgain(E, one);
        say(ok && data.score === one.night.score && data.turns === one.night.turn && data.ended === one.night.over && data.cells.join() === one.night.cells.join() && data.name === moonName(one.seed, one.night.best)
            && Object.keys(grown).every((k) => data.grown[k] === grown[k]), `${one.shape}${one.first ? ', first night' : ''}: ${one.moves.length} letters, ${one.night.score} points in Node, ${data?.score ?? code} on the server (${ms} ms), "${data?.name}", place ${data?.rank} of ${data?.of}`);
    }
    const [one] = nights;
    const again = await save(one);
    say(again.ok && again.data.fit === 'same' && mine.has(again.data.sys_id), 'a second save of the same night gives the same row');
    const at = one.moves.search(/[0-9a-z]/), taken = E.PLACES[E.begin(one).cells.findIndex((c) => c)];
    const changed = await save({ ...one, moves: one.moves.slice(0, at) + taken + one.moves.slice(at + 1) });
    say(!changed.ok && changed.code === 'bad_moves', `a changed move is refused: ${changed.code}, "${changed.message}"`);
    const short = await save({ ...one, moves: E.split(one.moves).slice(0, 5).join('') });
    say(short.code === 'not_finished', `a night that is not over is refused: ${short.code}`);
    say((await save({ ...one, moves: 'a b' })).code === 'invalid_body', 'moves of a wrong form are refused');
    say((await save(playNight({ seed: 5 }), today)).code === 'wrong_night', 'another seed for tonight is refused: wrong_night');

    const race = playNight({ seed: seedOf() });
    const all = await Promise.all([1, 2, 3, 4].map(() => save(race)));
    say(all.every((a) => a.ok) && new Set(all.map((a) => a.data.sys_id)).size === 1, `four saves at the same time: ${all.map((a) => a.data?.fit ?? a.code).join(', ')}, ${new Set(all.map((a) => a.data?.sys_id)).size} row`);
    const twin = await server(`var a = new GlideRecord('${SCOPE}_moon'); a.get('${all[0].data.sys_id}'); var b = new GlideRecord('${SCOPE}_moon'); b.initialize(); b.setValue('claim', a.getValue('claim'));
        var id = ''; try { id = b.insert() || ''; } catch (e) { id = ''; } var c = new GlideAggregate('${SCOPE}_moon'); c.addQuery('claim', a.getValue('claim')); c.addAggregate('COUNT'); c.query(); c.next(); return { id: String(id), rows: Number(c.getAggregate('COUNT')) };`);
    say(twin.id === '' && twin.rows === 1, `the database refuses a second row with the same claim: ${JSON.stringify(twin)}`);

    // The review rules. `P<place>PPF` is the same moon as `P<place>F`: two pocket presses change nothing.
    const seed = seedOf();
    const at2 = E.PLACES[E.begin({ seed }).cells.findIndex((c) => c === '')];
    const plain = await save({ seed, shape: 'full', first: false, moves: `P${at2}F` });
    const padded = await save({ seed, shape: 'full', first: false, moves: `P${at2}PPF` });
    say(plain.ok && padded.ok && padded.data.fit === 'same' && padded.data.sys_id === plain.data.sys_id, `moves that change nothing give no second row: ${padded.data?.fit ?? padded.code}`);
    const opener = { seed: seedOf(), shape: 'full', first: true, moves: 'F' };
    const one1 = await save(opener), one2 = await save({ ...opener, seed: seedOf() });
    say((had ? one1.code === 'first_taken' : one1.ok) && one2.code === 'first_taken', `one first night for a player: ${one1.data?.fit ?? one1.code}, then ${one2.code}`);
    const past = await save(playNight({ seed: seedOf(), stop: 5 }), nightKey(Date.now() - 2 * 86400000));
    say(past.code === 'night_gone', `a night of two days ago is refused: ${past.code}`);

    const own = playWell({ seed: tonight.data.seed, shape: tonight.data.shape });
    const night = await save(own, today);
    say(night.ok && night.data.score === own.night.score && night.data.night.of >= 1, `tonight's moon: ${night.data?.score} points, place ${night.data?.night?.rank} of ${night.data?.night?.of}`);
    const list = await call('tonight');
    say(list.data.mine && list.data.mine.score >= own.night.score && list.data.best.length >= 1, 'tonight has the own best try');
    const me = await call('me');
    say(me.ok && me.data.nights >= mine.size && me.data.best.score >= Math.max(...nights.filter((n) => !(n.first && had)).map((n) => n.night.score)) && me.data.found.sprout.count > 0 && me.data.goal.mine, `me answers in ${me.ms} ms: ${me.data.nights} nights, ${Object.keys(me.data.found).length} things found, best ${me.data.best.score}`);
    const sky = await call('sky', { tab: 'mine', page: 0, limit: 3 });
    say(sky.ok && sky.data.moons.length === 3 && sky.data.of >= mine.size, `the sky answers in ${sky.ms} ms`);
    const id = again.data.sys_id;
    const note = await call('leaveNote', { moon: id, text: ' A note of the proof. ' });
    const moon = await call('moon', { id });
    say(note.ok && moon.data.notes[0]?.text === 'A note of the proof.' && moon.data.moves === one.moves && moon.data.same_rules, `one moon with its moves and a note answers in ${moon.ms} ms`);
    const more = [];
    for (const text of ['two', 'three', 'four']) more.push(await call('leaveNote', { moon: id, text }));
    say(more[0].ok && more[1].ok && more[2].code === 'note_limit', `the fourth note on a moon is refused: ${more[2].code}, "${more[2].message}"`);

    // The unique indexes of `once` and `slot`: a second row with the same value is refused by the database itself.
    const indexes = await server(`function dup(table, field, id, other) { var a = new GlideRecord(table); if (other) { a.addQuery('moon', id); a.addNotNullQuery(field); a.query(); a.next(); } else a.get(id);
            var b = new GlideRecord(table); b.initialize(); b.setValue(field, a.getValue(field)); if (other) { b.setValue('moon', id); b.setValue('text', 'x'); } else b.setValue('claim', 'proof:' + gs.generateGUID());
            var made = ''; try { made = String(b.insert() || ''); } catch (e) { made = ''; } if (made) { var k = new GlideRecord(table); if (k.get(made)) k.deleteRecord(); } return { value: String(a.getValue(field)), refused: made === '' }; }
        return { once: dup('${SCOPE}_moon', 'once', '${id}', false), slot: dup('${SCOPE}_note', 'slot', '${id}', true) };`);
    say(indexes.once.refused && indexes.once.value !== 'null' && indexes.slot.refused && indexes.slot.value !== 'null', `the database refuses a second row with the same once or slot: ${JSON.stringify(indexes)}`);

    // Another grower: the row of this proof is given to nobody, then the same moon is sent again.
    await server(`var g = new GlideRecord('${SCOPE}_moon'); if (g.get('${plain.data?.sys_id}')) { g.setValue('grower', ''); g.update(); } return true;`);
    const stolen = await save({ seed, shape: 'full', first: false, moves: `P${at2}F` });
    say(stolen.code === 'taken', `the moon of another grower cannot be saved again: ${stolen.code}`);
} finally {
    const gone = await server(`var n = 0; ${JSON.stringify([...mine])}.forEach(function (id) { var t = new GlideRecord('${SCOPE}_note'); t.addQuery('moon', id); t.query(); while (t.next()) t.deleteRecord();
        var r = new GlideRecord('${SCOPE}_moon'); if (r.get(id) && r.deleteRecord()) n++; });
        var d = 0; if ('${madeNight}') { var m = new GlideRecord('${SCOPE}_moon'); m.addQuery('night_key', '${madeNight}'); m.query();
            var k = new GlideRecord('${SCOPE}_night'); k.addQuery('night_key', '${madeNight}'); k.query(); if (!m.hasNext() && k.next() && k.deleteRecord()) d++; } return { n: n, d: d };`);
    say(gone.n === mine.size, `deleted: ${gone.n} of ${mine.size} moons of this proof with their notes, and ${gone.d} night`);
}
process.exit(failed ? 1 : 0);
