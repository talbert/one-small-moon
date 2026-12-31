// Plays a whole night with a simple player: it grows what it can, uses the pocket, the meteor and the rewind, and keeps like beside like.
import { moonEngine } from '../../src/engine/moon.js';

const E = moonEngine();
export function playNight({ seed, shape = 'full', first = false, stop = Infinity }) {
    let night = E.begin({ seed, shape, first }), n = 0;
    while (!night.over && n < 900) {
        n += 1;
        const free = night.cells.flatMap((c, i) => (c === '' ? [i] : []));
        const tries = [];
        if (n >= stop) tries.push('F');
        if (n % 23 === 0) tries.push('U');
        if (n % 17 === 0) tries.push('P');
        if (free.length < 3) tries.push(...night.cells.flatMap((c, i) => (c === 'rabbit' || c === 'sprout' ? [`M${E.PLACES[i]}`] : [])));
        tries.push(...free.filter((i) => E.hint(night, i)).map((i) => E.PLACES[i]));
        tries.push(...free.filter((i) => E.near(night.cells, i).some((j) => night.cells[j] === night.hand)).map((i) => E.PLACES[i]));
        tries.push(...free.map((_, i) => E.PLACES[free[(i + seed + n) % free.length]]), 'U', 'F');
        const done = tries.reduce((found, move) => found ?? E.play(night, move), null);
        night = done.night;
    }
    return { seed, shape, first, moves: night.moves, night };
}

/** The good player of scripts/bots.mjs: it looks one move ahead, and uses the pocket and the meteor. */
export function playWell({ seed, shape = 'full', first = false }) {
    const free = (n) => n.cells.flatMap((c, i) => (c === '' ? [i] : []));
    const look = (n) => {
        const f = free(n).length;
        let v = n.score + f * 25 - (f < 8 ? (8 - f) ** 2 * 40 : 0);
        n.cells.forEach((c, i) => {
            if (c === 'rabbit') v -= 30;
            else if (c) E.near(n.cells, i).forEach((j) => { const d = n.cells[j]; if (d === c) v += E.WORTH[c] * 0.9; else if (d && E.GROWS[c] === d) v += E.WORTH[c] * 0.25; });
        });
        return v;
    };
    let night = E.begin({ seed, shape, first }), last = '';
    while (!night.over) {
        const tries = [];
        const all = (from, move, cost) => free(from).forEach((i) => { const d = E.play(from, E.PLACES[i]); if (d) tries.push([look(d.night) - cost, move || E.PLACES[i]]); });
        all(night, '', 0);
        const pocket = last !== 'P' && E.play(night, 'P');
        if (pocket) all(pocket.night, 'P', 5);
        if (night.meteor && free(night).length < 5) night.cells.forEach((c, i) => { const d = c && E.play(night, `M${E.PLACES[i]}`); if (d) tries.push([look(d.night) - 150, `M${E.PLACES[i]}`]); });
        last = tries.sort((a, b) => b[0] - a[0])[0]?.[1] ?? (E.play(night, 'U') ? 'U' : 'F');
        night = E.play(night, last).night;
    }
    return { seed, shape, first, moves: night.moves, night };
}
