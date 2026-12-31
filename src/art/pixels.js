// A small pixel canvas, and the way from pixels to a short SVG text. Pure: no page, no clock, no chance.

/** One letter for each color of the palette. A dot is an empty pixel. */
export const COLORS = {
    0: '#000000', 1: '#111111', 2: '#1E1E1E', 3: '#4A4A4A', 4: '#5C5C5C', 5: '#9A9A9A', 6: '#B0B0B0', 7: '#EDEDED', 8: '#FFFFFF',
    g: '#1F6B3A', G: '#5CC98A', b: '#1D44B8', B: '#7FA0FF', v: '#7A2FA8', V: '#C9A0F0', r: '#B3261E', R: '#FF6B5E', y: '#FFD75E',
};
export const PALETTE = Object.values(COLORS);
const NONE = '.';

export function canvas(wide, high = wide) {
    const px = Array(wide * high).fill(NONE);
    const inside = (x, y) => x >= 0 && y >= 0 && x < wide && y < high;
    const at = (x, y) => (inside(x, y) ? px[y * wide + x] : NONE);
    const set = (x, y, c) => { if (inside(x, y)) px[y * wide + x] = c; };
    const each = (paint) => { for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) paint(x, y, at(x, y)); };
    const me = {
        wide, high, px, at, set, each,
        rect(x, y, w, h, c) { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) set(i, j, c); return me; },
        /** A filled oval. The middle may lie between two pixels. With `on` it paints only over that color. */
        oval(cx, cy, rx, ry, c, on) {
            each((x, y, old) => { if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 && (!on || on.includes(old))) set(x, y, c); });
            return me;
        },
        /** Text as pixels. A dot leaves the pixel as it is, an underscore clears it. */
        text(x, y, rows) {
            rows.trim().split('\n').forEach((row, j) => row.trim().split('').forEach((c, i) => { if (c !== NONE) set(x + i, y + j, c === '_' ? NONE : c); }));
            return me;
        },
        /** Lays another canvas on top. */
        stamp(other, x, y) { other.each((i, j, c) => { if (c !== NONE) set(x + i, y + j, c); }); return me; },
        swap(from, to) { each((x, y, c) => { if (from.includes(c)) set(x, y, to); }); return me; },
        /** The dark line around everything. */
        outline(c = '1') {
            const edge = [];
            each((x, y, old) => { if (old === NONE && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, y + j) !== NONE)) edge.push([x, y]); });
            edge.forEach(([x, y]) => set(x, y, c));
            return me;
        },
    };
    return me;
}

// ---- from pixels to paths ----

/** #111111 is the same as #111. */
export const short = (color) => (/^#(.)\1(.)\2(.)\3$/.test(color) ? `#${color[1]}${color[3]}${color[5]}` : color);

const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // right, down, left, up
/** The edge of a set of pixels as one path. Holes run the other way round, so they stay open. */
function edges(mask, wide, high) {
    const row = wide + 1;
    const on = (x, y) => x >= 0 && y >= 0 && x < wide && y < high && mask[y * wide + x];
    const from = new Uint8Array(row * (high + 1)); // for each corner one bit for each way that leaves it
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) if (mask[y * wide + x]) {
        if (!on(x, y - 1)) from[y * row + x] |= 1;
        if (!on(x + 1, y)) from[y * row + x + 1] |= 2;
        if (!on(x, y + 1)) from[(y + 1) * row + x + 1] |= 4;
        if (!on(x - 1, y)) from[(y + 1) * row + x] |= 8;
    }
    let text = '';
    let [penX, penY] = [0, 0];
    for (let k = 0; k < from.length; k += 1) while (from[k]) {
        const [x, y] = [k % row, Math.floor(k / row)];
        let way = [0, 1, 2, 3].find((n) => from[k] & (1 << n));
        const line = [];
        let at = k;
        do {
            from[at] &= ~(1 << way);
            const last = line[line.length - 1];
            if (last && last[0] === way) last[1] += 1; else line.push([way, 1]);
            at += WAYS[way][0] + WAYS[way][1] * row;
            // Where two corners touch, turn right first. That keeps the pixels apart.
            const right = (way + 1) % 4;
            if (at !== k) way = from[at] & (1 << right) ? right : [0, 1, 2, 3].find((n) => from[at] & (1 << n));
        } while (at !== k);
        line.pop(); // z draws the last side
        const near = `m${x - penX}${y - penY < 0 ? '' : ' '}${y - penY}`;
        const far = `M${x} ${y}`;
        text += (text && near.length < far.length ? near : far) + line.map(([n, long]) => (n % 2 ? `v${(2 - n) * long}` : `h${(1 - n) * long}`)).join('') + 'z';
        [penX, penY] = [x, y];
    }
    return text;
}

/** How many corners an edge has where these four pixels meet. */
const CORNERS = [0, 1, 1, 0, 1, 0, 2, 1, 1, 2, 0, 1, 0, 1, 1, 0];
/**
 * Paths for a canvas, one for each color. A color may run on below the colors that come after it: that makes long lines
 * instead of many small islands, and so a short text. It must stay fast: the page calls it for each small moon.
 */
export function paths(pic, first = '1') {
    const { px, wide, high } = pic;
    const count = {};
    px.forEach((c) => { if (c !== NONE) count[c] = (count[c] || 0) + 1; });
    let order = Object.keys(count).sort((a, b) => (b === first) - (a === first) || count[b] - count[a]);
    const layer = (n, list) => {
        const mask = new Uint8Array(px.length);
        const later = new Uint8Array(px.length);
        const rest = list.slice(n + 1).join('');
        px.forEach((c, i) => { if (c === list[n]) mask[i] = 1; else if (rest.includes(c)) later[i] = 1; });
        const on = (x, y) => (x >= 0 && y >= 0 && x < wide && y < high ? mask[y * wide + x] : 0);
        const corners = (spots) => {
            let sum = 0;
            spots.forEach((k) => { const [x, y] = [k % (wide + 1), Math.floor(k / (wide + 1))]; sum += CORNERS[on(x - 1, y - 1) + 2 * on(x, y - 1) + 4 * on(x - 1, y) + 8 * on(x, y)]; });
            return sum;
        };
        for (let start = 0; start < px.length; start += 1) if (later[start]) {
            // One patch of later colors: run on below it when that takes corners away.
            const patch = [start]; later[start] = 0;
            const spots = new Set();
            const take = (i) => { if (later[i]) { later[i] = 0; patch.push(i); } };
            for (let k = 0; k < patch.length; k += 1) {
                const i = patch[k]; const x = i % wide; const y = (i - x) / wide;
                if (x) take(i - 1);
                if (x < wide - 1) take(i + 1);
                if (y) take(i - wide);
                if (y < high - 1) take(i + wide);
                const spot = y * (wide + 1) + x;
                spots.add(spot).add(spot + 1).add(spot + wide + 1).add(spot + wide + 2);
            }
            const before = corners(spots);
            patch.forEach((i) => { mask[i] = 1; });
            if (corners(spots) > before) patch.forEach((i) => { mask[i] = 0; });
        }
        return `<path fill="${short(COLORS[list[n]])}" d="${edges(mask, wide, high)}"/>`;
    };
    const all = (list) => list.map((c, n) => layer(n, list)).join('');
    let text = all(order);
    // A small picture may change neighbors while the text gets shorter.
    if (px.length <= 1024) for (let k = 0; k < 2 * order.length - 2; k += 1) {
        const i = k % (order.length - 1);
        const trial = order.slice(); [trial[i], trial[i + 1]] = [trial[i + 1], trial[i]];
        const other = all(trial);
        if (other.length < text.length) { order = trial; text = other; }
    }
    return text;
}

export const frame = (wide, high, size, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}"${size ? ` width="${size}" height="${Math.round(size * high / wide)}"` : ''} shape-rendering="crispEdges">${inner}</svg>`;

/** A data address that is safe inside url("..."), url('...') and an src attribute. */
export const dataUri = (text) => `data:image/svg+xml,${text.replace(/"/g, "'").replace(/[%#<>']/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`).replace(/ /g, '%20')}`;
