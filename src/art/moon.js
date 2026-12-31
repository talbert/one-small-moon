// The moon itself and the sky. The moon is 224 x 224 pixels: 6 places of 32 pixels and half a place of room on each side.
import { canvas, paths, frame, short, COLORS } from './pixels.js';

export const PLACE = 32;
export const BOARD = { size: 224, edge: 16, place: PLACE, wide: 6 };
const RADIUS = 3.4; // of the moon, in places
/** Which places have ground: the same shapes as in the engine. */
export const SHAPES = {
    full: ['.####.', '######', '######', '######', '######', '.####.'],
    ring: ['.####.', '######', '##..##', '##..##', '######', '.####.'],
    crescent: ['..###.', '.####.', '####..', '####..', '.####.', '..###.'],
    twins: ['###...', '###...', '#####.', '.#####', '...###', '...###'],
};
/** The balls of a shape: middle x, middle y, radius. In places, from the middle of the board. */
const BALLS = { full: [[0, 0, RADIUS]], ring: [[0, 0, RADIUS]], crescent: [[0.42, 0, RADIUS]], twins: [[-1.42, -1.42, 1.98], [1.42, 1.42, 1.98]] };
const soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const away = (x, y, [cx, cy, r]) => Math.hypot(x - cx, y - cy) - r;

/** Below zero is ground. x and y in places from the middle. */
export function ground(shape, x, y) {
    const balls = BALLS[shape] || BALLS.full;
    if (shape === 'twins') {
        const both = soft(away(x, y, balls[0]), away(x, y, balls[1]), 0.8);
        return soft(both, soft(away(x, y, [1.3, -0.5, 0.52]), away(x, y, [-1.3, 0.5, 0.52]), 0.1), 0.9);
    }
    const ball = away(x, y, balls[0]);
    if (shape === 'ring') return Math.max(ball, -away(x, y, [0, 0, 1.1]));
    if (shape === 'crescent') return Math.max(ball, -away(x, y, [3.25, 0, 1.84]));
    return ball;
}
/** How much light falls here: 1 is full, below 0 is the dark side. The sun is at the upper left. */
export function light(shape, x, y) {
    const balls = BALLS[shape] || BALLS.full;
    const [cx, cy, r] = balls.slice().sort((a, b) => away(x, y, a) - away(x, y, b))[0];
    const [a, b] = [(x - cx) / r, (y - cy) / r];
    return 0.67 * Math.sqrt(Math.max(0, 1 - a * a - b * b)) - 0.5 * a - 0.55 * b;
}

/** Rows of single pixels as dashes: a whole row of a dither costs only a few letters. `on` gives 0, 1 (a quarter) or 2 (a half). */
export function dots(wide, high, on, color) {
    let text = '';
    for (let y = 0; y < high; y += 1) {
        let start = -1; let end = -1;
        const close = () => { if (start >= 0) text += `M${start} ${y}.5h${end - start + 1}`; start = -1; };
        for (let x = 0; x < wide; x += 1) {
            const level = on(x, y);
            const mine = level === 2 ? (x + y) % 2 === 0 : level === 1 ? x % 2 === 0 && y % 2 === 0 : false;
            if (!level) close(); else if (mine) { if (start < 0) start = x; end = x; }
        }
        close();
    }
    return text && `<path stroke="${short(COLORS[color])}" stroke-dasharray="1" d="${text}"/>`;
}

/** A free place is a flat crater. Three of them, so that no two neighbors look the same. */
export const CRATERS = [[16, 22, 12.6, 6.9], [15.5, 22.5, 11.6, 6.4], [16.5, 22, 12.2, 7.3]].map(([x, y, a, b]) => canvas(PLACE)
    .oval(x + 0.5, y + 0.8, a, b, '7').oval(x, y, a, b, '4').oval(x + 0.7, y + 0.9, a - 0.8, b - 0.8, '5'));
/** Pits between the places. They are too small to be mistaken for one. */
const PITS = [`
.4444.
455557
455557
.7777.`, `
.44.
4557
.77.`].map((rows) => canvas(6, 4).text(0, 0, rows));
export const craterOf = (i) => (i * 7 + Math.floor(i / 6)) % 3;
/** The same place when the thing in the hand would grow there. */
export const GLOW = canvas(PLACE).oval(16, 22, 14, 8.4, '1').oval(16, 22, 13.2, 7.6, 'y').oval(16, 22, 10.6, 5.4, '8');

const made = {};
/** The whole empty moon with a crater on each place. */
export function moonDisc(shape = 'full') {
    const kind = SHAPES[shape] ? shape : 'full';
    if (made[kind]) return made[kind];
    const { size, edge } = BOARD;
    const p = canvas(size);
    const mid = size / 2;
    // The craters lie a little below the middle of their places, so the ground does too.
    const spot = (x, y) => [(x + 0.5 - mid) / PLACE, (y + 0.5 - mid - 2) / PLACE];
    const shade = [];
    p.each((x, y) => {
        const [a, b] = spot(x, y);
        const deep = ground(kind, a, b);
        if (deep >= 0) return;
        const s = light(kind, a, b);
        const step = [0.06, -0.12, -0.28, -0.42, -0.55, -0.66].filter((n) => s < n).length;
        p.set(x, y, step >= 6 ? '4' : step >= 3 ? '5' : '6');
        shade[y * size + x] = step;
        if (deep > -0.034 && s > 0.35) p.set(x, y, '7');
    });
    if (kind === 'ring') p.each((x, y, c) => { // the wall of the hole
        const [a, b] = spot(x, y);
        if (c === '.' && Math.hypot(a, b) < 1.12 && Math.hypot(a, b - 0.3) > 1.1) p.set(x, y, Math.hypot(a, b - 0.14) > 1.1 ? '4' : '3');
    });
    const pits = [[1, 1], [4, 1], [2, 2], [5, 2], [1, 4], [3, 3], [4, 4], [2, 5], [5, 3], [3, 1]];
    pits.forEach(([i, j], n) => {
        const [x, y] = [edge + i * PLACE - 2 + (n % 3), edge + j * PLACE + 4 + (n % 2)];
        if (p.at(x - 5, y - 5) === '6' && p.at(x + 7, y + 7) === '6') p.stamp(PITS[n % 2], x - 1, y - 1);
    });
    SHAPES[kind].join('').split('').forEach((c, i) => {
        if (c === '#') p.stamp(CRATERS[craterOf(i)], edge + (i % 6) * PLACE, edge + Math.floor(i / 6) * PLACE);
    });
    const step = (x, y) => shade[y * size + x] || 0;
    const only = (c, table) => (x, y) => (p.at(x, y) === c ? table[step(x, y)] || 0 : 0);
    const inner = paths(p, '6') + dots(size, size, only('6', { 1: 1, 2: 2 }), '5') + dots(size, size, only('5', { 3: 1 }), '6')
        + dots(size, size, only('5', { 4: 0, 5: 2 }), '4');
    made[kind] = frame(size, size, 0, inner);
    return made[kind];
}

// ---- the sky ----

export const SKY = { wide: 480, high: 270, steps: 5 };
/** 0 is night. In the last 20 moves the morning comes in five flat steps. `moves` is the length of the night. */
export const skyStep = (progress, moves = 150) => Math.max(0, Math.min(SKY.steps, Math.floor((Math.round(progress * moves) - moves + 20) / 4) + 1));
const chance = (n) => { let h = Math.imul(n + 1, 0x9E3779B1) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x21F0AAAD); h = Math.imul(h ^ (h >>> 15), 0x735A2D97); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

/** One pixel is meant to be 3 px on the screen. Use it as a cover background. */
export function sky(progress = 0, moves = 150) {
    const { wide, high } = SKY;
    const step = skyStep(progress, moves);
    const p = canvas(wide, high);
    // The stars stay where they are. The morning puts them out one by one.
    for (let i = 0; i < 90 - step * 14; i += 1) {
        const [x, y, kind] = [Math.floor(chance(i * 3) * wide), Math.floor(chance(i * 3 + 1) * high), chance(i * 3 + 2)];
        if (kind < 0.08) p.rect(x - 1, y, 3, 1, '5').rect(x, y - 1, 1, 3, '5').set(x, y, '8');
        else p.set(x, y, kind < 0.5 ? '5' : kind < 0.6 ? 'B' : kind < 0.64 ? 'y' : '7');
    }
    // Flat bands of dark blue that climb with each step: a quarter and then a half of blue pixels on black.
    const band = (y) => (step ? Math.min(2, Math.max(0, step - 3 + Math.floor((y / high) * 4))) : 0);
    const blue = dots(wide, high, (x, y) => band(y), 'b');
    return frame(wide, high, 0, `<path d="M0 0h${wide}v${high}H0z"/>${blue}${paths(p)}`).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ');
}
