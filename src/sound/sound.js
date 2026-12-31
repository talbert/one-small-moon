// The sounds of One Small Moon, written by the page itself: one short WAV file as a text for each move. Pure: no page, no
// clock, no chance. The part "Audio player" of the platform plays it. Nobody needs to hear it to play.
//   api.setState('tone', tones(story, settings, n) || old)
// A client script has typed arrays, and no btoa, Blob or DataView.

const { PI, sin, floor, round, min, max, abs } = Math;

const RATE = 22050; // samples in a second, 16 bit, one channel
const LOUD = 0.5; // no sound goes higher than this part of the full height
/** From one step of a growth to the next, in ms. The page moves with the same clock. */
export const STEP = 260;

// ---- the scale: C, D, E, G, A. Any of these notes may sound together. ----

const FIVE = [0, 2, 4, 7, 9];
/** Hz of a step of the scale. Step 0 is C4, step 5 is C5. */
export const note = (step) => 261.63 * 2 ** (floor(step / 5) + FIVE[((step % 5) + 5) % 5] / 12);

/** Where a thing stands on the scale. Each line of growth goes up. */
const HEIGHT = { sprout: 0, flower: 1, bush: 2, tree: 3, treehouse: 4, windmill: 5, lighthouse: 6, sun: 7, burrow: -2, carrots: 1, town: 3, rocket: 5 };
const heightOf = (name) => HEIGHT[name] ?? 0;
const isRabbits = (name) => ['burrow', 'carrots', 'town', 'rocket'].includes(name);

// ---- voices: each gives notes. A note: { at ms, ms, hz, to (the Hz at its end), level, rise ms, dies (ms to a third), parts, sway } ----
// parts: [times the Hz, level, how much faster it dies]

const BELL = [[1, 1, 1], [2, 0.32, 1.6], [3.01, 0.13, 2.6], [5.4, 0.05, 5]];
const WOOD = [[1, 1, 1], [3.93, 0.3, 4], [9.2, 0.08, 9]];
const WARM = [[1, 1, 1], [1.003, 0.6, 1], [2, 0.28, 1.4], [3, 0.1, 2]];
const PLAIN = [[1, 1, 1]];

const bell = (at, step, level = 0.3, ms = 620) => ({ at, ms, hz: note(step), level, rise: 4, dies: ms / 3.6, parts: BELL });
const wood = (at, step, level = 0.34, ms = 240) => ({ at, ms, hz: note(step), level, rise: 3, dies: ms / 4.5, parts: WOOD });
const warm = (at, step, level, ms) => ({ at, ms, hz: note(step), level, rise: ms * 0.22, dies: ms * 0.6, parts: WARM });
/** A rabbit: a spring that swings out while it goes up a little. */
const boing = (at, step, level) => ({ at, ms: 230, hz: note(step) * 0.8, to: note(step) * 1.15, level, rise: 6, dies: 75, parts: PLAIN, sway: { hz: 19, depth: 0.16, dies: 80 } });
/** A rabbit goes to sleep: a yawn that falls by an octave and gets softer. */
const yawn = (at, step) => ({ at, ms: 560, hz: note(step), to: note(step - 5), level: 0.26, rise: 70, dies: 260, parts: [[1, 1, 1], [2, 0.12, 1.5]], sway: { hz: 5, depth: 0.012, dies: 900 } });
/** Soft noise that goes dull: the ground after a meteor. `from` and `to` say how bright (0 to 1). */
const hiss = (at, ms, level, from, to) => ({ at, ms, noise: true, level, rise: 25, dies: ms / 3, from, to });
/** A note played backwards: it swells up and stops softly. */
const backwards = (at, step, level) => ({ at, ms: 170, hz: note(step), level, rise: 125, dies: 9999, parts: [[1, 1, 1], [2, 0.25, 1]] });

/** The tunes for the first of the four best things: [step of the scale, half steps of time, length in ms]. */
const TUNES = {
    lighthouse: [[3, 0], [5, 1], [6, 2], [8, 3], [6, 5], [8, 6], [10, 7]],
    sun: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [10, 6], [8, 8], [10, 9], [12, 10]],
    town: [[5, 0], [5, 1], [7, 2], [5, 3], [8, 4], [7, 6], [5, 7], [10, 8]],
    rocket: [[0, 0], [2, 0.75], [4, 1.5], [6, 2.25], [8, 3], [10, 3.75], [12, 4.5], [14, 5.25]],
};
const BEAT = 135;
function tune(name, at) {
    const voice = isRabbits(name) ? wood : bell;
    const all = TUNES[name];
    const end = all[all.length - 1][1];
    return [
        ...all.map(([step, when]) => voice(at + when * BEAT, step, when === end ? 0.3 : 0.24, when === end ? 900 : 480)),
        // Two long low notes hold it together.
        warm(at, name === 'sun' ? -5 : -2, 0.14, (end * BEAT) / 2 + 300), warm(at + (end * BEAT) / 2, -5, 0.16, (end * BEAT) / 2 + 800),
        bell(at + end * BEAT + 90, all[all.length - 1][0] - 3, 0.12, 800),
    ];
}
/** The things whose first growth gets a tune. */
export const TUNED = Object.keys(TUNES);

/** One growth. Each step of the line and each step of a chain goes up. Four or more add a second bell on top. */
function growth({ next, size, chain }, at) {
    const step = heightOf(next) + chain + 2;
    const loud = min(0.36, 0.28 + 0.02 * chain);
    if (isRabbits(next)) return [wood(at, step, loud, 300), wood(at + 80, step + 2, loud * 0.7, 300)];
    return [bell(at, step, loud), ...(chain > 1 ? [bell(at + 50, step - 3, loud * 0.35, 420)] : []), ...(size > 3 ? [bell(at + 95, step + 3, loud * 0.55, 520)] : [])];
}

/**
 * When each entry of a story happens, in ms after the press. The thing drops at 0, each growth comes 260 ms after the one
 * before, rabbits hop with the first growth, and go to sleep one step after the last one.
 */
export function timesOf(story) {
    let steps = 0;
    let sleeping = false;
    let after = 0;
    return story.map(({ kind }) => {
        if (kind === 'grow') { steps += 1; sleeping = false; return steps * STEP; }
        if (kind === 'hop') return STEP;
        if (kind === 'sleep') { if (!sleeping) steps += 1; sleeping = true; return steps * STEP; }
        if (kind === 'wish' || kind === 'over') { after += 1; return (steps + after) * STEP; }
        return 0;
    });
}

/** The notes of a story. `found`: the names that this player has grown before. A tune is for the first one only. */
export function notesOf(story, found = []) {
    const times = timesOf(story);
    const heard = found.slice();
    const all = [];
    let [hops, naps] = [0, 0];
    story.forEach((one, i) => {
        const at = times[i];
        switch (one.kind) {
            case 'put':
                all.push(...(one.what === 'rabbit' ? [boing(at, 4, 0.3)] : [wood(at, heightOf(one.what), 0.3)]));
                break;
            case 'beam': // light that comes down, and then it is a thing
                [12, 10, 8].forEach((step, k) => all.push(bell(at + k * 45, step, 0.1, 380)));
                break;
            case 'grow':
                if (TUNES[one.next] && !heard.includes(one.next)) { heard.push(one.next); all.push(...tune(one.next, at)); } else all.push(...growth(one, at));
                break;
            case 'hop': // many rabbits, and still a quiet sound
                if (hops < 3) all.push(boing(at + hops * 55, 5 + hops, 0.09));
                hops += 1;
                break;
            case 'sleep':
                if (naps < 3) all.push(yawn(at + naps * 90, 3 - naps));
                naps += 1;
                break;
            case 'meteor':
                all.push({ at, ms: 300, hz: 150, to: 52, level: 0.5, rise: 4, dies: 95, parts: PLAIN }, hiss(at, 150, 0.16, 0.35, 0.08), hiss(at + 90, 560, 0.1, 0.75, 0.25));
                break;
            case 'back':
                [7, 5, 3, 0].forEach((step, k) => all.push(backwards(at + k * 75, step, 0.12 + 0.03 * k)));
                break;
            case 'pocket':
                all.push(wood(at, 2, 0.2, 170), wood(at + 75, 0, 0.22, 200));
                break;
            case 'wish':
                [5, 7, 10].forEach((step, k) => all.push(bell(at + k * 85, step, 0.2, 560)));
                break;
            case 'over':
                if (one.why === 'sunrise') {
                    [-5, 0, 2, 3, 5].forEach((step, k) => all.push(warm(at + k * 60, step, 0.13, 2200)));
                    [5, 7, 8, 10].forEach((step, k) => all.push(bell(at + 420 + k * 190, step, 0.13, 800)));
                } else {
                    [-1, 1, 5].forEach((step) => all.push(warm(at, step, 0.13, 900)));
                    [-5, 0, 2, 3].forEach((step) => all.push(warm(at + 560, step, 0.14, 1300)));
                }
                break;
            // These three come from the page, not from the engine.
            case 'no': // something stands there already
                all.push(wood(at, -5, 0.2, 120), wood(at + 70, -5, 0.14, 120));
                break;
            case 'pick': // the meteor waits for a press
                all.push(hiss(at, 260, 0.08, 0.2, 0.6), wood(at, 1, 0.16, 160));
                break;
            case 'begin': // a new moon
                [0, 3, 5].forEach((step, k) => all.push(bell(at + k * 110, step, 0.18, 700)));
                break;
            default:
        }
    });
    return all;
}

// ---- from notes to samples ----

const FALL = round(RATE * 0.025); // every note ends with this fade

function addTone(wave, { at, ms, hz, to = hz, level, rise, dies, parts, sway }) {
    const from = round((RATE * at) / 1000);
    const count = round((RATE * ms) / 1000);
    const up = max(1, round((RATE * rise) / 1000));
    const glide = to !== hz || sway;
    for (const [times, share, faster] of parts) {
        const turn = (2 * PI * hz * times) / RATE;
        const lose = Math.exp((-1000 * faster) / (RATE * dies));
        let gain = level * share;
        // A still tone needs no sine for each sample: each one follows from the two before it.
        const twice = 2 * Math.cos(turn);
        let [last, now] = [sin(-turn), 0];
        let phase = 0;
        for (let i = 0; i < count; i += 1) {
            const edge = i < up ? i / up : 1;
            const left = count - 1 - i;
            wave[from + i] += now * gain * (left < FALL ? edge * (left / FALL) : edge);
            gain *= lose;
            if (glide) {
                const swing = sway ? sway.depth * sin((2 * PI * sway.hz * i) / RATE) * Math.exp((-1000 * i) / (RATE * sway.dies)) : 0;
                phase += turn * (1 + ((to / hz - 1) * i) / count + swing);
                now = sin(phase);
            } else {
                const next = twice * now - last;
                last = now;
                now = next;
            }
        }
    }
}
function addNoise(wave, { at, ms, level, rise, dies, from: bright, to }) {
    const from = round((RATE * at) / 1000);
    const count = round((RATE * ms) / 1000);
    const up = max(1, round((RATE * rise) / 1000));
    const lose = Math.exp(-1000 / (RATE * dies));
    let [gain, seed, soft] = [level, 20261224, 0];
    for (let i = 0; i < count; i += 1) {
        seed = (seed * 16807) % 2147483647;
        soft += (seed / 1073741824 - 1 - soft) * (bright + ((to - bright) * i) / count);
        const left = count - 1 - i;
        wave[from + i] += soft * gain * min(1, i / up, left / FALL);
        gain *= lose;
    }
}

/** The samples of some notes, from -1 to 1, never louder than LOUD. */
export function waveOf(notes) {
    const wave = new Float32Array(max(...notes.map(({ at, ms }) => round((RATE * at) / 1000) + round((RATE * ms) / 1000))) + 16);
    for (const one of notes) (one.noise ? addNoise : addTone)(wave, one);
    let peak = 0;
    for (let i = 0; i < wave.length; i += 1) peak = max(peak, abs(wave[i]));
    if (peak > LOUD) for (let i = 0; i < wave.length; i += 1) wave[i] *= LOUD / peak;
    return wave;
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(bytes) {
    if (bytes.toBase64) return bytes.toBase64();
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const [a, b, c] = [bytes[i], bytes[i + 1] || 0, bytes[i + 2] || 0];
        out += ABC[a >> 2] + ABC[((a & 3) << 4) | (b >> 4)] + (i + 1 < bytes.length ? ABC[((b & 15) << 2) | (c >> 6)] : '=') + (i + 2 < bytes.length ? ABC[c & 63] : '=');
    }
    return out;
}

/**
 * The samples as the address of a WAV file. The player does not play an address that it has just played, so the number n
 * stands in the last 16 samples, which are silent: each of them is 0 or 1 of 32,767. Nobody can hear that.
 */
function address(wave, n) {
    const size = 2 * wave.length;
    const bytes = new Uint8Array(44 + size);
    const word = (at, letters) => { for (let i = 0; i < letters.length; i += 1) bytes[at + i] = letters.charCodeAt(i); };
    const number = (at, value, length) => { for (let i = 0; i < length; i += 1) bytes[at + i] = (value >> (8 * i)) & 255; };
    word(0, 'RIFF'); number(4, 36 + size, 4); word(8, 'WAVEfmt ');
    number(16, 16, 4); number(20, 1, 2); number(22, 1, 2); number(24, RATE, 4); number(28, 2 * RATE, 4); number(32, 2, 2); number(34, 16, 2);
    word(36, 'data'); number(40, size, 4);
    for (let i = 0; i < wave.length; i += 1) {
        const value = i < wave.length - 16 ? round(32767 * wave[i]) : (n >> (wave.length - 1 - i)) & 1;
        bytes[44 + 2 * i] = value & 255;
        bytes[45 + 2 * i] = (value >> 8) & 255;
    }
    return `data:audio/wav;base64,${base64(bytes)}`;
}

/**
 * The `sources` of the Audio player for one move, a list with exactly one address, or null when there is nothing to hear.
 * On null leave the state as it is.
 * story: from E.play(), or a list with one of { kind: 'no' }, { kind: 'pick' }, { kind: 'begin' }.
 * settings: { sound: false } gives null. { found: [names] } are the things grown before this move.
 * n: a number that goes up by one with each call. It makes each address a new one.
 */
export function tones(story, settings = {}, n = 0) {
    if (!story || (settings && settings.sound === false)) return null;
    const notes = notesOf(story, (settings && settings.found) || []);
    return notes.length ? [address(waveOf(notes), n)] : null;
}
