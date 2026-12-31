// The rules of One Small Moon. Pure: no page, no clock, no chance outside the seed. The same text runs in the browser, on
// the server (which plays each finished night again) and in the bots. So it is one function with no import.
export function moonEngine() {
    const NIGHT = 150; // moves until sunrise on the full moon. Read night.length: other moons and a first night are shorter
    const LENGTH = { full: NIGHT, ring: 110, crescent: 90, twins: 90 }; // a small moon has a short night
    const HELP = { meteor: 1, rewind: 3 }; // what a night starts with
    /** Each line grows from left to right: three alike become the next one. */
    const PLANTS = ['sprout', 'flower', 'bush', 'tree', 'treehouse', 'windmill', 'lighthouse', 'sun'];
    const RABBITS = ['burrow', 'carrots', 'town', 'rocket'];
    const GROWS = {};
    [PLANTS, RABBITS].forEach((all) => all.forEach((one, i) => { if (all[i + 1]) GROWS[one] = all[i + 1]; }));
    /** The points for growing it. At sunrise each thing on the moon pays them once more. */
    const WORTH = { sprout: 5, flower: 20, bush: 80, tree: 300, treehouse: 1200, windmill: 5000, lighthouse: 20000, sun: 100000,
        rabbit: 0, burrow: 30, carrots: 250, town: 2000, rocket: 15000 };
    /** The things come from a bag of 40, mixed again when it is empty. So every night is fair: no crowd of rabbits, no hour with no moonbeam. */
    const BAG = [['sprout', 25], ['flower', 6], ['bush', 1], ['rabbit', 6], ['moonbeam', 2]];
    const BAG_SIZE = BAG.reduce((sum, [, many]) => sum + many, 0);
    const SHAPES = {
        full: ['.####.', '######', '######', '######', '######', '.####.'],
        ring: ['.####.', '######', '##..##', '##..##', '######', '.####.'],
        crescent: ['..###.', '.####.', '####..', '####..', '.####.', '..###.'],
        twins: ['###...', '###...', '#####.', '.#####', '...###', '...###'],
    };
    const WIDE = 6;
    const PLACES = '0123456789abcdefghijklmnopqrstuvwxyz';

    // ---- chance: a number from 0 to 1 for a seed, a stream and a count. The order of the questions does not matter. ----
    const chance = (seed, stream, n) => {
        let h = (seed ^ Math.imul(stream + 1, 0x9E3779B1) ^ Math.imul(n + 1, 0x85EBCA6B)) >>> 0;
        h = Math.imul(h ^ (h >>> 16), 0x21F0AAAD); h = Math.imul(h ^ (h >>> 15), 0x735A2D97);
        return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
    };
    const [START, DRAW, HOP, LUCK, WISH] = [1, 2, 3, 4, 5];

    // ---- the board: 36 places. null is no ground, '' is free ground. ----
    const around = PLACES.split('').map((_, i) => [i - WIDE, i % WIDE ? i - 1 : -1, i % WIDE < WIDE - 1 ? i + 1 : -1, i + WIDE].filter((j) => j >= 0 && j < 36));
    const near = (cells, i) => around[i].filter((j) => cells[j] !== null);
    /** All places that hold the same thing and touch each other, from i on. */
    const group = (cells, i, what = cells[i]) => {
        const all = [i];
        for (let k = 0; k < all.length; k += 1) near(cells, all[k]).forEach((j) => { if (cells[j] === what && !all.includes(j)) all.push(j); });
        return all;
    };

    /** One mixed bag. The things of one kind are spread over the whole bag, each at a place by chance in its own part. */
    let mixed = { seed: null, bag: -1, things: [] }; // the last bag, kept only to save time
    const mix = (seed, bag) => {
        const all = [];
        BAG.forEach(([what, many], line) => { for (let k = 0; k < many; k += 1) all.push([(k + chance(seed, DRAW, bag * 1000 + line * 100 + k)) / many, what]); });
        const things = all.sort((a, b) => a[0] - b[0]).map(([, what]) => what);
        // Sometimes the bush of a bag is a whole tree.
        if (chance(seed, LUCK, bag) < 0.25) things[things.indexOf('bush')] = 'tree';
        return { seed, bag, things };
    };
    const draw = (seed, n) => {
        const bag = Math.floor(n / BAG_SIZE);
        if (mixed.seed !== seed || mixed.bag !== bag) mixed = mix(seed, bag);
        const what = mixed.things[n % BAG_SIZE];
        // The first moves are quiet: no rabbit before the player knows how things grow.
        return n < 7 && (what === 'rabbit' || what === 'moonbeam') ? 'sprout' : what;
    };
    /** The first night of a player. Only one place glows, and a press there starts a chain: sprout, flower, bush, tree. */
    const FIRST = { press: 15, length: 110, cells: { 14: 'sprout', 16: 'sprout', 3: 'flower', 9: 'flower', 21: 'bush', 27: 'bush', 29: 'sprout', 6: 'sprout', 24: 'flower', 11: 'bush' },
        draws: ['sprout', 'sprout', 'sprout', 'flower', 'sprout', 'sprout', 'sprout', 'flower', 'rabbit', 'sprout', 'sprout', 'sprout', 'moonbeam'] };
    const drawn = (night) => (night.first && FIRST.draws[night.drawn]) || draw(night.seed, night.drawn);

    // ---- wishes: one at a time. Each gives one help. ----
    const WISHES = [['grow', 'bush', 2], ['grow', 'tree', 1], ['asleep', 'burrow', 1], ['four', '', 1], ['grow', 'carrots', 1], ['chain', '', 2], ['grow', 'treehouse', 1],
        ['asleep', 'burrow', 5], ['grow', 'tree', 4], ['four', '', 3], ['grow', 'windmill', 1], ['chain', '', 3], ['grow', 'town', 1], ['grow', 'lighthouse', 1]];
    /** The wishes come in pairs that are about as hard, and the seed says which one of a pair is first. A first night takes them as they stand. */
    const wishOf = ({ seed, first }, n) => { const swap = !first && chance(seed, WISH, n >> 1) < 0.5 ? 1 : 0; const [kind, what, need] = WISHES[(n ^ swap) % WISHES.length]; return { n, kind, what, need, have: 0, gift: n % 2 ? 'rewind' : 'meteor' }; };

    function begin({ seed, shape: asked = 'full', first = false }) {
        // The first night has its own full moon.
        const shape = !first && Object.keys(SHAPES).includes(asked) ? asked : 'full';
        const ground = SHAPES[shape].join('').split('').map((c) => (c === '#' ? '' : null));
        const night = { seed, shape, first, length: first ? FIRST.length : LENGTH[shape], turn: 0, drawn: 0, cells: ground, ages: {}, born: 0, hand: '', next: '', pocket: '', score: 0, meteor: HELP.meteor, rewind: HELP.rewind,
            wish: wishOf({ seed, first }, 0), granted: 0, undone: 0, over: '', best: '', grown: {}, moves: '', before: null };
        if (first) Object.keys(FIRST.cells).forEach((i) => { night.cells[i] = FIRST.cells[i]; });
        else {
            const free = ground.map((c, i) => (c === '' ? i : -1)).filter((i) => i >= 0);
            const things = ['sprout', 'sprout', 'sprout', 'sprout', 'sprout', 'flower', 'flower', 'flower', 'bush', 'bush'].slice(0, Math.round(free.length / 3.2));
            things.forEach((what, k) => {
                for (let tries = 0; tries < 40; tries += 1) {
                    const i = free[Math.floor(chance(seed, START, k * 40 + tries) * free.length)];
                    if (night.cells[i] === '' && group(night.cells, i, what).length < 3) { night.cells[i] = what; return; }
                }
            });
        }
        night.hand = drawn(night); night.drawn += 1; night.next = drawn(night); night.drawn += 1;
        return night;
    }

    const copy = (night) => ({ ...night, cells: night.cells.slice(), ages: { ...night.ages }, wish: { ...night.wish }, grown: { ...night.grown } });

    /** Grows what stands on place i, again and again. Each growth goes into `story` for the page to show. */
    function grow(night, i, story, chain = 0) {
        const what = night.cells[i];
        const all = GROWS[what] ? group(night.cells, i) : [i];
        if (all.length < 3) return chain;
        const next = GROWS[what];
        const points = WORTH[next] * (all.length > 3 ? 2 : 1) * (chain + 1);
        all.forEach((j) => { night.cells[j] = ''; });
        night.cells[i] = next;
        night.score += points;
        night.grown[next] = (night.grown[next] || 0) + 1;
        story.push({ kind: 'grow', at: i, from: all.slice(1), what, next, points, size: all.length, chain: chain + 1 });
        const { wish } = night;
        if ((wish.kind === 'grow' && wish.what === next) || (wish.kind === 'four' && all.length > 3)) wish.have += 1;
        if (wish.kind === 'chain') wish.have = Math.max(wish.have, chain + 1);
        return grow(night, i, story, chain + 1);
    }
    /** What a moonbeam becomes on place i: the thing that grows best there, or else a copy of the best neighbor. */
    function beam(night, i) {
        const things = near(night.cells, i).map((j) => night.cells[j]).filter((what) => what && what !== 'rabbit');
        let best = { what: 'sprout', points: -1, worth: 0 };
        [...new Set(things)].forEach((what) => {
            const trial = copy(night); trial.cells[i] = what; trial.score = 0;
            grow(trial, i, []);
            if (trial.score > best.points || (trial.score === best.points && WORTH[what] > best.worth)) best = { what, points: trial.score, worth: WORTH[what] };
        });
        return best.what;
    }

    function hop(night, story) {
        const { cells, ages } = night;
        oldest(night).forEach((i, k) => {
            const free = near(cells, i).filter((j) => cells[j] === '');
            if (!free.length) return;
            const to = free[Math.floor(chance(night.seed, HOP, night.turn * 40 + k) * free.length)];
            cells[to] = 'rabbit'; cells[i] = ''; ages[to] = ages[i]; delete ages[i];
            story.push({ kind: 'hop', at: to, from: i });
        });
        settle(night, story);
    }
    const oldest = ({ ages }) => Object.keys(ages).map(Number).sort((a, b) => ages[a] - ages[b]);
    /** Rabbits with no way out, alone or as a group, go to sleep. */
    function settle(night, story) {
        const { cells, ages } = night;
        const seen = [];
        const asleep = [];
        oldest(night).forEach((i) => {
            if (seen.includes(i)) return;
            const all = group(cells, i);
            seen.push(...all);
            if (!all.some((j) => near(cells, j).some((n) => cells[n] === ''))) asleep.push(...all);
        });
        sleep(night, asleep.sort((a, b) => ages[b] - ages[a]), story);
    }
    function sleep(night, places, story) {
        places.forEach((i) => {
            night.cells[i] = 'burrow'; delete night.ages[i];
            night.score += WORTH.burrow; night.grown.burrow = (night.grown.burrow || 0) + 1;
            if (night.wish.kind === 'asleep') night.wish.have += 1;
            story.push({ kind: 'sleep', at: i, points: WORTH.burrow });
        });
        places.forEach((i) => { if (night.cells[i] === 'burrow') grow(night, i, story); });
    }

    const isFull = (night) => !night.cells.includes('');
    // Rewind goes back as many moves as there are rewinds, but the page keeps only the last few moons.
    const KEEP = 3;
    const keep = (night, many) => (night && many ? { ...night, before: keep(night.before, many - 1) } : null);
    /** The rewinds that stay after one step back. A rewind that came as the gift of the taken move goes away with it, so no wish pays twice. */
    const rewindsAfter = ({ before, undone }) => (before ? before.rewind + before.undone - undone - 1 : -1);
    const canRewind = (night) => !night.over && rewindsAfter(night) >= 0;
    function end(night, story, early = false) {
        const { wish } = night;
        if (wish.have >= wish.need) {
            // On a full moon a new rewind could not save the night, so the gift is a meteor.
            const gift = isFull(night) && !canRewind(night) ? 'meteor' : wish.gift;
            night[gift] += 1; night.granted += 1;
            story.push({ kind: 'wish', gift, wish: { ...wish } });
            night.wish = wishOf(night, wish.n + 1);
        }
        const left = night.cells.filter((what) => what && what !== 'rabbit');
        night.best = left.concat(Object.keys(night.grown)).reduce((best, what) => ((WORTH[what] || 0) > (WORTH[best] || 0) ? what : best), night.best);
        // A full moon is not lost yet while the player has a meteor, or can take the last move back.
        if (night.turn >= night.length) night.over = 'sunrise';
        else if (early || (isFull(night) && !night.meteor && !canRewind(night))) night.over = 'full';
        if (night.over) {
            const tally = left.reduce((sum, what) => sum + WORTH[what], 0);
            night.score += tally;
            story.push({ kind: 'over', why: night.over, tally });
        }
    }

    /**
     * One move: a place such as 'a', 'M' and a place for the meteor, 'P' for the pocket, 'U' to take the last move back,
     * 'F' to end the night now.
     * Gives a new night and the story of what happened. A move that is not allowed gives null.
     */
    function play(old, move) {
        if (!/^(M?[0-9a-z]|[PUF])$/.test(move)) return null;
        const kind = /[A-Z]/.test(move[0]) ? move[0] : '';
        const place = PLACES.indexOf(move[move.length - 1]);
        const story = [];
        if (kind === 'U') {
            if (!canRewind(old)) return null;
            const back = { ...copy(old.before), rewind: rewindsAfter(old), undone: old.undone + 1, moves: `${old.moves}U` };
            return { night: back, story: [{ kind: 'back' }] };
        }
        if (old.over) return null;
        const night = copy(old);
        // Three pocket presses in a row are the same as one, so the text of a night cannot grow without end.
        night.moves = move === 'P' && old.moves.endsWith('PP') ? old.moves.slice(0, -1) : old.moves + move;
        // The pocket is no move of its own: a rewind after it takes back the last thing that was put down.
        if (kind !== 'P') night.before = keep(old, KEEP);
        if (kind === 'P') {
            if (old.pocket) [night.hand, night.pocket] = [old.pocket, old.hand];
            else { night.pocket = old.hand; night.hand = old.next; night.next = drawn(night); night.drawn += 1; }
            return { night, story: [{ kind: 'pocket' }] };
        }
        if (kind === 'F') { end(night, story, true); return { night, story }; }
        if (kind === 'M') {
            const what = old.cells[place];
            if (!old.meteor || !what) return null;
            night.meteor -= 1;
            story.push({ kind: 'meteor', at: place, what });
            // A rabbit is never hurt. It gets a fright and hides in its burrow.
            if (what === 'rabbit') { sleep(night, [place], story); settle(night, story); } else night.cells[place] = '';
            end(night, story);
            return { night, story };
        }
        if (old.cells[place] !== '') return null;
        let what = old.hand;
        if (what === 'moonbeam') { what = beam(night, place); story.push({ kind: 'beam', at: place, what }); }
        night.cells[place] = what;
        night.turn += 1;
        if (what === 'rabbit') { night.born += 1; night.ages[place] = night.born; }
        // Only a sprout pays when it is put down. All else pays when it grows, and at sunrise.
        const points = what === 'sprout' ? WORTH.sprout : 0;
        story.push({ kind: 'put', at: place, what, points });
        night.score += points;
        if (what !== 'rabbit') grow(night, place, story);
        hop(night, story);
        night.hand = old.next; night.next = drawn(night); night.drawn += 1;
        end(night, story);
        return { night, story };
    }

    /** What the thing in the hand would grow into on place i, or ''. A rabbit on a place with no way out is a burrow, and may be the third one. */
    function hint(night, i) {
        if (night.over || night.cells[i] !== '') return '';
        const trial = copy(night);
        if (night.hand === 'rabbit') {
            if (near(night.cells, i).some((j) => night.cells[j] === '' || night.cells[j] === 'rabbit')) return '';
            trial.cells[i] = 'burrow';
        } else trial.cells[i] = night.hand === 'moonbeam' ? beam(night, i) : night.hand;
        const story = [];
        grow(trial, i, story);
        return story.length ? story[story.length - 1].next : '';
    }

    const split = (moves) => moves.match(/M[0-9a-z]|[PUF0-9a-z]/g) || [];
    /** Plays a whole night again. Gives null when one move is not allowed. */
    function again({ seed, shape, first, moves }) {
        let night = begin({ seed, shape, first });
        const all = split(String(moves));
        if (all.join('') !== String(moves)) return null;
        for (const move of all) { const done = play(night, move); if (!done) return null; night = done.night; }
        return night;
    }
    return { NIGHT, FIRST, isFull, PLANTS, RABBITS, GROWS, WORTH, SHAPES, WISHES, PLACES, WIDE, LENGTH, BAG, canRewind, begin, play, hint, beam, again, split, near, group, chance };
}
