// All pictures of One Small Moon as SVG text. Pure: no page access, no build. See docs/art-sheet.html for how they look.
import { DRAW, GRID } from './things.js';
import { canvas, paths, frame, dataUri, PALETTE } from './pixels.js';
import { moonDisc, sky, skyStep, BOARD, SKY, CRATERS, GLOW, craterOf } from './moon.js';
import { miniMoon, shapeOf } from './tiny.js';

export { moonDisc, sky, skyStep, miniMoon, shapeOf, dataUri, BOARD, SKY, GRID, PALETTE, craterOf };

/** The pixels of each picture, made at the first use. */
const pixels = {};
const pixelsOf = (name) => {
    if (!DRAW[name]) throw new Error(`No picture with the name ${name}`);
    if (!pixels[name]) pixels[name] = DRAW[name]();
    return pixels[name];
};
/** The names of all pictures of 32 x 32. */
export const NAMES = Object.keys(DRAW);
const inner = {};
const innerOf = (name) => { if (!inner[name]) inner[name] = paths(pixelsOf(name)); return inner[name]; };

/** One picture as SVG text. */
export const svg = (name, { size } = {}) => frame(GRID, GRID, size, innerOf(name));
/** One picture as a data address, for a css background or an image. */
export const uri = (name) => dataUri(svg(name));
/** All pictures by name, as SVG text. */
export const ART = {};
NAMES.forEach((name) => Object.defineProperty(ART, name, { enumerable: true, get: () => svg(name) }));

/** The three craters of a free place, as SVG text, and the glowing one. */
export const craters = CRATERS.map((c) => frame(GRID, GRID, 0, paths(c, '4')));
export const glow = frame(GRID, GRID, 0, paths(GLOW));

const MARK = `
.777.
77.77
...77
..77.
..77.
.....
..77.`;
const dark = {};
/** Which pixels belong to the shape: all but the dark line around it. */
function shapeIn(from) {
    const line = (x, y) => from.at(x, y) === '1';
    let edge = [];
    from.each((x, y, c) => { if (c === '.') edge.push([x, y]); });
    const out = new Set(edge.map(([x, y]) => y * GRID + x));
    // The line is up to three pixels thick, for example between two ears.
    for (let deep = 0; deep < 3; deep += 1) {
        const more = [];
        edge.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => {
            const [a, b] = [x + i, y + j];
            if (line(a, b) && !out.has(b * GRID + a)) { out.add(b * GRID + a); more.push([a, b]); }
        }));
        edge = more;
    }
    return (x, y) => !out.has(y * GRID + x);
}
/** A thing not found yet: its dark shape and a question mark. */
export function silhouette(name, { size } = {}) {
    if (!dark[name]) {
        const from = pixelsOf(name);
        const inside = shapeIn(from);
        const p = canvas(GRID);
        let [sx, sy, n] = [0, 0, 0];
        p.each((x, y) => { if (inside(x, y)) { sx += x; sy += y; n += 1; p.set(x, y, '4'); } });
        const mark = canvas(7, 9).text(1, 1, MARK).outline('1');
        dark[name] = paths(p.stamp(mark, Math.round(sx / n) - 3, Math.round(sy / n) - 4), '4');
    }
    return frame(GRID, GRID, size, dark[name]);
}
