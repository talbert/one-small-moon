// Players of different skill play many nights, to see if the numbers of the rules make a good game. See research/balance.md.
//   node scripts/bots.mjs score [shape] [nights] [bot]   points, length, best things, when each thing is first grown
//   node scripts/bots.mjs recipes|five|choice|luck|rabbits [shape] [nights]
// ENGINE=<file> plays with other rules. Each run stops by itself after 50 seconds and says how many nights it had.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { moonEngine } = await import(process.env.ENGINE ? pathToFileURL(path.resolve(process.env.ENGINE)).href : '../src/engine/moon.js');
const E = moonEngine();
const P = E.PLACES;
const [, , what = 'score', shape = 'full', count = '100', only = ''] = process.argv;
const N = Number(count);
const started = Date.now();
const late = () => Date.now() - started > 50000;

const dice = (seed) => { let r = (seed * 48271 + 11) % 2147483647 || 1; for (let i = 0; i < 5; i += 1) r = (r * 16807) % 2147483647; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };
const at = (list, p) => list.slice().sort((a, b) => a - b)[Math.floor((list.length - 1) * p)];
const spread = (list) => [0.1, 0.5, 0.9].map((p) => at(list, p)).join(' / ');
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const percent = (part, all) => `${Math.round((100 * part) / all)}%`;
const places = (night, want) => { const all = []; for (let i = 0; i < 36; i += 1) if (want(night.cells[i])) all.push(i); return all; };
const free = (night) => places(night, (x) => x === '');
const seedOf = (s) => s * 7919 + 13;

// ---- the players. Each takes a night and gives a list of moves, or null when it knows none. ----

/** How good a moon looks to the thinking player: pairs, neighbors that fit, places ready to grow, and room. */
function look(night) {
    if (night.over) return night.score;
    const c = night.cells;
    const id = new Array(36).fill(-1); const size = [];
    let v = night.score; let room = 0;
    for (let i = 0; i < 36; i += 1) {
        const x = c[i];
        if (x === null) continue;
        if (x === '') { room += 1; continue; }
        if (x === 'rabbit') { v -= 35; continue; }
        if (id[i] < 0) { const all = E.group(c, i); all.forEach((j) => { id[j] = size.length; }); size.push(all.length); if (all.length === 2) v += E.WORTH[x] * 1.7; }
        v += E.WORTH[x] * 1.03;
        E.near(c, i).forEach((j) => { if (c[j] && E.GROWS[x] === c[j]) v += E.WORTH[x] * 0.16; });
    }
    v += room * 25 - (room < 7 ? (7 - room) ** 2 * 20 : 0);
    for (let i = 0; i < 36; i += 1) {
        if (c[i] !== '') continue;
        const seen = []; const sum = {};
        E.near(c, i).forEach((j) => { if (id[j] < 0 || seen.includes(id[j])) return; seen.push(id[j]); sum[c[j]] = (sum[c[j]] || 0) + size[id[j]]; });
        Object.keys(sum).forEach((x) => { const next = E.GROWS[x]; if (sum[x] > 1 && next) v += E.WORTH[next] * 0.09 * (sum[next] > 1 ? 2 : 1); });
    }
    return v;
}
/** All that the thinking player can do now, the best first: [value, moves, night after]. */
function options(night, { pocket = true, meteor = true } = {}) {
    const all = []; const open = free(night);
    open.forEach((i) => { const { night: then } = E.play(night, P[i]); all.push([look(then), [P[i]], then]); });
    if (pocket) { const swapped = E.play(night, 'P').night; open.forEach((i) => { const { night: then } = E.play(swapped, P[i]); all.push([look(then) - 5, ['P', P[i]], then]); }); }
    if (meteor && night.meteor && open.length < 6) places(night, (x) => !!x).forEach((i) => { const { night: then } = E.play(night, `M${P[i]}`); all.push([look(then) - 150, [`M${P[i]}`], then]); });
    return all.sort((a, b) => b[0] - a[0]);
}
const best = (all) => (all.length ? all[0][1] : null);
function twoAhead(night) {
    let top = null;
    options(night).slice(0, 8).forEach(([value, moves, then]) => { let v = value; if (!then.over) { const more = options(then); v = more.length ? more[0][0] : value - 1000; } if (!top || v > top[0]) top = [v, moves]; });
    return top && top[1];
}
/** A new player: presses a place that glows, or mostly one beside its like, or any. Throws the meteor at small things. */
function beginner(rnd) {
    const pick = (all) => all[Math.floor(rnd() * all.length)];
    return (night) => {
        const open = free(night);
        if (!open.length) {
            if (!night.meteor) return null;
            const small = places(night, (x) => x && E.WORTH[x] < 30);
            return [`M${P[pick(small.length ? small : places(night, (x) => !!x))]}`];
        }
        const glows = open.filter((i) => E.hint(night, i));
        if (glows.length) return [P[pick(glows)]];
        const beside = open.filter((i) => E.near(night.cells, i).some((j) => night.cells[j] === night.hand));
        return [P[pick(beside.length && rnd() < 0.7 ? beside : open)]];
    };
}
/** Plays like a beginner in `share` of the moves, and thinks in the others. */
const between = (s, share) => { const rnd = dice(s); const novice = beginner(rnd); return (night) => (rnd() < share ? novice(night) : best(options(night))); };
const BOTS = {
    random: (s) => { const rnd = dice(s); return (night) => { const open = free(night); return open.length ? [P[open[Math.floor(rnd() * open.length)]]] : night.meteor ? [`M${P[places(night, (x) => !!x)[0]]}`] : null; }; },
    beginner: (s) => beginner(dice(s)),
    learner: (s) => between(s, 0.5),
    thinker: () => (night) => best(options(night)),
    'no pocket': () => (night) => best(options(night, { pocket: false })),
    'no meteor': () => (night) => best(options(night, { meteor: false })),
    'two ahead': () => twoAhead,
};
/** Plays one night to its end. `watch(old night, move, done)` sees every move. */
function play(s, choose, { first = false, on = shape, watch } = {}) {
    let night = E.begin({ seed: seedOf(s), shape: on, first });
    while (!night.over) {
        const moves = choose(night) || (E.play(night, 'U') ? ['U'] : ['F']);
        for (const move of moves) {
            const done = E.play(night, move);
            if (!done) throw new Error(`refused ${move} after ${night.moves}`);
            if (watch) watch(night, move, done);
            night = done.night;
            if (night.over) break;
        }
    }
    return night;
}

// ---- the questions ----
const ASK = {
    score() {
        Object.keys(BOTS).filter((name) => !only || name === only).forEach((name) => {
            const nights = []; const seen = {}; const dry = []; const wishes = [];
            for (let s = 0; s < (name === 'two ahead' ? Math.min(N, 30) : N) && !late(); s += 1) {
                let wait = 0; let longest = 0; const wished = [];
                nights.push(play(s, BOTS[name](s), { watch(old, move, { night, story }) {
                    const had = story.some((one) => one.kind === 'grow');
                    if (night.turn > old.turn) { wait = had ? 0 : wait + 1; longest = Math.max(longest, wait); }
                    if (story.some((one) => one.kind === 'wish')) wished.push(night.turn);
                    Object.keys(night.grown).forEach((x) => { if (!old.grown[x]) (seen[x] = seen[x] || []).push(night.turn); });
                } }));
                dry.push(longest); wishes.push(wished);
            }
            if (!nights.length) return;
            const n = nights.length;
            console.log(`${shape}, ${name}, ${n} nights: points ${spread(nights.map((x) => x.score))}, moves ${spread(nights.map((x) => x.turn))}, sunrise ${percent(nights.filter((x) => x.over === 'sunrise').length, n)}, longest wait for a growth ${spread(dry)}, wishes ${spread(nights.map((x) => x.granted))}`);
            console.log(`   grown in, first at move: ${[...E.PLANTS.slice(3), ...E.RABBITS].filter((x) => seen[x]).map((x) => `${x} ${percent(seen[x].length, n)} at ${at(seen[x], 0.5)}`).join(', ')}`);
            console.log(`   wishes come at move ${[0, 1, 2, 3, 4, 5, 6].map((k) => wishes.map((w) => w[k]).filter(Boolean)).filter((w) => w.length > n / 4).map((w) => at(w, 0.5)).join(', ')}`);
        });
    },
    /** Ways of play that need no thought. They must stay far behind the thinking player. */
    recipes() {
        const all = [...P].map((_, i) => i);
        const out = (i) => Math.max(Math.abs((i % 6) - 2.5), Math.abs(Math.floor(i / 6) - 2.5));
        const snake = (i) => Math.floor(i / 6) * 6 + (Math.floor(i / 6) % 2 ? 5 - (i % 6) : i % 6);
        const orders = { 'from a corner': all, 'from the edge': all.slice().sort((a, b) => out(b) - out(a)), snake: all.slice().sort((a, b) => snake(a) - snake(b)) };
        Object.entries(orders).forEach(([name, order]) => [false, true].forEach((clever) => {
            const nights = [];
            for (let s = 0; s < N && !late(); s += 1) nights.push(play(s, (night) => {
                const open = order.filter((i) => night.cells[i] === '');
                if (!open.length) return night.meteor ? [`M${P[places(night, (x) => !!x).sort((a, b) => E.WORTH[night.cells[a]] - E.WORTH[night.cells[b]])[0]]}`] : null;
                if (clever && night.hand === 'moonbeam') { const worth = (i) => Math.max(0, ...E.near(night.cells, i).map((j) => E.WORTH[night.cells[j]] || 0)); return [P[open.slice().sort((a, b) => worth(b) - worth(a))[0]]]; }
                const glows = open.map((i) => [E.WORTH[E.hint(night, i)] || 0, i]).filter(([v]) => v).sort((a, b) => b[0] - a[0]);
                if (glows.length) return [P[glows[0][1]]];
                if (night.hand === 'rabbit') return [P[open[open.length - 1]]];
                const beside = open.filter((i) => E.near(night.cells, i).some((j) => night.cells[j] === night.hand));
                return [P[(beside.length ? beside : open)[0]]];
            }));
            console.log(`${name}${clever ? ', moonbeams beside the best thing' : ''}: points ${spread(nights.map((x) => x.score))}, sunrise ${percent(nights.filter((x) => x.over === 'sunrise').length, nights.length)}`);
        }));
    },
    /** What a new player finds on each of the first five nights, when the skill grows a little every night. */
    five() {
        const share = [1, 0.8, 0.65, 0.5, 0.4];
        const fresh = share.map(() => ({})); const total = share.map(() => 0); const ends = share.map(() => 0);
        let n = 0;
        for (let s = 0; s < N && !late(); s += 1, n += 1) {
            const have = new Set(['sprout', 'rabbit']);
            share.forEach((part, d) => {
                const bot = between(s * 5 + d, part);
                const first = d === 0;
                const night = play(s * 5 + d, (now) => (first && !now.moves ? [P[E.FIRST.press]] : bot(now)), { first });
                Object.keys(night.grown).forEach((x) => { if (!have.has(x)) { have.add(x); fresh[d][x] = (fresh[d][x] || 0) + 1; } });
                total[d] += have.size; ends[d] += night.over === 'sunrise';
            });
        }
        total.forEach((sum, d) => console.log(`night ${d + 1}: ${(sum / n).toFixed(1)} of 13 found, sunrise ${percent(ends[d], n)}, new ${Object.entries(fresh[d]).sort((a, b) => b[1] - a[1]).map(([x, k]) => `${x} ${percent(k, n)}`).join(', ')}`));
    },
    /** Is there something to think about? By tenth of the night. */
    choice() {
        [1, 0.5, 0].forEach((part) => {
            const tenth = Array.from({ length: 10 }, () => ({ n: 0, room: 0, grown: 0, many: 0, matters: 0 }));
            for (let s = 0; s < N && Date.now() - started < 16000 * (1 + [1, 0.5, 0].indexOf(part)); s += 1) {
                const bot = between(s, part);
                play(s, bot, { watch(old, move, { story }) {
                    const box = tenth[Math.min(9, Math.floor((10 * old.turn) / old.length))];
                    const all = options(old).filter(([, moves]) => moves.length === 1 && moves[0].length === 1);
                    if (all.length < 2) return;
                    const top = all[0][0];
                    box.n += 1; box.room += free(old).length; box.grown += story.some((one) => one.kind === 'grow');
                    box.many += top - all[1][0] < Math.max(30, top / 100); box.matters += top - all[all.length >> 1][0] > 60;
                } });
            }
            const row = (f) => tenth.map((box) => (box.n ? Math.round(f(box) / box.n) : 0)).join(' ');
            console.log(`${['beginner', 'learner', 'thinker'][[1, 0.5, 0].indexOf(part)]}, by tenth of the night\n   free places ${row((b) => b.room)}\n   moves with a growth, % ${row((b) => 100 * b.grown)}\n   more than one good place, % ${row((b) => 100 * b.many)}\n   the place matters, % ${row((b) => 100 * b.matters)}`);
        });
    },
    /** How much of the spread in points comes from the seed alone, for a player who plays the same seed 8 times. */
    luck() {
        const rows = []; const turns = [];
        for (let s = 0; s < Math.min(N, 60) && !late(); s += 1) rows.push(Array.from({ length: 8 }, (_, k) => { const rnd = dice(s * 100 + k); const night = play(s, between(s * 100 + k + rnd(), 0.25)); turns.push(night.turn / night.length); return Math.log(night.score); }));
        const all = mean(rows.flat());
        const inside = mean(rows.map((row) => row.reduce((sum, x) => sum + (x - mean(row)) ** 2, 0) / 7));
        const seeds = Math.max(0, rows.reduce((sum, row) => sum + (mean(row) - all) ** 2, 0) / (rows.length - 1) - inside / 8);
        console.log(`${rows.length} seeds, 8 times each: ${percent(seeds, seeds + inside)} of the spread comes from the seed. Nights over before half: ${percent(turns.filter((t) => t < 0.5).length, turns.length)}, before two thirds: ${percent(turns.filter((t) => t < 0.67).length, turns.length)}`);
    },
    /** Does a hop take the place that the next thing needs? */
    rabbits() {
        const awake = []; const bad = []; let moves = 0;
        for (let s = 0; s < N && !late(); s += 1) {
            let spoiled = 0;
            play(s, between(s, 0.4), { watch(old, move, { night, story }) {
                if (night.over || !story.some((one) => one.kind === 'put')) return;
                moves += 1; awake.push(night.cells.filter((x) => x === 'rabbit').length);
                const top = Math.max(0, ...free(night).map((i) => E.WORTH[E.hint(night, i)] || 0));
                spoiled += story.filter((one) => one.kind === 'hop').some((one) => { const cells = night.cells.slice(); cells[one.at] = ''; return (E.WORTH[E.hint({ ...night, cells }, one.at)] || 0) > top; });
            } });
            bad.push(spoiled);
        }
        console.log(`rabbits awake ${spread(awake)}, most ${Math.max(...awake)}. A hop took the best place of the next thing in ${((100 * bad.reduce((a, b) => a + b, 0)) / moves).toFixed(1)}% of the moves, in a night ${spread(bad)}`);
    },
};
if (!ASK[what]) { console.error(`Ask one of: ${Object.keys(ASK).join(', ')}`); process.exit(1); }
ASK[what]();
