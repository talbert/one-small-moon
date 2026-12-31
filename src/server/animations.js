// The four bursts of the game as Lottie JSON (the shape of bodymovin 5.5). Pure: no page, no clock, no chance.
// The part "Animation" of the platform plays each of them once. Pixel art that moves like pixel art: every form is a square on
// a grid of 50 x 50, and jumps from place to place 20 times a second. Each film ends empty, so nothing stays on the page.
// Two traps of the player: a position that is split into x and y stops it with no message, and when a value jumps (h: 1), the
// last key frame needs the h too.
import { DRAW } from '../art/things.js';
import { COLORS } from '../art/pixels.js';

const SIDE = 200; // the drawing is a square
const DOT = 4; // one pixel of the art
const RATE = 20; // frames in a second
const { round, cos, sin, PI, min, max } = Math;

// ---- values ----

const still = (value) => ({ a: 0, k: value });
/** A value for each frame from `from` to `to`, as jumps. Frames where nothing changes are left out. */
function jumps(from, to, valueAt) {
    const keys = [];
    let last = '';
    for (let t = from; t <= to; t += 1) {
        const s = [valueAt(t)].flat();
        if (String(s) !== last) { keys.push({ t, s, h: 1 }); last = String(s); }
    }
    return keys.length > 1 ? { a: 1, k: keys } : still(keys[0].s.length > 1 ? keys[0].s : keys[0].s[0]);
}
/** Seen from frame `on` until just before frame `off`. */
const seen = (on, off) => ({ a: 1, k: [...(on > 0 ? [{ t: 0, s: [0], h: 1 }] : []), { t: on, s: [100], h: 1 }, { t: off, s: [0], h: 1 }] });

const quick = (part) => 1 - (1 - part) ** 3; // quick at first, then slow
/** From 0 to 1 while t goes from a to b. */
const between = (t, a, b) => min(1, max(0, (t - a) / (b - a)));

// ---- forms. All places and sizes count in pixels of the art. ----

const colorOf = (hex) => [1, 3, 5].map((at) => round((parseInt(hex.slice(at, at + 2), 16) / 255) * 1000) / 1000).concat(1);
const paint = (letter) => ({ ty: 'fl', c: still(colorOf(COLORS[letter])), o: still(100), r: 1 });
const box = (x, y, w = 1, h = 1) => ({ ty: 'rc', d: 1, p: still([(x + w / 2) * DOT, (y + h / 2) * DOT]), s: still([w * DOT, h * DOT]), r: still(0) });
const place = ({ at = still([0, 0]), o = still(100) } = {}) => ({ o, r: still(0), p: at, a: still([0, 0]), s: still([100, 100]) });
/** Boxes of one color. What stands first lies on top. */
const group = (letter, boxes, where) => ({ ty: 'gr', it: [...boxes, paint(letter), { ty: 'tr', ...place(where) }] });
/** Groups that move together. */
const bunch = (groups, where) => ({ ty: 'gr', it: [...groups, { ty: 'tr', ...place(where) }] });
const layer = (nm, shapes, where) => ({ nm, shapes, ks: place(where) });
/** A path on the grid: valueAt(t) gives [x, y] in pixels of the art. */
const path = (from, to, valueAt) => jumps(from, to, (t) => valueAt(t).map((n) => round(n) * DOT + 0));

/** The first layer lies on top. */
function film(nm, frames, layers) {
    return {
        v: '5.5.7', fr: RATE, ip: 0, op: frames, w: SIDE, h: SIDE, nm, ddd: 0, assets: [],
        layers: layers.map((one, i) => ({ ddd: 0, ind: i + 1, ty: 4, nm: one.nm, sr: 1, ks: one.ks, ao: 0, shapes: one.shapes, ip: 0, op: frames, st: 0, bm: 0 })),
        markers: [],
    };
}

/** Rows of letters (or a canvas of the art) as groups, one for each color. Runs of a color become long boxes. */
function drawing(at, wide, high) {
    const runs = {};
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide;) {
        const c = at(x, y);
        let w = 1;
        while (x + w < wide && at(x + w, y) === c) w += 1;
        if (c !== '.') {
            const all = runs[c] || (runs[c] = []);
            const above = all.find((one) => one[0] === x && one[2] === w && one[1] + one[3] === y);
            if (above) above[3] += 1; else all.push([x, y, w, 1]);
        }
        x += w;
    }
    return Object.keys(runs).map((c) => group(c, runs[c].map((one) => box(...one))));
}

/** A star of pixels that opens, shines and goes: a dot, a plus, a plus with long arms, a plus, a dot. */
function twinkle(x, y, start, letter, far = 3) {
    const arms = (n) => [box(-n, 0, 2 * n + 1, 1), box(0, -n, 1, 2 * n + 1)];
    const where = (on, off) => ({ o: seen(on, off) });
    return [bunch([
        group(letter, [box(0, 0)], where(start, start + 1)), group(letter, arms(1), where(start + 1, start + 3)),
        group('8', [box(0, 0)], where(start + 3, start + 6)), group(letter, arms(far), where(start + 3, start + 6)),
        group(letter, arms(1), where(start + 6, start + 8)), group(letter, [box(0, 0)], where(start + 8, start + 10)),
    ], { at: still([x * DOT, y * DOT]) })];
}

/** Squares that fly out of a point and get smaller: 3, 2 and 1 pixels wide. */
function sparks({ x, y, start, count, near, far, life, letters, turn = 0, fall = 0 }) {
    return Array.from({ length: count }, (_, i) => {
        const angle = ((i + turn) / count) * 2 * PI;
        const reach = far * (i % 2 ? 0.72 : 1);
        const end = start + life - (i % 3);
        const letter = letters[i % letters.length];
        const at = path(start, end, (t) => {
            const out = near + (reach - near) * quick(between(t, start, end));
            return [x + cos(angle) * out, y + sin(angle) * out + fall * between(t, start, end) ** 2];
        });
        const [a, b] = [start + round(life * 0.3), start + round(life * 0.65)];
        return bunch([group(letter, [box(-1, -1, 3, 3)], { o: seen(start, a) }), group(letter, [box(-1, -1, 2, 2)], { o: seen(a, b) }), group(letter, [box(0, 0)], { o: seen(b, end) })], { at });
    });
}

// ---- the pictures ----

/** A thing that this player has never grown before: a ring of pixels flies out, and a few stars open. */
function discover() {
    return film('discover', 26, [
        layer('stars', [...twinkle(9, 12, 9, 'y'), ...twinkle(40, 9, 12, '8', 2), ...twinkle(42, 37, 10, 'y'), ...twinkle(8, 39, 14, '8', 2)]),
        layer('ring', sparks({ x: 25, y: 25, start: 0, count: 16, near: 7, far: 22, life: 17, letters: ['y', 'G', '8', 'B', 'y', 'V'] })),
        layer('second ring', sparks({ x: 25, y: 25, start: 3, count: 12, near: 5, far: 14, life: 12, letters: ['8', 'y'], turn: 0.5 })),
    ]);
}

/** The sun comes up behind the edge of the moon. The square stars go out, and the rays walk outward. */
function sunrise() {
    const [FRAMES, LAST] = [46, 40];
    const [middle, top] = [25, 38]; // the highest place of the ground
    const goes = jumps(0, LAST + 4, (t) => (t < LAST ? 100 : [70, 40, 15, 0, 0][t - LAST]));
    // The edge of a big gray moon, light above and in a pattern of two grays below, with three craters.
    const surface = (x) => top + round(((x - middle) / 9.5) ** 2 * 0.72);
    const craters = [[12, 45, 4], [30, 43, 3], [39, 47, 3]];
    const ground = (x, y) => {
        const deep = y - surface(x);
        if (deep < 0) return '.';
        if (craters.some(([cx, cy, r]) => ((x - cx) / r) ** 2 + ((y - cy) / 1.4) ** 2 <= 1)) return '4';
        if (deep < 1) return '7';
        if (deep < 4) return '6';
        return deep < 6 && (x + y) % 2 ? '6' : '5';
    };
    const R = 9;
    const inside = (x, y, r) => (x + 0.5 - R) ** 2 + (y + 0.5 - R) ** 2 <= r * r;
    const disc = (x, y) => (inside(x, y, R) ? (inside(x + 1.5, y + 1.5, R - 3.5) ? '8' : 'y') : '.');
    const height = (t) => top - R - 7 + round(15 * (1 - quick(between(t, 0, 22)))); // the row of its upper edge
    const rays = Array.from({ length: 9 }, (_, i) => {
        const half = min(i, 8 - i); // the right side is the mirror of the left one
        const angle = PI + (PI * half) / 8;
        const [dx, dy] = [cos(angle), sin(angle)];
        return [0, 1, 2].map((k) => {
            const far = 13 + k * 4 + (i % 2 ? 0 : 0.8);
            const size = i % 2 ? 1 + (k === 0) : 3 - (k > 1);
            const on = 18 + k * 2 + (i % 2);
            // The rays go on and off in turn, as on an old sign.
            const o = jumps(0, LAST, (t) => (t >= on && (t < 25 || (t + k * 2 + (i % 2) * 3) % 6 > 1) ? 100 : 0));
            const [left, y] = [round(middle + dx * far - size / 2), round(top - 7 + dy * far - size / 2)];
            const x = i > 4 ? 2 * middle - left - size : left;
            return group(k === 2 ? '8' : 'y', [box(x, y, size, size)], { o });
        });
    }).flat();
    const stars = [[6, 8], [14, 17], [22, 6], [31, 13], [40, 5], [45, 19], [4, 25], [36, 24], [12, 29]];
    return film('sunrise', FRAMES, [
        layer('ground', drawing(ground, 50, 50), { o: goes }),
        // Behind the ground while it rises. At the end only the part over the ground, or it would shine through.
        layer('sun', drawing(disc, 2 * R, 2 * R), { at: path(0, LAST, (t) => [middle - R, height(t)]), o: seen(0, LAST) }),
        layer('sun over the ground', drawing((x, y) => (ground(x, y) !== '.' || x < middle - R || x >= middle + R ? '.' : disc(x - middle + R, y - height(LAST))), 50, 50), { o: jumps(0, LAST + 4, (t) => (t < LAST ? 0 : [70, 40, 15, 0, 0][t - LAST])) }),
        layer('rays', rays, { o: goes }),
        layer('stars', stars.flatMap(([x, y], i) => {
            const out = 4 + ((i * 5) % 9) * 2;
            const size = i % 3 ? 1 : 2;
            return [group('8', [box(x, y, size, size)], { o: seen(0, out) }), group('B', [box(x, y)], { o: seen(out, out + 3) })];
        })),
    ]);
}

/** A star falls across the sky, leaves a line of pixels, and lands with a few sparks. */
function wish() {
    const LAND = 13;
    const at = (t) => { const part = between(t, 0, LAND) ** 1.25; return [46 - 30 * part, 3 + 32 * part]; };
    const trail = [];
    for (let t = 0; t < LAND; t += 0.5) {
        const [x, y] = at(t).map(round);
        const on = Math.floor(t) + 1;
        const wide = t % 1 ? 1 : 2;
        const shift = (t * 2) % 3 === 0 ? 1 : 0;
        trail.push(group('y', [box(x + shift, y - shift, wide + (on > 6), wide + (on > 6))], { o: seen(on, on + 3) }), group('V', [box(x + shift, y - shift)], { o: seen(on + 3, on + 6 + (on % 3)) }));
    }
    const star = [`
.....y.....
.....y.....
....yyy....
....y8y....
.yyy888yyy.
...y888y...
...yy8yy...
...yy.yy...
..yy...yy..`].map((text) => text.trim().split('\n'))[0];
    return film('wish', 32, [
        layer('star', drawing((x, y) => star[y][x], 11, 9), { at: path(0, LAND - 1, (t) => at(t).map((n) => n - 5)), o: seen(0, LAND) }),
        layer('stars', [...twinkle(26, 27, 17, '8', 2), ...twinkle(6, 24, 15, 'y'), ...twinkle(23, 43, 20, 'y', 2)]),
        layer('sparks', sparks({ x: 16, y: 35, start: LAND, count: 12, near: 2, far: 13, life: 14, letters: ['y', '8', 'V', 'B'], fall: 3 })),
        layer('trail', trail.reverse()),
    ]);
}

/** The rabbit rocket. It takes a small hop first, because rabbits do. Then it goes up and away. */
function rocket() {
    const [FRAMES, GO] = [50, 20];
    const art = DRAW.rocket();
    const [left, floor] = [9, 16]; // where the picture of 32 x 32 stands
    const high = (t) => {
        if (t < 4) return 0;
        if (t < 11) return [0, 3, 5, 6, 5, 3, 0][t - 4];
        if (t < GO) return 0;
        return ((t - GO) ** 2) * 0.24;
    };
    const shake = (t) => (t >= 12 && t < GO + 6 && t % 2 ? 1 : 0);
    const end = GO + 16;
    const fly = path(0, end, (t) => [left + shake(t), floor - high(t)]);
    // Three flames in turn, under the picture.
    const flames = [[['y', [[12, 27, 8, 4]]], ['R', [[11, 28, 10, 3], [13, 31, 6, 2]]]], [['8', [[14, 27, 4, 3]]], ['y', [[12, 27, 8, 6]]], ['R', [[11, 28, 10, 5], [13, 33, 6, 3], [15, 36, 2, 2]]]]];
    const fire = flames.flatMap((colors, k) => {
        const o = jumps(0, end, (t) => (t >= 15 && Math.floor(t / 2) % 2 === k ? 100 : 0));
        return colors.map(([letter, boxes]) => group(letter, boxes.map((one) => box(...one)), { o }));
    });
    // Smoke: squares that roll away from the ground to both sides.
    const smoke = Array.from({ length: 22 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const on = 14 + Math.floor(i / 2);
        const off = on + 12 + ((i * 5) % 7);
        const far = 7 + ((i * 7) % 15);
        const size = 5 - (i % 3);
        const at = path(on, off, (t) => { const part = quick(between(t, on, off)); return [25 + side * (3 + far * part) - size / 2, 46 - size - ((i * 3) % 5) * part * 1.6]; });
        const half = on + round((off - on) * 0.6);
        return bunch([group(['7', '6', '5'][i % 3], [box(0, 0, size, size)], { o: seen(on, half) }), group(['6', '5', '5'][i % 3], [box(1, 1, size - 2, size - 2)], { o: seen(half, off) })], { at });
    });
    // Pixels that stay in the sky for a moment where the rocket was.
    const line = Array.from({ length: 12 }, (_, i) => {
        const on = GO + 7 + Math.floor(i / 1.5);
        return group(i % 3 ? 'y' : 'R', [box(22 + ((i * 5) % 7), 40 - round(i * 3.5) - (i % 2), i % 3 ? 1 : 2, i % 3 ? 1 : 2)], { o: seen(on, on + 6 + (i % 4)) });
    });
    return film('rocket', FRAMES, [
        layer('smoke', smoke),
        layer('fire', fire, { at: fly, o: seen(0, end) }),
        layer('rocket', drawing((x, y) => art.at(x, y), art.wide, art.high), { at: fly, o: seen(0, end) }),
        layer('line', line),
        layer('stars', [...twinkle(25, 5, 36, '8'), ...twinkle(33, 12, 39, 'y', 2)]),
    ]);
}

const PICTURES = { discover, sunrise, wish, rocket };

/** The names that the route answers to. */
export const ANIMATION_NAMES = Object.keys(PICTURES);
/** Stands in the address of a file. Raise it when a drawing changes, or a browser shows the old one for a day. */
export const ANIMATION_VERSION = 1;

/** The Lottie JSON of one picture, or null for a name that is not in the list. */
export function animationOf(name) {
    return ANIMATION_NAMES.includes(name) ? PICTURES[name]() : null;
}

/**
 * What the route sends. The part "Animation" takes { animation, theme }: `theme` holds css rules for the drawing.
 * A page script cannot see the browser setting for less motion, and the part would play at half speed. So the file hides itself.
 */
export function animationFile(name) {
    const animation = animationOf(name);
    return animation && { animation, theme: [{ selector: 'svg', rules: ['shape-rendering: crispEdges'] }, { selector: '@media (prefers-reduced-motion: reduce)', rules: ['svg { display: none }'] }] };
}
