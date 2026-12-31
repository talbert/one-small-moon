// The words: complete, short, plain, and never the same joke twice in a row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';
import * as words from '../src/words/words.js';

const { ADJECTIVES, ALMANAC, COACH, LINES, SHAPES, THINGS, TO_FIND, fill, lineFor, moonName, say, wants, wishText } = words;
const E = moonEngine();

/** Every text in a module value, with its place. */
function* texts(value, at) {
    if (typeof value === 'string') yield [at, value];
    else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) yield* texts(inner, `${at}.${key}`);
}
const all = [...texts({ ...words }, 'words')];

test('plain letters, no long dash, no emoji, no shouting, no double space', () => {
    assert.ok(all.length > 300);
    for (const [at, text] of all) {
        assert.match(text, /^[\x20-\x7e]+$/, at);
        assert.doesNotMatch(text, / - |--|!!|! .*!|  |^ | $|\.\./, `${at}: ${text}`);
    }
});

test('a line is short, is a sentence, and stands only once', () => {
    const lines = [...texts(LINES, 'LINES'), ...texts(COACH, 'COACH')];
    for (const [at, text] of lines) {
        assert.ok(text.length <= 82, `${at} has ${text.length} letters`);
        assert.match(text, /^[A-Z0-9{].*[.!]$/, at);
        for (const mark of text.match(/\{\w+\}/g) || []) assert.match(mark, /^\{([nN]|[tT]hings?|[gG]ift|[pP]laces)\}$/, at);
        assert.ok((text.match(/[.!?]/g) || []).length <= 4, `${at} is long-winded`);
    }
    assert.equal(new Set(lines.map(([, text]) => text)).size, lines.length);
});

test('what happens often has at least 6 lines', () => {
    for (const key of ['flower', 'bush', 'tree', 'treehouse', 'carrots', 'chain2', 'chain3', 'chain4', 'four', 'rabbit', 'sleep', 'meteor', 'back', 'beam', 'wish', 'nearlyFull', 'sunrise', 'full', 'alone', 'pair', 'aloneShort', 'pairShort', 'rabbits', 'start'])
        assert.ok(LINES[key].length >= 6, key);
});

test('all 15 things have a name and a use, and the engine agrees', () => {
    const names = [...E.PLANTS, 'rabbit', ...E.RABBITS, 'moonbeam', 'meteor'];
    assert.deepEqual(Object.keys(THINGS).sort(), [...names].sort());
    for (const name of names) assert.ok(wants(name), name);
    assert.equal(wants('bush'), '3 bushes grow into a tree');
    for (const [from, to] of Object.entries(E.GROWS)) assert.equal(wants(from), `3 ${THINGS[from].plural} grow into a ${THINGS[to].label}`);
    for (const name of ['', 'nope', 'constructor', undefined]) assert.equal(wants(name), '');
    // Each growth has its first line and its later lines.
    for (const name of Object.values(E.GROWS)) assert.ok(LINES[`first_${name}`] && LINES[name], name);
});

test('the numbers of sprouts in the first lines are right', () => {
    E.PLANTS.slice(3).forEach((name, i) => assert.ok(LINES[`first_${name}`][0].includes(words.num(3 ** (i + 3))), name));
});

test('13 things to find', () => {
    assert.deepEqual(TO_FIND, [...E.PLANTS, ...E.RABBITS, 'moonbeam']);
    for (const one of Object.values(ALMANAC)) assert.ok(one.title && one.how && one.funny && one.funny.length < 95, one.title);
    assert.equal(words.foundText(9), '9 of 13 found.');
    assert.equal(words.grownText('tree', 1), 'You have grown 1.');
    assert.equal(words.grownText('tree', 1200), 'You have grown 1,200 of them.');
});

test('every wish and every shape of the engine has words', () => {
    const said = E.WISHES.map(([kind, what, need], n) => wishText({ n, kind, what, need }));
    said.forEach((text) => assert.match(text, /^[A-Z][^{}]+\.$/));
    const wishes = [['grow', 'bush', 2], ['grow', 'tree', 1], ['asleep', 'burrow', 2], ['asleep', 'burrow', 1], ['four', '', 2], ['four', '', 1], ['four', '', 3], ['grow', 'carrots', 1], ['chain', '', 2]];
    assert.deepEqual(wishes.map(([kind, what, need]) => wishText({ kind, what, need })), ['Grow 2 bushes.', 'Grow a tree.', 'Get 2 rabbits to sleep.', 'Get a rabbit to sleep.',
        'Grow four or more at once, twice.', 'Grow four or more at once.', 'Grow four or more at once, three times.', 'Grow a carrot farm.', 'Grow two steps with one press.']);
    assert.equal(new Set(said).size, said.length);
    assert.deepEqual(Object.keys(SHAPES), Object.keys(E.SHAPES));
    assert.equal(words.wishProgress({ have: 1, need: 2, gift: 'meteor' }), '1 of 2, for a meteor');
});

test('40 names of moons, always the same for a seed, and all in use', () => {
    assert.equal(ADJECTIVES.length, 40);
    assert.equal(new Set(ADJECTIVES).size, 40);
    const seen = {};
    for (let seed = 0; seed < 8000; seed += 1) { const name = moonName(seed, 'windmill'); seen[name] = (seen[name] || 0) + 1; }
    assert.equal(Object.keys(seen).length, 40);
    assert.ok(Math.min(...Object.values(seen)) > 120 && Math.max(...Object.values(seen)) < 290);
    assert.equal(moonName(20261224, 'windmill'), moonName('20261224', 'windmill'));
    assert.equal(moonName(-5, 'sun'), moonName(4294967291, 'sun'), 'a signed and an unsigned seed are the same seed');
    assert.match(moonName(1, 'burrow'), / Rabbit Moon$/);
    assert.match(moonName(1, ''), / Little Moon$/);
    assert.match(moonName(NaN, 'constructor'), / Little Moon$/);
});

test('small texts', () => {
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111, 1003].map(words.ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th', '1,003rd']);
    assert.equal(words.placeText(4, 31), '4th of 31 moons');
    assert.equal(words.placeText(1, 1), 'The first moon in the sky');
    assert.equal(words.sunriseText(112), 'Sunrise in 112 moves');
    assert.equal(words.sunriseText(1), 'Sunrise in 1 move');
    assert.equal(words.goalText({ name: 'Quiet Windmill Moon', score: 12300 }), 'Quiet Windmill Moon has 12,300');
    assert.equal(words.spoken(8, '', 'flower'), 'Row 2, place 3, free. Would grow into a flower.');
    assert.equal(words.spoken(0, 'sun'), 'Row 1, place 1, little sun.');
    assert.equal(fill('{N} and {n}, {Thing}', { n: 5, thing: 'little sun' }), 'Five and five, Little sun');
    for (const [rank, of] of [[1, 1], [1, 9], [2, 9], [4, 40], [15, 40], [30, 40], [40, 40]]) assert.match(words.placeLine(rank, of), /\.$/);
    assert.equal(words.lettersLeft('abc'), '197 letters left');
});

test('say gives another line when the same one stands there, and none for a key that is not there', () => {
    for (const key of Object.keys(LINES).filter((one) => LINES[one].length > 1))
        for (let n = 0; n < 12; n += 1) {
            const values = { n: 4, thing: 'tree', things: 'trees', places: 'two places', gift: 'a rewind' };
            const one = say(key, n, values);
            assert.notEqual(say(key, n, values, [one]), one, key);
        }
    assert.equal(say('constructor', 3), '');
    assert.equal(say('nope', 3), '');
});

/** Plays a night as a new player does, and gives the line of each move. */
function linesOf(seed, first, shape = 'full') {
    let r = seed + 1;
    const chance = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const pick = (list) => list[Math.floor(chance() * list.length)];
    const [found, taught, said, lines] = [['sprout'], [], [], []];
    let night = E.begin({ seed, shape, first });
    const tell = (story) => {
        const line = lineFor(night, story, { found, taught, said });
        lines.push({ ...line, story, was: said[said.length - 1], night });
        if (line.taught) taught.push(line.taught);
        said.push(line.text);
        if (said.length > 40) said.shift();
        story.forEach((one) => { if (one.kind === 'grow' && !found.includes(one.next)) found.push(one.next); });
    };
    tell([]);
    if (first) { night = E.play(night, E.PLACES[E.FIRST.press]); const { story } = night; night = night.night; tell(story); }
    while (!night.over) {
        const free = night.cells.map((what, i) => (what === '' ? i : -1)).filter((i) => i >= 0);
        const good = free.filter((i) => E.hint(night, i));
        const move = chance() < 0.04 ? 'P' : free.length < 3 && night.meteor ? `M${E.PLACES[pick(night.cells.map((what, i) => (what ? i : -1)).filter((i) => i >= 0))]}`
            : free.length ? E.PLACES[pick(good.length ? good : free)] : E.play(night, 'U') ? 'U' : 'F';
        const done = E.play(night, move);
        if (!done) continue;
        night = done.night;
        tell(done.story);
    }
    return { lines, taught };
}

test('a first night: the lessons come in order, each once', () => {
    const { lines, taught } = linesOf(7, true);
    assert.equal(lines[0].text, 'Press the glowing place.');
    assert.equal(lines[1].text, 'Three alike grow into something better. That was a chain.');
    assert.ok(taught.length === new Set(taught).size && ['sprouts', 'pocket', 'wish', 'rabbit', 'tools', 'moonbeam'].every((key) => taught.includes(key)), taught.join());
    const turnOf = (key) => lines.find((one) => one.taught === key).night.turn;
    assert.ok(turnOf('pocket') >= 4 && turnOf('wish') >= 6 && turnOf('tools') >= 10);
    assert.equal(lines.find((one) => one.taught === 'rabbit').night.hand, 'rabbit');
});

test('200 nights: every move has a true line, and never the same one twice in a row', () => {
    const keys = new Set();
    for (let seed = 0; seed < 200; seed += 1) {
        const { lines } = linesOf(seed * 31 + 1, seed % 8 === 0, Object.keys(E.SHAPES)[seed % 4]);
        for (const { key, text, was, story, night } of lines) {
            keys.add(key);
            assert.ok(text && !/[{}]|undefined|  /.test(text), `${key}: ${text}`);
            assert.ok(text.length <= 90, text);
            // A moon with no room says what to do until the player does it.
            if (!key.startsWith('noRoom')) assert.notEqual(text, was, key);
            if (/^Another/.test(text)) assert.ok(night.cells.filter((what) => what === key).length > 1, text);
            if (/^[A-Z][a-z]+ rabbits/.test(text) && key === 'rabbits') assert.ok(night.cells.filter((what) => what === 'rabbit').length > 2);
            const last = story[story.length - 1];
            if (last && last.kind === 'over') assert.ok(['sunrise', 'full', 'stopped'].includes(key));
        }
        // A joke does not come back within ten moves.
        lines.forEach(({ key, text }, i) => { if (['flower', 'bush', 'tree'].includes(key)) assert.ok(!lines.slice(Math.max(0, i - 10), i).some((one) => one.text === text), text); });
    }
    for (const key of ['chain2', 'four', 'sleep', 'sleepMany', 'meteor', 'back', 'pocket', 'beam', 'wish', 'nearlyFull', 'full', 'sunrise', 'coach_late', 'swap', 'alone', 'pair', 'aloneShort', 'pairShort', 'first_carrots', 'first_treehouse']) assert.ok(keys.has(key), `${key} never came`);
});

test('a long chain counts its steps', () => {
    const night = { ...E.begin({ seed: 1 }), moves: 'abc', turn: 3 };
    const names = ['flower', 'bush', 'tree', 'treehouse', 'windmill'];
    const story = [{ kind: 'put', at: 0, what: 'sprout' }, ...names.map((next, i) => ({ kind: 'grow', at: 0, next, size: 3, chain: i + 1 }))];
    const more = { found: names, taught: Object.keys(COACH) };
    assert.equal(lineFor(night, story.slice(0, 4), more).key, 'chain3');
    const { key, text } = lineFor(night, story, more);
    assert.equal(key, 'chain4');
    assert.match(text, /five|Five|warn/);
});

test('the 20 moves before sunrise count from the length of the night', () => {
    for (const shape of Object.keys(E.SHAPES)) {
        const night = { ...E.begin({ seed: 1, shape }), moves: 'abc' };
        const story = [{ kind: 'put', at: 0, what: 'sprout' }];
        const line = (left) => lineFor({ ...night, turn: night.length - left }, story, { taught: Object.keys(COACH) }).key;
        assert.deepEqual([line(20), line(10), line(1)], ['left20', 'left10', 'left1'], shape);
    }
});

test('fast enough to run with every press', () => {
    const { lines } = linesOf(3, true);
    const start = performance.now();
    for (let i = 0; i < 1000; i += 1) { const one = lines[i % lines.length]; lineFor(one.night, one.story, {}); }
    assert.ok(performance.now() - start < 200);
});
