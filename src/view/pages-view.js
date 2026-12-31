// What the Almanac, the Night sky and the page of one moon show, made from the answers of the server. Pure: no page, no
// clock, no chance. The pages bind native parts to these values and nothing else.
import { moonEngine } from '../engine/moon.js';
import { miniMoon, silhouette, uri, dataUri } from '../art/art.js';
import {
    ALMANAC, TO_FIND, ALMANAC_PAGE, foundText, grownText, EMPTY, GUEST_BOOK, SHAPES, num, placeText, placeLine, nameOf, notesText, sunriseText,
} from '../words/words.js';
import { moonView } from './moon-view.js';

const E = moonEngine();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86400000;

// ---- small helpers ----

const big = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** '2026-12-24' becomes '24 December 2026'. */
export function dayText(day) {
    const [y, m, d] = String(day || '').split('-').map(Number);
    return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : '';
}
/** A picture in a square box. `side` is a css length. */
export const squareCss = (address, side) => `p{margin:0;width:${side};height:${side};font-size:0;background:url("${address}") center/contain no-repeat;image-rendering:pixelated}`;
const pictures = {};
const picOf = (name) => pictures[name] || (pictures[name] = uri(name));
const moonPic = (cells, size) => dataUri(miniMoon(cells, { size }));
const NO_CELLS = E.SHAPES.full.join('').split('').map((c) => (c === '#' ? '' : null));

// ---- the night sky ----

export const SKY_TABS = ['tonight', 'all', 'mine'];
export const PAGE_SIZE = 24;
const points = (n) => `${num(n)} points`;

/** One moon in the sky. `place` is its place in a list sorted by points, or 0. */
export function skyCard(card, place) {
    const grower = card.mine ? 'You' : card.grower;
    const where = place ? `${place}. ` : '';
    return {
        sys_id: card.sys_id, name: card.name, grower: card.grower, growerText: grower, mine: Boolean(card.mine),
        points: `${where}${points(card.score)}`, day: dayText(card.day),
        css: squareCss(moonPic(card.cells, 160), 'var(--moon,160px)'),
        label: `${card.name}, grown by ${grower}, ${points(card.score)}. Open this moon.`,
    };
}

/** The picture over an empty sky: a bare moon with one rabbit asleep on it. */
let lonely = '';
const lonelyMoon = () => lonely || (lonely = moonPic(NO_CELLS.map((c, i) => (i === 15 ? 'burrow' : c)), 240));

/** status: loading, failed or the answer of the server. */
export function skyView(tab, status, data) {
    const moons = status === 'ready' ? data.moons.map((card, i) => skyCard(card, tab === 'mine' ? 0 : data.page * data.limit + i + 1)) : [];
    const state = status === 'ready' && !data.of ? 'empty' : status;
    const words = state === 'empty' ? EMPTY[tab] : state === 'failed' ? EMPTY.failed : null;
    return {
        state, moons, total: status === 'ready' ? data.of : 0, paged: status === 'ready' && data.of > data.limit,
        count: status === 'ready' && data.of ? `${num(data.of)} ${data.of === 1 ? 'moon' : 'moons'}${tab === 'tonight' ? ' tonight' : ''}` : '',
        empty: words ? { title: words.title, words: words.words, button: words.button || ' ', picture: lonelyMoon() } : { title: ' ', words: ' ', button: ' ', picture: lonelyMoon() },
    };
}

// ---- the calendar of nights ----

const WEEKS = 16;
const keyOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const msOf = (day) => Date.parse(`${day}T00:00:00Z`);
/** One square for each day of the last 16 weeks, a column for each week, Monday on top. Brighter means more nights. */
export function calendar(history, today) {
    const nights = {};
    history.forEach((one) => { nights[one.day] = (nights[one.day] || 0) + 1; });
    const end = Math.max(msOf(today), ...history.map((one) => msOf(one.day)));
    const weekday = (new Date(end).getUTCDay() + 6) % 7;
    const start = end - ((WEEKS - 1) * 7 + weekday) * DAY;
    const color = ['#1E1E1E', '#1D44B8', '#7FA0FF', '#EDEDED'];
    let squares = '';
    let days = 0;
    for (let ms = start, i = 0; ms <= end; ms += DAY, i += 1) {
        const n = nights[keyOf(ms)] || 0;
        if (n) days += 1;
        squares += `<path fill="${color[Math.min(n, 3)]}" d="M${Math.floor(i / 7) * 20} ${(i % 7) * 20}h16v16h-16z"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WEEKS * 20 - 4} 136" shape-rendering="crispEdges">${squares}</svg>`;
    const text = `You grew a moon on ${days} of the last ${(WEEKS - 1) * 7 + weekday + 1} days.`;
    return { css: `p{margin:0;width:100%;max-width:${WEEKS * 20 - 4}px;aspect-ratio:${WEEKS * 20 - 4}/136;font-size:0;background:url("${dataUri(svg)}") 0 0/100% 100% no-repeat}`, text };
}

/** The numbers of the player under Mine. `me` is the answer of GET me, or null while it is not there. */
export function mineView(me, today) {
    const found = (me && me.found) || {};
    const grown = TO_FIND.filter((name) => found[name]).map((name) => ({ name, count: found[name].count }));
    const most = Math.max(1, ...grown.map((one) => one.count));
    const nights = me ? me.nights : 0;
    return {
        has: nights > 0,
        nights: num(nights),
        best: me && me.best ? num(me.best.score) : '0',
        bestName: me && me.best ? me.best.name : '',
        bestId: me && me.best ? me.best.sys_id : '',
        found: `${grown.length} of ${TO_FIND.length}`,
        calendar: calendar((me && me.history) || [], today),
        grown: grown.map(({ name, count }) => ({ name, label: `${num(count)} ${nameOf(name, count)}`, css: squareCss(picOf(name), '32px'),
            // A square root, or the sprouts would make every other bar too short to see.
            value: Math.round(Math.sqrt(count / most) * 100) })),
    };
}

// ---- the almanac ----

const darkPics = {};
const darkOf = (name) => darkPics[name] || (darkPics[name] = dataUri(silhouette(name)));
const TREES = { plants: E.PLANTS, rabbits: E.RABBITS, sky: ['moonbeam'] };

const entry = (name, found, chosen) => {
    const has = Boolean(found[name]);
    const title = has ? ALMANAC[name].title : ALMANAC_PAGE.hidden.title;
    return {
        name, title, css: squareCss(has ? picOf(name) : darkOf(name), 'var(--thing,64px)'),
        label: has ? `${title}. Show it.` : 'Not found yet. Show it.',
        mark: chosen === name ? 'Selected' : ' ',
    };
};
/** The thing that the big panel shows. Without a choice it is the newest of the plants that was found, or the sprout. */
export const firstChoice = (found) => TO_FIND.filter((name) => found[name] && E.PLANTS.includes(name)).pop() || 'sprout';

export function almanacView(status, found = {}, chosen = '') {
    const name = chosen || firstChoice(found);
    const has = Boolean(found[name]);
    const n = TO_FIND.filter((one) => found[one]).length;
    const tree = (names) => names.map((one) => entry(one, found, name));
    return {
        state: status,
        count: foundText(n), found: n, of: TO_FIND.length, all: n === TO_FIND.length,
        plants: tree(TREES.plants), rabbits: tree(TREES.rabbits), sky: tree(TREES.sky),
        detail: {
            title: has ? ALMANAC[name].title : ALMANAC_PAGE.hidden.title,
            css: squareCss(has ? picOf(name) : darkOf(name), '160px'),
            how: has ? ALMANAC[name].how : ALMANAC_PAGE.hidden.words,
            first: has ? `First grown on ${dayText(found[name].first)}.` : '',
            grown: has ? grownText(name, found[name].count) : '',
            funny: has ? ALMANAC[name].funny : '',
        },
    };
}

// ---- one moon ----

/** The moves that change what stands on the moon. A pocket move shows nothing, so the film leaves it out. */
export function framesOf(card) {
    const moves = E.split(String((card && card.moves) || ''));
    return moves.map((move, i) => ({ move, upTo: i + 1 })).filter((one) => one.move !== 'P');
}
export const canWatch = (card) => Boolean(card && !card.hidden && card.same_rules && card.moves);

/** The night after `count` frames, and what happened in the last of them. */
function nightAt(card, count) {
    const frames = framesOf(card);
    const moves = E.split(card.moves);
    let night = E.begin({ seed: card.seed, shape: card.shape, first: card.first });
    let story = [];
    let before = null;
    const upTo = count ? frames[count - 1].upTo : 0;
    for (let i = 0; i < upTo; i += 1) {
        const done = E.play(night, moves[i]);
        if (!done) break;
        before = night.cells;
        night = done.night;
        story = done.story;
    }
    return { night, story, before };
}

const article = (name) => `A ${nameOf(name)}`;
/** A few words for the move that the film shows. */
function happened(story) {
    const grown = story.filter((one) => one.kind === 'grow');
    if (grown.length) {
        const last = grown[grown.length - 1];
        const sum = grown.reduce((all, one) => all + one.points, 0);
        return `${article(last.next)}, +${num(sum)}${grown.length > 1 ? `, in ${grown.length} steps` : ''}.`;
    }
    const kinds = story.map((one) => one.kind);
    if (kinds.includes('meteor')) return 'A meteor.';
    if (kinds.includes('back')) return 'One move back.';
    if (kinds.includes('sleep')) return 'A rabbit falls asleep.';
    const put = story.find((one) => one.kind === 'put');
    if (put) return `${article(put.what)}.`;
    return 'The night ends.';
}

/** The board: what moonView makes, with no press. */
function boardOf(night, story, before, beat) {
    const view = moonView({ ...night, over: night.over || 'watch' }, story, { before, beat });
    return {
        cells: view.cells.map((c) => ({ i: c.i, css: c.css, text: c.text, name: c.isGround ? c.name : '' })),
        disc: view.disc.css, sky: view.sky.css,
    };
}

/** The finished moon as it was saved, under a night sky. */
export function stillBoard(card) {
    const cells = (card && card.cells && card.cells.length === 36) ? card.cells : NO_CELLS;
    const night = { ...E.begin({ seed: (card && card.seed) || 1, shape: (card && card.shape) || 'full' }), cells: cells.slice() };
    // A full moon of a first night has the shape full, and the cells say where the ground is.
    return boardOf(night, [], null, 0);
}

/** Frame `count` of the film. `moving` makes the things move as in the game. `beat` must go up with every picture. */
export function filmBoard(card, count, moving, beat) {
    const frames = framesOf(card);
    const { night, story, before } = nightAt(card, count);
    const left = night.length - night.turn;
    return {
        ...boardOf(night, story, moving ? before : null, beat),
        caption: count ? `Step ${count} of ${frames.length}. ${happened(story)}` : 'The moon before the first step.',
        sunrise: count < frames.length ? sunriseText(left) : ' ',
        score: `${num(night.score)} points`,
        progress: frames.length ? count / frames.length : 1,
    };
}

/** Six places in the night to jump to. The part that shows them is the Stepper. */
export function scrubber(card, count) {
    const all = framesOf(card).length;
    const marks = [0, 1, 2, 3, 4, 5].map((k) => Math.round((all * k) / 5));
    const near = marks.reduce((best, mark, k) => (mark <= count ? k : best), 0);
    return {
        items: marks.map((mark, k) => ({ id: String(mark), label: k === 0 ? 'Start' : k === 5 ? 'End' : `Step ${mark}`,
            progress: mark < count || (mark === count && k === 5) ? 'done' : mark === count ? 'partial' : 'none' })),
        selected: String(marks[near]),
    };
}

/** The first time each thing grew in this night, in order: the film can jump there. */
export function milestones(card) {
    if (!canWatch(card)) return [];
    const frames = framesOf(card);
    const moves = E.split(card.moves);
    let night = E.begin({ seed: card.seed, shape: card.shape, first: card.first });
    const seen = {};
    const out = [];
    let count = 0;
    for (let i = 0; i < moves.length; i += 1) {
        const done = E.play(night, moves[i]);
        if (!done) break;
        night = done.night;
        if (moves[i] !== 'P') count += 1;
        done.story.filter((one) => one.kind === 'grow').forEach((one) => {
            if (seen[one.next] || one.next === 'flower' || one.next === 'bush') return;
            seen[one.next] = true;
            out.push({ at: count, label: `Step ${count} of ${frames.length}: the first ${nameOf(one.next)}` });
        });
    }
    return out;
}

export const noteCard = (note) => ({ sys_id: note.sys_id, author: note.author, head: `${note.mine ? 'You' : note.author}, ${dayText(note.day)}`, text: note.text });
export const notesView = (notes, count) => ({ notes: notes.map(noteCard), notesTitle: count ? `${GUEST_BOOK.title}: ${notesText(count)}` : GUEST_BOOK.title, noNotes: !count });

const HIDDEN = "This is tonight's moon, grown by somebody else. The film opens at midnight in Denver, so that nobody can copy it.";
const OLD_RULES = 'The rules of the game have changed since this night, so there is no film of it.';

/** All of the page of one moon, before anybody presses anything. `card` is the answer of the moon broker, or null. */
export function moonPageView(status, card) {
    if (status !== 'ready') {
        const words = status === 'missing' ? EMPTY.moon : status === 'failed' ? EMPTY.failed : EMPTY.loading;
        return {
            state: status, title: ' ', grower: '', growerName: '', points: '', place: '', placeLine: '', ended: '', night: '', why: '', canWatch: false,
            grown: [], board: stillBoard(null), ...notesView([], 0),
            empty: { title: words.title, words: words.words, button: words.button || ' ', hasButton: Boolean(words.button), picture: lonelyMoon() },
            milestones: [], scrub: { items: [], selected: '0' },
        };
    }
    const shape = SHAPES[card.shape] ? SHAPES[card.shape].label : '';
    return {
        state: 'ready', title: card.name,
        grower: card.mine ? 'Grown by you' : `Grown by ${card.grower}`, growerName: card.grower,
        points: `${num(card.score)} points`, place: placeText(card.rank, card.of), placeLine: placeLine(card.rank, card.of),
        ended: card.ended === 'sunrise' ? 'Saw the sunrise' : 'Ended before sunrise',
        night: `${shape}, ${card.turns} moves, ${dayText(card.day)}${card.night_key ? ", tonight's moon of that day" : ''}`,
        why: card.hidden ? HIDDEN : !card.same_rules ? OLD_RULES : '',
        canWatch: canWatch(card),
        grown: TO_FIND.filter((name) => card.grown[name] && name !== 'moonbeam' && name !== 'sprout')
            .map((name) => ({ name, label: `${num(card.grown[name])} ${nameOf(name, card.grown[name])}`, css: squareCss(picOf(name), '32px') })),
        board: stillBoard(card),
        milestones: milestones(card), scrub: canWatch(card) ? scrubber(card, framesOf(card).length) : { items: [], selected: '0' },
        ...notesView(card.notes, card.notes_count),
        empty: { title: ' ', words: ' ', button: ' ', hasButton: false, picture: lonelyMoon() },
    };
}
