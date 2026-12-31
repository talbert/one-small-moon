// The control of the play page: what happens after each press, timer and answer of the server.
//   const control = moonControl(api, helpers);   control.press(place);
// Each client script of the page makes it new and calls one function. All that must last is in the page state.
// Three rules keep it right:
//   - A timer or an answer never reads api.state, which is old by then. Every change goes through change(), which gets the state of now.
//   - change() only works out the next state. What goes out of the page (sound, a save, a preference) waits in later() until it is done.
//   - Chance and the clock are read before change(), because the platform may run a change twice.
import { moonEngine } from '../../engine/moon.js';
import { moonView } from '../../view/moon-view.js';
import { SAVE, goalText } from '../../words/words.js';
import { tones, timesOf } from '../../sound/sound.js';

const E = moonEngine();
const SCOPE = 'x_906694_smallmoon';
export const PREF = { night: `${SCOPE}.night`, settings: `${SCOPE}.settings`, seen: `${SCOPE}.seen` };
const NO_MOTION = 'glide.polaris.animation_disabled'; // the switch of the platform against movement

const WAIT_MS = 3000; // so long the page waits for the saved night. Then a night begins, and nothing is written over yet.
const GIVE_UP_MS = 15000; // so often the page reads again while it does not know the saved night. It writes nothing until then.
const IDLE_MS = 60000; // after this time with no press the saved night is read again, before the press counts
const CHECK_MS = 4000; // no answer to that read in this time: play goes on, and nothing is written
const PREF_MS = 1500; // at most one write of the preferences in this time
const ANSWER_MS = 10000; // no answer to a save in this time counts as a failed save
const DOUBLE_MS = 250; // the same place again in this time is a double click: one press
const SOUND_MS = 20; // the picture goes first, because a long sound takes some ms to make
const BURST_MS = 3000; // a burst is taken off the page after this time
const EARLY_MOVES = 10; // a saved night that arrives late replaces a new night with fewer moves than this
const MOST_SEED = 2147483645;
const WHOLE = { put: 1, grow: 1, sleep: 1, wish: 1, over: 1 };

// ---- the view ----

const EMPTY_RESULT = {
    shown: false, title: '', name: '', grew: '', stands: '', total: '', grewLabel: '', standsLabel: '', totalLabel: '', place: '', placeLine: '',
    best: '', bestLabel: '', bestName: '', bestCss: 'p{margin:0}', saveText: '', canSaveAgain: false, saveAgain: '', again: '', sky: '', tonight: '',
    css: { grew: 'p{margin:0}', stands: 'p{margin:0}', total: 'p{margin:0}' },
};
const dim = (css, off) => (off ? css.replace('p{', 'p{opacity:.35;') : css);
const same = (a, b) => a && a.css === b.css && a.name === b.name && a.disabled === b.disabled;

/** What moonView says, plus what only the native page needs. Cells that did not change stay the same objects. */
function paint(v, last, g) {
    const tool = (one) => ({ ...one, css: dim(one.css, one.disabled), off: Boolean(one.disabled) });
    const { tones: story, burst, ...rest } = v;
    return {
        ...rest,
        cells: v.cells.map((cell, i) => (same(last?.cells[i], cell) ? last.cells[i] : cell)),
        pocket: tool(v.pocket), meteor: tool(v.meteor), rewind: tool(v.rewind),
        result: v.result ? { ...v.result, shown: true } : EMPTY_RESULT,
        score: { ...v.score, goal: goalOf(g) === undefined ? '' : v.score.goal },
    };
}

/** The moon to beat: undefined while the server has not said, null when no moon is above. */
function goalOf(g) {
    const { score } = g.night;
    if (g.key && g.tonight?.key === g.key) {
        const over = g.tonight.best.filter((one) => !one.mine && one.score > score).sort((a, b) => a.score - b.score)[0];
        if (over) return { name: `${over.grower}'s ${over.name}`, score: over.score };
        const mine = g.tonight.mine?.score ?? 0;
        return mine > score ? { mine: true, score: mine } : null;
    }
    if (!g.goals) return g.memory.best > score ? { mine: true, score: g.memory.best } : undefined;
    const best = g.memory.best > score ? { mine: true, score: g.memory.best } : null;
    const all = [...g.goals.filter((one) => one.score > score), ...(best ? [best] : [])];
    return all.sort((a, b) => a.score - b.score)[0] ?? null;
}

const moreOf = (g, more) => ({
    beat: g.beat, mode: g.mode, found: g.memory.found, taught: g.memory.taught, said: g.memory.said, finished: g.memory.finished,
    settings: { sound: g.settings.sound, calm: g.settings.calm || g.still, hints: g.settings.hints }, goal: goalOf(g) || null,
    save: g.save.status, saveText: g.save.message, saved: g.save.data, ...more,
});
/** The view of the game of now. `story` [] and no `before`: nothing moves. */
const view = (g, story = [], more = {}) => paint(moonView(g.night, story, moreOf(g, more)), g.view, g);
/** The result and the goal only, so the movement of the last move goes on. */
function patched(g) {
    const v = view(g, g.story, {});
    return { ...g, view: { ...g.view, result: v.result, score: { ...g.view.score, goal: v.score.goal } } };
}

/** The state before anything is known: the moon with no thing on it. The first value of the page row, so no chance, no clock. */
export function blank() {
    const g = {
        stage: 'waiting', // 'waiting' for the saved night, then 'playing'
        night: null, story: [], beat: 0, mode: 'play', key: '', // key: the night of tonight's moon, or ''
        shape: 'full', // the shape of the last moon of the player's own
        settings: { sound: true, calm: false, hints: true }, touched: false, still: false,
        memory: { found: [], taught: [], said: [], finished: 0, best: 0 },
        left: [], // finished nights that are not in the sky yet, while the player grows another one
        save: { status: '', data: null, message: '' }, // of the night on the board
        sending: null, rounds: 0, // { round, body }: the one save that is under way
        read: false, watching: true, blind: false, // read: the preferences were here once. blind: the night began before anybody knew the player
        checking: 0, reads: 0, held: null, active: 0, // held: the press that waits while the saved night is read again
        goals: null, tonight: null, want: '', asks: false, pick: null,
        hush: true, // the Audio player is muted until the first press
        pressed: { i: -1, at: 0 },
        known: false, // the saved preferences are here
        pref: { at: 0, waiting: false, night: '', seen: '', settings: '' },
        view: null,
    };
    const start = moonView(E.begin({ seed: 1, first: true }), [], {});
    const quiet = 'p{margin:0;width:var(--u,72px);height:var(--u,72px);font-size:0}';
    const none = { shown: false, css: 'p{margin:0}', off: true, name: '', title: '', label: '', tip: '', disabled: true, pressed: false, count: 0, empty: true };
    g.view = {
        ...paint(start, null, { ...g, night: E.begin({ seed: 1, first: true }) }),
        cells: start.cells.map((cell) => ({ i: cell.i, isGround: cell.isGround, disabled: true, css: quiet, text: '\u00a0', name: '' })),
        sunrise: { shown: false, text: '', left: 0, progress: 0 }, line: { key: '', text: '', taught: '' },
        hand: { name: '', label: '', title: '', css: 'p{margin:0}', wants: '', isNew: false, newText: '' }, next: { name: '', label: '', title: '', css: 'p{margin:0}' },
        pocket: none, meteor: none, rewind: none, wish: { shown: false, title: '', text: '', value: 0, max: 1, gift: '', progress: '' },
        score: { shown: false, value: 0, text: '', css: 'p{margin:0}', goal: '' }, links: { change: false, settings: true },
        result: EMPTY_RESULT,
    };
    return g;
}

// ---- the saved preferences ----

const parse = (text) => { try { return JSON.parse(text) || null; } catch (e) { return null; } };
const union = (a, b) => [...a, ...(b || []).filter((x) => !a.includes(x))];
const nightText = (g) => JSON.stringify({ seed: g.night.seed, shape: g.night.shape, first: g.night.first, moves: g.night.moves, night_key: g.key });
const seenText = (g) => JSON.stringify({ found: g.memory.found, taught: g.memory.taught, finished: g.memory.finished, best: g.memory.best, left: g.left });
const settingsText = (g) => JSON.stringify(g.settings);
const bodyOf = (g) => ({ seed: g.night.seed, shape: g.night.shape, first: g.night.first, moves: g.night.moves, night_key: g.key });

/** The saved night as an engine state, or null when there is none or it cannot be played again. */
function savedNight(text) {
    const s = parse(text);
    if (!s || typeof s.moves !== 'string' || !Number.isFinite(s.seed)) return null;
    const night = E.again({ seed: s.seed, shape: s.shape, first: s.first === true, moves: s.moves });
    return night && { night, key: typeof s.night_key === 'string' ? s.night_key : '' };
}

// ---- the control ----

export function moonControl(api, helpers) {
    function change(work) {
        const now = Date.now();
        let jobs = null;
        api.setState('game', ({ currentValue }) => {
            const mine = [];
            let next = currentValue;
            try {
                next = work(currentValue, (act, ms = 0) => mine.push([act, ms]), now);
                jobs = mine;
            } catch (error) {
                console.error(error); // the board stays as it was, and the next press works
                jobs = [];
            }
            return next;
        });
        after(() => jobs, () => jobs.forEach(([act, ms]) => (ms ? helpers.timing.setTimeout(act, ms) : act())));
    }
    /** Does something as soon as an update has run: now, or a moment later when the platform lets it wait. */
    function after(ran, act, tries = 50) {
        if (ran()) act();
        else if (tries) helpers.timing.setTimeout(() => after(ran, act, tries - 1), 5);
    }
    const speak = (message) => message && api.emit('SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED', { message, type: 'polite', replaceContent: false, triggers: '' });

    // ---- preferences: at most one write in 1.5 s, and at once when the page is left ----

    const WRITES = [['night', 'save_night', nightText], ['seen', 'save_seen', seenText], ['settings', 'save_settings', settingsText]];
    /** Writes what changed. Before the saved ones are here, nothing is written over them. */
    function write(g, later, now) {
        if (!g.known || g.checking || !g.night) return g;
        const pref = { ...g.pref, at: now };
        let any = false;
        for (const [name, resource, textOf] of WRITES) {
            const value = textOf(g);
            if (value === g.pref[name]) continue;
            pref[name] = value;
            any = true;
            later(() => api.data[resource].execute({ name: PREF[name], value }));
        }
        return any ? { ...g, pref } : g;
    }
    function keep(g, later, now) {
        const wait = g.pref.at + PREF_MS - now;
        if (wait <= 0) return write(g, later, now);
        if (g.pref.waiting) return g;
        later(() => change((h, more, at) => write({ ...h, pref: { ...h.pref, waiting: false } }, more, at)), wait);
        return { ...g, pref: { ...g.pref, waiting: true } };
    }

    // ---- saving a finished night ----

    const isCurrent = (g, body) => Boolean(g.night?.over) && body.moves === g.night.moves && body.seed === g.night.seed;
    /** One save at a time. The night on the board shows how it goes, an older night goes up without a word. */
    function send(g, later, body) {
        const round = g.rounds + 1;
        later(() => api.data.save_moon.execute({ ...body, round }));
        later(() => change((h, more, at) => (h.sending?.round === round ? answered(h, null, more, at) : h)), ANSWER_MS);
        const next = { ...g, rounds: round, sending: { round, body } };
        return isCurrent(g, body) ? { ...next, save: { status: 'saving', data: null, message: '' } } : next;
    }
    /** The answer to a save, or null when none came. */
    function answered(g, answer, later, now) {
        const { body } = g.sending;
        const mine = isCurrent(g, body);
        const ok = Boolean(answer?.ok);
        const status = ok ? 'saved' : !answer || answer.code === 'save_failed' ? 'failed' : 'refused';
        let next = { ...g, sending: null };
        const data = ok ? answer.data : null;
        const sameNight = (one) => one.moves === body.moves && one.seed === body.seed;
        if (ok || status === 'refused') next.left = g.left.filter((one) => !sameNight(one));
        if (ok) {
            next.memory = { ...g.memory, best: Math.max(g.memory.best, data.my_best ?? data.score ?? 0) };
            later(() => { api.data.me.refresh(); api.data.tonight.refresh(); });
        }
        if (mine) {
            const shown = data?.night && body.night_key ? { ...data, rank: data.night.rank, of: data.night.of } : data;
            next.save = { status, data: shown, message: status === 'refused' ? answer.message || '' : '' };
            next = patched(next);
            speak(next.view.result.saveText);
        } else if (status === 'refused') {
            // An older night that the sky will never take: the player hears why, and it is dropped.
            const text = `${SAVE.earlier} ${answer.message || ''}`.trim();
            next.view = { ...next.view, line: { key: 'dropped', text, taught: '' } };
            speak(text);
        }
        // An older night waits still: it goes now, when the sky answers.
        if (ok && next.left.length) next = send(next, later, next.left[0]);
        return keep(next, later, now);
    }

    // ---- sound and bursts ----

    function play(g, story, later, found) {
        if (!g.settings.sound) return;
        const beat = g.beat;
        later(() => {
            const source = tones(story, { sound: true, found }, beat);
            if (source) api.setState('sound', () => source);
        }, SOUND_MS);
    }
    /** The part Animation plays once when it comes into the page. So the list is emptied first and filled again. */
    function burst(g, v, story, later) {
        if (g.settings.calm || g.still) return;
        const times = timesOf(story);
        const find = (kind) => story.findIndex((one) => one.kind === kind);
        const over = find('over'), wish = find('wish');
        const news = v.burst;
        const [name, at, delay] = over >= 0 && story[over].why === 'sunrise' ? ['sunrise', 14, times[over]]
            : news ? [news.name === 'rocket' ? 'rocket' : 'discover', news.at, times[story.map((one) => one.kind === 'grow' && one.at === news.at).lastIndexOf(true)] ?? 0]
                : wish >= 0 ? ['wish', 14, times[wish]] : [];
        if (!name) return;
        const beat = g.beat;
        const src = `/api/${SCOPE}/moon/animations/${name}`;
        const list = Array.from({ length: at + 1 }, (_, i) => ({ on: i === at, src: i === at ? src : '', key: `${beat}-${i}` }));
        later(() => api.setState('burst', () => []));
        later(() => api.setState('burst', () => list), Math.max(20, delay));
        later(() => api.setState('burst', ({ currentValue }) => (currentValue[at]?.key === `${beat}-${at}` ? [] : currentValue)), delay + BURST_MS);
    }

    // ---- moons ----

    /** A new night, or a saved one. */
    function begin(g, { night, key = '' }, later, now, { resumed = false } = {}) {
        let next = { ...g, stage: 'playing', night, key, story: [], beat: g.beat + 1, mode: 'play', asks: false, pick: null, want: '',
            shape: !key && !night.first ? night.shape : g.shape, pressed: { i: -1, at: 0 }, save: { status: '', data: null, message: '' }, blind: false, active: now };
        next = { ...next, view: view(next, [], resumed && night.moves ? { note: 'resume' } : {}) };
        next = remember(next, next.view.line);
        speak(next.view.line.text);
        if (next.night.over) next = patched(send(next, later, bodyOf(next)));
        next = { ...next, asks: running(next) };
        later(() => api.setState('burst', () => []));
        return keep(next, later, now);
    }
    function remember(g, line) {
        const { taught, said } = g.memory;
        return { ...g, memory: { ...g.memory, taught: line.taught && !taught.includes(line.taught) ? [...taught, line.taught] : taught,
            said: line.text ? [...said, line.text].slice(-40) : said } };
    }
    /** A night that is finished and not in the sky yet is kept, when the player goes on. */
    function setAside(g) {
        if (!g.night?.over || g.save.status === 'saved' || g.save.status === 'refused') return g;
        const body = bodyOf(g);
        return g.left.some((one) => one.seed === body.seed && one.moves === body.moves) ? g : { ...g, left: [...g.left, body].slice(-5) };
    }
    const newNight = (g, seed, later, now, shape = g.shape) => begin(setAside(g), { night: E.begin({ seed, shape, first: false }) }, later, now);
    const chance = () => 1 + Math.floor(Math.random() * MOST_SEED);

    /** Has the server or the preferences said anything about this player? */
    const knows = (g) => g.read || g.goals !== null;
    /** A night for a page with no saved one. A first night only for a player who is known never to have finished one. */
    function fresh(g, seed, later, now) {
        const next = begin(g, { night: E.begin({ seed, shape: 'full', first: knows(g) && !g.memory.finished }) }, later, now);
        return { ...next, blind: !knows(g) };
    }

    /** Starts the moon that was chosen: a shape, or 'tonight'. */
    function open(g, what, seed, later, now) {
        if (what !== 'tonight') return newNight({ ...g, shape: what }, seed, later, now, what);
        const t = g.tonight;
        if (!t || now - t.at > t.ms) {
            later(() => api.data.tonight.refresh());
            return { ...g, want: 'tonight', asks: false, pick: null };
        }
        const night = E.begin({ seed: t.seed, shape: t.shape, first: false });
        return begin(setAside(g), { night, key: t.key }, later, now);
    }
    /** True when a night has moves and is not over: leaving it asks first. */
    const running = (g) => Boolean(g.night && !g.night.over && g.night.moves.length);

    // ---- moves ----

    /** The view once more, for the same moment: a mode, or a line of the page. */
    function redraw(g, later, { note = '', nope = null, story = [] } = {}) {
        const next = { ...g, beat: g.beat + 1, hush: false };
        next.view = view(next, [], { note, nope, ...(note ? {} : { line: g.view.line }) });
        if (note) speak(next.view.line.text);
        if (story.length) play(next, story, later, g.memory.found);
        return next;
    }

    /** One move. Gives null when the engine says no. */
    function moved(g, code, later, now) {
        const done = E.play(g.night, code);
        if (!done) return null;
        const { night, story } = done;
        const before = g.night.cells;
        const found = g.memory.found;
        let next = { ...g, night, story: night.over ? story : [], beat: g.beat + 1, mode: 'play', hush: false, want: '' };
        if (night.over) {
            next.memory = { ...next.memory, finished: next.memory.finished + 1 };
            next.save = { status: 'saving', data: null, message: '' };
        }
        const made = moonView(night, story, moreOf(next, { before }));
        next.view = paint(made, g.view, next);
        next.asks = running(next);
        const grown = story.filter((one) => one.kind === 'grow').map((one) => one.next);
        next.memory = { ...next.memory, found: union(next.memory.found, grown) };
        next = remember(next, next.view.line);
        if (night.over) next.memory = { ...next.memory, best: Math.max(next.memory.best, night.score) };
        speak(next.view.line.text);
        play(next, story, later, found);
        burst(next, made, story, later);
        if (night.over) next = send(next, later, bodyOf(next));
        return keep(next, later, now);
    }
    const inPlay = (work) => change((g, later, now) => (g.stage === 'playing' ? work(g, later, now) : g));

    // ---- what arrives ----

    /** `got`: { prefs: list or null, failed, me: answer, tonight: answer }. Each may be missing: it arrives by itself. */
    function arrived(g, got, dice, later, now) {
        let next = g;
        const { me, tonight, prefs, failed } = got;
        if (me?.ok && me.data) {
            const { nights = 0, best, found = {}, goals = [] } = me.data;
            next = { ...next, goals, memory: { ...next.memory, finished: Math.max(next.memory.finished, nights), best: Math.max(next.memory.best, best?.score ?? 0),
                found: union(next.memory.found, Object.keys(found)) } };
        }
        if (tonight?.ok && tonight.data) {
            const t = tonight.data;
            next = { ...next, tonight: { key: t.key, seed: t.seed, shape: t.shape, best: t.best || [], mine: t.mine, ms: t.ms_left, at: now } };
            if (next.want === 'tonight') return open({ ...next, want: '' }, 'tonight', dice.seed, later, now);
        } else if (tonight && next.want === 'tonight') {
            next = { ...next, want: '' };
        }
        if (!next.known || next.checking) {
            if (prefs) next = withPrefs(next, prefs, dice, later, now);
            else if (failed) next = unread(next, dice, later, now);
        }
        if (next.stage === 'playing' && !next.night.moves) {
            // A returning player whose answer about the nights came after the first night began, and before any press.
            if (next.night.first && next.memory.finished > 0) next = newNight(next, dice.seed, later, now);
            // Nobody knew the player when this night began, and now it is clear that this is a first one.
            else if (next.blind && knows(next) && !next.memory.finished) next = fresh(next, dice.seed, later, now);
        }
        if (next !== g && next.stage === 'playing' && next.view === g.view) {
            next = patched(next);
            next.view = { ...next.view, links: { ...next.view.links, change: next.memory.finished > 0 } };
        }
        return next;
    }

    /** The saved preferences are here: at the start, late, or read again. */
    function withPrefs(g, list, dice, later, now) {
        const value = (name) => list.find((one) => one?.name === name)?.value || '';
        const seen = parse(value(PREF.seen)) || {};
        const theirs = parse(value(PREF.settings)) || {};
        const memory = { ...g.memory, found: union(g.memory.found, seen.found), taught: union(g.memory.taught, seen.taught),
            finished: Math.max(g.memory.finished, seen.finished || 0), best: Math.max(g.memory.best, seen.best || 0) };
        // What this page has changed and not written yet stays.
        const own = g.read ? !value(PREF.settings) || settingsText(g) !== g.pref.settings : g.touched;
        const text = value(PREF.night);
        let next = { ...g, known: true, read: true, memory, left: union(g.left, Array.isArray(seen.left) ? seen.left : []), still: value(NO_MOTION) === 'true',
            settings: own ? g.settings : { sound: theirs.sound !== false, calm: theirs.calm === true, hints: theirs.hints !== false },
            pref: { ...g.pref, night: text, seen: value(PREF.seen), settings: value(PREF.settings) } };
        const saved = savedNight(text);
        let loaded = false;
        if (next.stage === 'waiting') {
            next = saved ? begin(next, saved, later, now, { resumed: true }) : fresh(next, dice.seed, later, now);
        } else if (saved && (!g.read || text !== g.pref.night)) {
            const here = g.night, there = saved.night;
            const sameStart = there.seed === here.seed && there.shape === here.shape && there.first === here.first;
            // A saved night that is a part of this one is older: a write that did not arrive.
            if (!(sameStart && here.moves.startsWith(there.moves))) {
                const further = there.moves.length > here.moves.length;
                if (!g.read) loaded = !there.over && (here.moves.length < EARLY_MOVES || further);
                // Read again: another computer has played. If this page has played too, the longer night stays.
                else loaded = further || (sameStart && there.moves.startsWith(here.moves)) || nightText(g) === g.pref.night;
                if (loaded) next = begin(setAside(next), saved, later, now, { resumed: true });
                // Finished there and not shown here: it must still reach the sky.
                else if (there.over) {
                    const body = { seed: there.seed, shape: there.shape, first: there.first, moves: there.moves, night_key: saved.key };
                    if (!next.left.some((one) => one.seed === body.seed && one.moves === body.moves)) next = { ...next, left: [...next.left, body].slice(-5) };
                }
            }
        }
        next = keep(next, later, now);
        if (next.left.length && !next.sending) next = send(next, later, next.left[0]);
        return next.checking ? release(next, later, now, loaded) : next;
    }

    /** The read failed. Play goes on, nothing is written, and the page reads again. */
    function unread(g, dice, later, now) {
        let next = { ...g, known: false };
        if (next.stage === 'waiting') next = fresh(next, dice.seed, later, now);
        if (!next.watching) {
            next = { ...next, watching: true };
            later(watchRead);
        }
        return next.checking ? release(next, later, now, false) : next;
    }
    function watchRead() {
        helpers.timing.setTimeout(() => change((g, later) => {
            if (g.known) return { ...g, watching: false };
            later(() => api.data.mine.refresh());
            later(watchRead);
            return g;
        }), GIVE_UP_MS);
    }

    /** Reads the saved night again. Presses wait for the answer. */
    function check(g, later) {
        const round = g.reads + 1;
        const dice = { seed: chance() };
        later(() => api.data.mine.refresh());
        later(() => change((h, more, at) => (h.checking === round ? unread(h, dice, more, at) : h)), CHECK_MS);
        return { ...g, checking: round, reads: round };
    }
    /** The read is over. The press that waited counts, if it was made on the night that is still there. */
    function release(g, later, now, replaced) {
        const next = { ...g, checking: 0, held: null, active: now };
        return keep(g.held && !replaced ? ACTS[g.held.kind](next, later, now, g.held) : next, later, now);
    }

    // ---- what a press does ----

    const ACTS = {
        press(g, later, now, { i }) {
            if (g.night.over || g.night.cells[i] === null) return g;
            if (g.pressed.i === i && now - g.pressed.at < DOUBLE_MS) return g;
            const next = { ...g, pressed: { i, at: now } };
            const meteor = next.mode === 'meteor';
            return moved(next, (meteor ? 'M' : '') + E.PLACES[i], later, now)
                ?? redraw(next, later, meteor ? { note: 'pickMeteor' } : { note: 'taken', nope: i, story: [{ kind: 'no' }] });
        },
        tool(g, later, now, { name }) {
            if (g.night.over) return g;
            if (name === 'meteor') {
                if (g.mode === 'meteor') return redraw({ ...g, mode: 'play' }, later);
                return g.night.meteor ? redraw({ ...g, mode: 'meteor' }, later, { note: 'pickMeteor', story: [{ kind: 'pick' }] }) : g;
            }
            if (g.mode === 'meteor') return g;
            if (name === 'pocket') return moved(g, 'P', later, now) ?? redraw(g, later, { note: 'pocketEmpty' });
            return E.canRewind(g.night) ? moved(g, 'U', later, now) ?? g : g;
        },
        again: (g, later, now, { seed }) => (g.night.over ? newNight({ ...g, hush: false }, seed, later, now) : g),
        choose: (g, later, now, { what, seed }) => (running(g) ? { ...g, pick: what } : open({ ...g, hush: false }, what, seed, later, now)),
        leave: (g, later, now, { seed }) => (g.pick ? open({ ...g, hush: false }, g.pick, seed, later, now) : g),
        end: (g, later, now) => (g.night.over ? g : moved(g, 'F', later, now) ?? g),
    };
    /** A press. After a long rest the saved night is read first: another computer may have played it. */
    function act(kind, more = {}) {
        const press = { kind, ...more };
        inPlay((g, later, now) => {
            if (g.checking) return { ...g, held: press };
            if (g.known && now - g.active > IDLE_MS) return check({ ...g, held: press }, later);
            return ACTS[kind]({ ...g, active: now }, later, now, press);
        });
    }

    // ---- what the scripts call ----

    return {
        /** The page has opened. */
        ready(got = {}) {
            const name = () => helpers.screen.updateStatus({ title: 'Play', icon: 'play-outline' });
            name();
            helpers.timing.setTimeout(name, 100);
            const dice = { seed: chance() };
            helpers.timing.setTimeout(() => change((g, later, now) => (g.stage === 'waiting' ? fresh(g, dice.seed, later, now) : g)), WAIT_MS);
            watchRead();
            this.loaded(got);
        },
        loaded(got) {
            const dice = { seed: chance() };
            change((g, later, now) => arrived(g, got, dice, later, now));
        },
        /** A click, or Enter, on one of the 36 places. */
        press(i) { act('press', { i }); },
        /** 'pocket', 'meteor' or 'rewind'. */
        tool(name) { act('tool', { name }); },
        /** Grow another moon: the same shape as the last one of the player's own. */
        again() { act('again', { seed: chance() }); },
        /** A choice of Change moon or Tonight's moon. While a night is running it only keeps the choice: the page asks. */
        choose(what) { act('choose', { what, seed: chance() }); },
        /** Yes, leave this moon. */
        leave() { act('leave', { seed: chance() }); },
        /** See it in the sky. */
        sky() {
            let id = '';
            inPlay((g) => { id = g.save.data?.sys_id || ''; return g; });
            after(() => true, () => api.emit('NAV_ITEM_SELECTED', id ? { route: 'moon', fields: { id }, params: {} } : { route: 'sky', fields: {}, params: {} }));
        },
        /** End this night now. */
        end() { act('end'); },
        /** Save again. */
        save() {
            inPlay((g, later) => (g.night.over && g.save.status === 'failed' ? patched(send(g, later, bodyOf(g))) : g));
        },
        /** save_moon has answered, or it failed: then `answer` is null. */
        saved(answer) {
            change((g, later, now) => (g.sending && (answer?.round === undefined || answer.round === g.sending.round)
                ? answered(g, answer, later, now) : g));
        },
        /** A switch of Settings. */
        setting(name, value) {
            change((g, later, now) => {
                const settings = { ...g.settings, [name]: value ?? !g.settings[name] };
                if (settings[name] === g.settings[name]) return g;
                let next = { ...g, settings, touched: true };
                if (next.stage === 'playing') next = redraw(next, later);
                return keep(next, later, now);
            });
        },
        /** The shell sends `screen` often, so only a real change counts. The page stays alive while the player is away. */
        screen(isActive) {
            const is = Boolean(isActive);
            let was = null;
            api.setState('here', ({ currentValue }) => { was = currentValue; return is; });
            after(() => was !== null, () => {
                if (is === was) return;
                if (is) {
                    api.data.tonight.refresh();
                    api.data.me.refresh();
                    // The night may have gone on at another computer.
                    inPlay((g, later) => {
                        if (g.checking) return g;
                        if (g.known) return check(g, later);
                        later(() => api.data.mine.refresh());
                        return g;
                    });
                    return;
                }
                // He left: what is over must not move again, and the night is written at once.
                inPlay((g, later, now) => write({ ...redraw(g, later, {}), hush: g.hush }, later, now));
                api.setState('burst', () => []);
            });
        },
    };
}
