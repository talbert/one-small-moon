// What the page of one moon does: the film of the night (Watch it grow) and the guest book.
import { moonPageView, filmBoard, scrubber, framesOf, notesView } from '../../view/pages-view.js';
import { GUEST_BOOK } from '../../words/words.js';

const SLOW = 550;
const FAST = 220;
const WAIT = 15000;

// The newest value of a state. `api.state` is old inside a timer, and an update runs at once.
const now = (api, name) => { let value = api.state[name]; api.setState(name, ({ currentValue }) => { value = currentValue; return currentValue; }); return value; };
const put = (api, name, more) => api.setState(name, ({ currentValue }) => ({ ...currentValue, ...more }));

const nameTab = (helpers, title) => {
    const say = () => helpers.screen.updateStatus({ title, icon: 'star-outline' });
    say();
    helpers.timing.setTimeout(say, 100);
};
/** Stops the film. A timer that is under way finds another run number and does nothing. */
function pause(api) {
    const film = now(api, 'film');
    api.setState('film', () => ({ ...film, playing: false, run: film.run + 1, button: film.count && film.count < film.of ? 'Go on' : film.count ? 'Watch again' : 'Watch it grow' }));
}

/** Shows frame `count`. */
function show(api, count, moving) {
    const card = now(api, 'card');
    const film = now(api, 'film');
    const at = Math.max(0, Math.min(film.of, count));
    const beat = film.beat + 1;
    const board = filmBoard(card, at, moving, beat);
    api.setState('film', () => ({ ...film, count: at, beat, scrub: scrubber(card, at) }));
    api.setState('board', () => board);
}

function tick(api, helpers, run) {
    const film = now(api, 'film');
    if (!film.playing || film.run !== run) return;
    show(api, film.count + 1, true);
    if (film.count + 1 >= film.of) { pause(api); return; }
    helpers.timing.setTimeout(() => tick(api, helpers, run), film.fast ? FAST : SLOW);
}

/** The Watch button: start, pause, go on, or once more. */
export function watch(api, helpers) {
    const film = now(api, 'film');
    if (!film.of) return;
    if (film.playing) { pause(api); return; }
    const run = film.run + 1;
    api.setState('film', () => ({ ...film, playing: true, run, button: 'Pause' }));
    if (film.count >= film.of || !film.started) { put(api, 'film', { started: true }); show(api, 0, false); }
    helpers.timing.setTimeout(() => tick(api, helpers, run), 400);
}
export function step(api, by) {
    const film = now(api, 'film');
    if (!film.of) return;
    pause(api);
    put(api, 'film', { started: true });
    show(api, film.count + by, by === 1);
    pause(api); // names the button after the new place
}
export function jump(api, count) {
    if (!(count >= 0)) return;
    pause(api);
    put(api, 'film', { started: true });
    show(api, count, false);
    pause(api);
}
export function scrubbed(api, event) {
    jump(api, Number(event.payload && event.payload.value));
}
export function milestone(api, event) {
    const value = event.context && event.context.item && event.context.item.value;
    if (value) jump(api, value.at);
}
export function faster(api, event) {
    put(api, 'film', { fast: Boolean(event.payload && event.payload.value) });
}

// ---- the page ----

export const NO_FILM = { count: 0, of: 0, playing: false, run: 0, beat: 0, fast: false, started: false, button: 'Watch it grow', scrub: { items: [], selected: '0' } };

/** Forgets the moon on the screen. */
function clear(api, status) {
    pause(api);
    const view = moonPageView(status, null);
    api.setState('card', () => null);
    api.setState('view', () => view);
    api.setState('board', () => view.board);
    put(api, 'film', { ...NO_FILM, run: now(api, 'film').run + 1 });
    api.setState('guest', () => ({ draft: '', say: ' ', busy: false, call: 0 }));
}

export function ready(api, event, helpers) {
    const { name, value } = event.payload || {};
    if (name === 'id') {
        const shown = now(api, 'card');
        if (!shown || shown.sys_id !== value) clear(api, 'loading');
        return;
    }
    if (name === 'screen' && value && !value.isActive) { if (now(api, 'film').playing) pause(api); return; }
    if (name && name !== 'screen') return;
    const card = name ? now(api, 'card') : null;
    nameTab(helpers, card ? card.name : 'A moon');
}
export function answered(api, event, helpers) {
    const out = api.data.moon && api.data.moon.output;
    if (!out) return;
    if (!out.ok) { clear(api, out.code === 'no_moon' ? 'missing' : 'failed'); return; }
    const data = out.data;
    const old = now(api, 'card');
    const view = moonPageView('ready', data);
    api.setState('card', () => data);
    api.setState('view', () => view);
    nameTab(helpers, data.name);
    // A second read of the same moon brings new notes. The film stays where it is.
    if (old && old.sys_id === data.sys_id) return;
    api.setState('board', () => view.board);
    const of = view.canWatch ? framesOf(data).length : 0;
    put(api, 'film', { ...NO_FILM, of, count: of, run: now(api, 'film').run + 1, scrub: view.scrub });
}
export function failed(api) {
    clear(api, 'failed');
}

// ---- the guest book ----

export function typed(api, event) {
    const value = event.payload && event.payload.value;
    if (typeof value === 'string') put(api, 'guest', { draft: value });
}
export function leave(api, helpers) {
    const guest = now(api, 'guest');
    const card = now(api, 'card');
    const words = String(guest.draft || '').trim();
    if (!card || guest.busy) return;
    if (!words) { put(api, 'guest', { say: GUEST_BOOK.blank }); return; }
    const call = guest.call + 1;
    put(api, 'guest', { busy: true, say: ' ', call });
    api.data.leave_note.execute({ moon: card.sys_id, text: words, round: call });
    helpers.timing.setTimeout(() => {
        const late = now(api, 'guest');
        if (late.busy && late.call === call) put(api, 'guest', { busy: false, say: GUEST_BOOK.failed });
    }, WAIT);
}
export function noted(api, event) {
    const out = event.payload && event.payload.data && event.payload.data.output;
    const guest = now(api, 'guest');
    if (!out) { put(api, 'guest', { busy: false, say: GUEST_BOOK.failed }); return; }
    if (out.round !== guest.call) return;
    if (!out.ok) { put(api, 'guest', { busy: false, say: out.message || GUEST_BOOK.failed }); return; }
    const card = now(api, 'card');
    if (!card) return;
    const next = { ...card, notes: out.data.notes, notes_count: out.data.notes_count };
    api.setState('card', () => next);
    put(api, 'view', notesView(next.notes, next.notes_count));
    put(api, 'guest', { busy: false, draft: '', say: GUEST_BOOK.thanks });
}
export function toSky(api) {
    api.emit('NAV_ITEM_SELECTED', { route: 'sky', fields: {}, params: {} });
}
export function toPlay(api) {
    api.emit('NAV_ITEM_SELECTED', { route: 'play', fields: {}, params: {} });
}
/** The one button when there is no moon, or the read failed. */
export function act(api) {
    const view = now(api, 'view');
    if (view.state === 'failed') { clear(api, 'loading'); api.data.moon.refresh(); } else toSky(api);
}
