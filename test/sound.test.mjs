// The sounds, measured: right notes at the right time, quiet, no click, small, fast, and each address a new one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moonEngine } from '../src/engine/moon.js';
import { STEP, TUNED, note, notesOf, timesOf, tones, waveOf } from '../src/sound/sound.js';
import { SOUNDS, measure } from '../scripts/sound-check.mjs';

const E = moonEngine();
const RATE = 22050;
const put = { kind: 'put', at: 0, what: 'sprout' };
const grow = (next, chain = 1, size = 3) => ({ kind: 'grow', next, chain, size });
const everything = ['flower', 'bush', 'tree', 'treehouse', 'windmill', 'lighthouse', 'sun', 'carrots', 'town', 'rocket'];

/** How much of one frequency there is in a part of a wave (Goertzel). */
function strength(wave, hz, from, ms) {
    const [start, count] = [Math.round((from / 1000) * RATE), Math.round((ms / 1000) * RATE)];
    const turn = 2 * Math.cos((2 * Math.PI * hz) / RATE);
    let [a, b] = [0, 0];
    for (let i = 0; i < count; i += 1) {
        const soft = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / count);
        [a, b] = [turn * a - b + (wave[start + i] || 0) * soft, a];
    }
    return Math.sqrt(Math.max(0, a * a + b * b - turn * a * b));
}
/** The strongest frequency in a part of a wave, to 1%. */
function mainHz(wave, from, ms) {
    let best = [0, 0];
    for (let hz = 60; hz < 4000; hz *= 1.01) { const much = strength(wave, hz, from, ms); if (much > best[1]) best = [hz, much]; }
    return best[0];
}
const close = (hz, wanted, text) => assert.ok(Math.abs(hz / wanted - 1) < 0.02, `${text || ''} ${hz} is not ${wanted}`);

/** Reads the file again. */
function read([address]) {
    const [head, text] = address.split(',');
    assert.equal(head, 'data:audio/wav;base64');
    const bytes = Buffer.from(text, 'base64');
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 16) + bytes.toString('latin1', 36, 40), 'RIFFWAVEfmt data');
    assert.deepEqual([bytes.readUInt32LE(4), bytes.readUInt16LE(20), bytes.readUInt16LE(22), bytes.readUInt32LE(24), bytes.readUInt32LE(28), bytes.readUInt16LE(32), bytes.readUInt16LE(34), bytes.readUInt32LE(40)],
        [bytes.length - 8, 1, 1, RATE, 2 * RATE, 2, 16, bytes.length - 44]);
    return Array.from({ length: (bytes.length - 44) / 2 }, (_, i) => bytes.readInt16LE(44 + 2 * i) / 32767);
}

for (const [title, , story, found] of SOUNDS) test(`${title}: quiet, no click, no hole`, () => {
    const wave = read(tones(story, { sound: true, found }, 3));
    let [peak, middle] = [0, 0];
    for (const value of wave) { peak = Math.max(peak, Math.abs(value)); middle += value / wave.length; }
    assert.ok(peak > 0.1 && peak <= 0.501, `peak ${peak}`);
    assert.ok(Math.abs(middle) < 0.005, 'the wave stays around 0');
    // The first and the last millisecond are nearly silent, so the sound starts and stops with no click.
    assert.ok(Math.abs(wave[0]) < 0.001 && Math.abs(wave.at(-1)) < 0.001);
    assert.ok(Math.max(...wave.slice(0, 5).map(Math.abs)) < 0.05 && Math.max(...wave.slice(-22).map(Math.abs)) < 0.002);
    assert.ok(measure(story, found).jump < 0.35);
    // The press is answered at once.
    assert.ok(Math.max(...wave.slice(0, Math.round(RATE * 0.05)).map(Math.abs)) > 0.01, 'something sounds in the first 50 ms');
});

test('no note stops or starts with a jump', () => {
    for (const [title, , story, found] of SOUNDS) for (const one of notesOf(story, found)) {
        const wave = waveOf([{ ...one, at: 0 }]);
        const count = Math.round((RATE * one.ms) / 1000);
        assert.ok(Math.abs(wave[0]) < 0.001 && Math.abs(wave[count - 1]) < 0.001, title);
        assert.ok(one.rise >= 3 && one.ms >= 100, title);
    }
});

test('growth 260 ms apart, one step higher each time, on the scale', () => {
    const story = [put, grow('flower'), grow('bush', 2), grow('tree', 3)];
    assert.deepEqual(timesOf(story), [0, 260, 520, 780]);
    const wave = waveOf(notesOf(story));
    close(mainHz(wave, 0, 200), note(0), 'the knock');
    close(mainHz(wave, 262, 200), note(4), 'flower');
    close(mainHz(wave, 522, 200), note(6), 'bush');
    close(mainHz(wave, 782, 300), note(8), 'tree');
});

test('each line of growth goes up, and so does a chain', () => {
    const hzOf = (next, chain = 1) => mainHz(waveOf(notesOf([grow(next, chain)], everything)), 262, 130);
    for (const line of [E.PLANTS.slice(1), E.RABBITS.slice(1)]) {
        const all = line.map((next) => hzOf(next));
        all.forEach((hz, i) => { if (i) assert.ok(hz > all[i - 1] * 1.1, `${line[i]} ${hz}`); });
    }
    const chain = [1, 2, 3, 4, 5].map((n) => hzOf('bush', n));
    chain.forEach((hz, n) => { close(hz, note(4 + n + 1), `chain ${n + 1}`); });
});

test('the note C4 is 262 Hz, five steps are an octave', () => {
    assert.ok(Math.abs(note(0) - 261.63) < 0.01 && Math.abs(note(5) - 523.26) < 0.01 && Math.abs(note(-5) - 130.8) < 0.1);
    assert.ok(Math.abs(note(4) - 440) < 0.1);
});

test('a burrow falls, a rabbit springs, a meteor is low', () => {
    const yawn = waveOf(notesOf([{ kind: 'sleep' }]));
    const [high, low] = [mainHz(yawn, 270, 120), mainHz(yawn, 640, 160)];
    assert.ok(high > low * 1.3, `${high} to ${low}`);
    assert.ok(mainHz(waveOf(notesOf([{ kind: 'meteor' }])), 0, 200) < 160);
    assert.ok(waveOf(notesOf([{ kind: 'back' }])).findIndex((value) => Math.abs(value) > 0.05) > RATE * 0.03, 'rewind swells up');
});

test('rabbits hop with the first growth, and sleep one step after the last one', () => {
    assert.deepEqual(timesOf([put, { kind: 'hop' }]), [0, 260]);
    assert.deepEqual(timesOf([put, grow('flower'), { kind: 'hop' }, { kind: 'sleep' }, { kind: 'sleep' }, grow('carrots'), { kind: 'wish' }, { kind: 'over' }]),
        [0, 260, 260, 520, 520, 780, 1040, 1300]);
    assert.equal(STEP, 260);
});

test('a tune is for the first one only', () => {
    for (const name of TUNED) {
        const first = tones([put, grow(name)], { found: ['sprout'] }, 1)[0].length;
        const later = tones([put, grow(name)], { found: [name] }, 1)[0].length;
        assert.ok(first > 1.8 * later, name);
        assert.equal(tones([put, grow(name)], {}, 1)[0].length, first);
    }
});

test('the same sound twice has two addresses, for a long time', () => {
    const all = Array.from({ length: 600 }, (_, n) => tones([put], {}, n)[0]);
    assert.equal(new Set(all).size, 600);
    assert.equal(new Set(all.map((one) => one.length)).size, 1);
    assert.equal(tones([put], {}, 5)[0], all[5]);
});

test('null when there is nothing to hear', () => {
    assert.equal(tones([put], { sound: false }, 1), null);
    assert.equal(tones([], {}, 1), null);
    assert.equal(tones(null, {}, 1), null);
    assert.equal(tones([{ kind: 'nope' }], {}, 1), null);
    assert.equal(tones([put], undefined, undefined).length, 1);
    assert.equal(tones([put], null, 2).length, 1);
});

test('the base64 written by hand is the same as that of the browser', { skip: !Uint8Array.prototype.toBase64 }, () => {
    const own = Uint8Array.prototype.toBase64;
    const with_ = SOUNDS.map(([, , story]) => tones(story, {}, 7)[0]);
    // eslint-disable-next-line no-extend-native
    delete Uint8Array.prototype.toBase64;
    try { SOUNDS.forEach(([, , story], i) => assert.equal(tones(story, {}, 7)[0], with_[i])); } finally { Object.defineProperty(Uint8Array.prototype, 'toBase64', { value: own, configurable: true, writable: true }); }
});

test('40 nights: each move sounds, is small and is made in time', () => {
    const letters = [];
    const times = [];
    for (let seed = 1; seed <= 40; seed += 1) {
        let night = E.begin({ seed, first: seed % 5 === 0, shape: Object.keys(E.SHAPES)[seed % 4] });
        for (let n = 0; !night.over; n += 1) {
            const free = night.cells.map((what, i) => (what === '' ? i : -1)).filter((i) => i >= 0);
            const good = free.filter((i) => E.hint(night, i));
            const list = good.length ? good : free;
            const done = E.play(night, list.length ? E.PLACES[list[(seed * 7 + n * 13) % list.length]] : 'F');
            night = done.night;
            const start = performance.now();
            const made = tones(done.story, { found: everything }, n);
            times.push(performance.now() - start);
            assert.ok(made, JSON.stringify(done.story));
            if (!night.over) letters.push(made[0].length);
        }
    }
    const at = (list, part) => list.sort((a, b) => a - b)[Math.floor(list.length * part)];
    assert.ok(at(letters, 0.98) < 120000, `98 of 100 moves: ${at(letters, 0.98)} letters`);
    assert.ok(at(letters, 0.5) < 60000);
    assert.ok(at(times, 0.5) < 8, `middle ${at(times, 0.5)} ms`);
    assert.ok(at(times, 0.9) < 16, `90 of 100 ${at(times, 0.9)} ms`);
});
