// The Almanac, the Night sky and the page of one moon: what they show, and what each press does.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { db, resetDb } from './stand-in/glide.mjs';
import { playNight, playWell } from './stand-in/player.mjs';
import { openPage } from './pages-runner.mjs';
import { cssFaults } from '../scripts/check-pages.mjs';
import { records as almanac } from '../src/native/pages/almanac.mjs';
import { records as sky } from '../src/native/pages/sky.mjs';
import { records as moon } from '../src/native/pages/moon.mjs';
import { almanacView, calendar, canWatch, filmBoard, framesOf, milestones, mineView, moonPageView, scrubber, skyView, stillBoard } from '../src/view/pages-view.js';

const core = await import('../src/server/moon-core.ts');
const api = await import('../src/server/moon-api.ts');

beforeEach(resetDb);

const save = (one, key = '') => core.saveMoonCore({ seed: one.seed, shape: one.shape, first: one.first, moves: one.moves, night_key: key }).data;
const read = (id) => api.moonForPage({ id, round: 0 });
const item = (value) => ({ context: { item: { value } } });
const as = (user, work) => { const was = db.user; db.user = user; try { return work(); } finally { db.user = was; } };
/** Every css of a view is one that the part draws. */
const goodCss = (tree) => JSON.stringify(tree, (key, value) => {
    if (key === 'css' && typeof value === 'string') assert.deepEqual(cssFaults(value), [], value.slice(0, 80));
    return value;
});

test('the film of a night ends with the moon that was saved, on every shape', () => {
    for (const [i, shape] of ['full', 'ring', 'crescent', 'twins'].entries()) {
        const card = read(save(playNight({ seed: 40 + i, shape })).sys_id).data;
        assert.equal(canWatch(card), true);
        const all = framesOf(card).length;
        const end = filmBoard(card, all, false, 1);
        assert.equal(end.score, `${String(card.score).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} points`);
        assert.deepEqual(end.cells.map((c) => c.name), stillBoard(card).cells.map((c) => c.name));
        for (const count of [0, 1, Math.floor(all / 2), all]) {
            const board = filmBoard(card, count, true, count + 2);
            assert.equal(board.cells.length, 36);
            assert.ok(board.caption.length > 3);
            goodCss(board);
        }
        for (const one of milestones(card)) assert.ok(one.at > 0 && one.at <= all);
    }
});

test('a pocket move is no picture of its own, and the six places of the scrubber run from start to end', () => {
    const card = read(save(playWell({ seed: 3 })).sys_id).data;
    assert.ok(framesOf(card).every((f) => f.move !== 'P'));
    const all = framesOf(card).length;
    const scrub = scrubber(card, 0);
    assert.deepEqual([scrub.items[0].id, scrub.items[5].id, scrub.items.length], ['0', String(all), 6]);
    assert.equal(scrubber(card, all).selected, String(all));
});

test('the sky: ranks across pages, own moons, and words for an empty or a broken sky', () => {
    for (let seed = 1; seed <= 3; seed += 1) as(`user${seed}`, () => save(playNight({ seed })));
    const data = core.skyCore({ tab: 'all', page: 0, limit: 24 }).data;
    const view = skyView('all', 'ready', data);
    assert.equal(view.state, 'ready');
    assert.match(view.moons[0].points, /^1\. /);
    assert.equal(view.count, '3 moons');
    goodCss(view);
    for (const tab of ['tonight', 'all', 'mine']) {
        const empty = skyView(tab, 'ready', { of: 0, limit: 24, page: 0, moons: [] });
        assert.equal(empty.state, 'empty');
        assert.ok(empty.empty.title.length > 5 && empty.empty.button.length > 3);
        assert.equal(skyView(tab, 'failed').state, 'failed');
    }
});

test('the almanac hides what is not found', () => {
    const none = almanacView('ready', {});
    assert.equal(none.found, 0);
    assert.ok([...none.plants, ...none.rabbits, ...none.sky].every((one) => one.title === '?'));
    assert.equal(none.detail.funny, '');
    const some = almanacView('ready', { sprout: { count: 1, first: '2026-12-24' }, flower: { count: 3, first: '2026-12-24' } });
    assert.equal(some.detail.title, 'Flower');
    assert.equal(some.detail.first, 'First grown on 24 December 2026.');
    assert.equal(almanacView('ready', {}, 'sun').detail.title, '?');
    goodCss(some);
});

test('the numbers under Mine, with and without nights', () => {
    assert.equal(mineView(null, '2026-12-25').has, false);
    save(playNight({ seed: 5 }));
    const mine = mineView(core.meCore().data, '2026-12-25');
    assert.equal(mine.has, true);
    assert.equal(mine.nights, '1');
    assert.ok(mine.grown.every((one) => one.value > 0 && one.value <= 100));
    assert.match(calendar([{ day: '2026-12-24' }, { day: '2026-12-24' }], '2026-12-25').text, /on 1 of the last 110 days/);
});

test('the Night sky page: tabs, pages, a new moon and a press', () => {
    save(playNight({ seed: 8 }));
    const p = openPage(sky);
    p.ready();
    p.wait(200);
    assert.deepEqual(p.seen.titles, ['Night sky', 'Night sky']);
    p.fire('sky_tabs', { payload: { selectedTab: 'id=all' } });
    assert.equal(p.state.ask.tab, 'all');
    assert.equal(p.state.view.state, 'loading');
    // An answer of the tab before is dropped.
    p.heard('sky', 'DATA_FETCH_SUCCEEDED', api.skyForPage({ tab: 'tonight', page: 0, limit: 24, round: 0 }));
    assert.equal(p.state.view.state, 'loading');
    p.heard('sky', 'DATA_FETCH_SUCCEEDED', api.skyForPage({ tab: 'all', page: 0, limit: 24, round: 1 }));
    assert.equal(p.state.view.moons.length, 1);
    const round = p.state.ask.round;
    p.heard('new_moons', 'MESSAGE_RECEIVED');
    assert.equal(p.state.ask.round, round + 1);
    assert.equal(p.state.view.state, 'ready');
    p.fire('all_card', item(p.state.view.moons[0]));
    assert.deepEqual(p.seen.emit.at(-1), { name: 'NAV_ITEM_SELECTED', payload: { route: 'moon', fields: { id: p.state.view.moons[0].sys_id }, params: {} } });
    p.fire('all_pages', { payload: { value: 2 } });
    assert.equal(p.state.ask.page, 2);
    p.heard('me', 'DATA_FETCH_SUCCEEDED', api.meForPage({ round: 0 }));
    assert.equal(p.state.mine.nights, '1');
    p.fire('tile_best');
    assert.equal(p.seen.emit.at(-1).payload.route, 'moon');
});

test('the button of an empty sky goes to the game, and of a failed read reads again', () => {
    const p = openPage(sky);
    p.heard('sky', 'DATA_FETCH_SUCCEEDED', api.skyForPage({ tab: 'tonight', page: 0, limit: 24, round: 0 }));
    p.fire('tonight_empty_button');
    assert.equal(p.seen.emit.at(-1).payload.route, 'play');
    p.heard('sky', 'DATA_FETCH_FAILED');
    const round = p.state.ask.round;
    p.fire('tonight_empty_button');
    assert.equal(p.state.ask.round, round + 1);
});

test('the Almanac page', () => {
    save(playNight({ seed: 9 }));
    const p = openPage(almanac);
    p.ready();
    p.heard('me', 'DATA_FETCH_SUCCEEDED', api.meForPage({ round: 0 }));
    assert.equal(p.state.view.state, 'ready');
    assert.ok(p.state.view.found >= 2);
    p.fire('rabbits_card', item(p.state.view.rabbits[0]));
    assert.equal(p.state.book.chosen, 'burrow');
    assert.equal(p.state.view.rabbits[0].mark, 'Selected');
    p.heard('me', 'DATA_FETCH_FAILED');
    assert.equal(p.state.view.state, 'failed');
    p.fire('fault_again');
    assert.equal(p.state.view.state, 'loading');
});

test('Watch it grow: start, pause, go on, the end, and once more', () => {
    const saved = save(playWell({ seed: 12 }));
    const p = openPage(moon);
    p.ready();
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read(saved.sys_id));
    const { of } = p.state.film;
    assert.equal(p.state.view.state, 'ready');
    assert.equal(p.state.film.count, of);
    assert.equal(p.seen.titles.at(-1), saved.name);
    p.fire('film_watch');
    assert.equal(p.state.film.count, 0);
    assert.equal(p.state.film.button, 'Pause');
    p.wait(400 + 550 * 4 + 10);
    assert.equal(p.state.film.count, 5);
    p.fire('film_watch');
    assert.equal(p.state.film.button, 'Go on');
    p.wait(5000);
    assert.equal(p.state.film.count, 5);
    // Faster, then on to the end. A second timer chain must not run beside the first.
    p.fire('film_fast', { payload: { value: true } });
    p.fire('film_watch');
    p.wait(400 + 220 * 2 + 10);
    assert.equal(p.state.film.count, 8);
    p.wait(220 * of + 1000);
    assert.equal(p.state.film.count, of);
    assert.equal(p.state.film.playing, false);
    assert.equal(p.state.film.button, 'Watch again');
    p.fire('film_watch');
    assert.equal(p.state.film.count, 0);
    // Leaving the page stops the film.
    p.page('MACROPONENT_PROPERTY_CHANGED', { name: 'screen', value: { isActive: false } });
    p.wait(5000);
    assert.equal(p.state.film.playing, false);
    assert.equal(p.state.film.count, 0);
});

test('the film: back, forward, the scrubber and a big moment', () => {
    const saved = save(playWell({ seed: 14 }));
    const p = openPage(moon);
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read(saved.sys_id));
    const { of } = p.state.film;
    p.fire('film_back');
    assert.equal(p.state.film.count, of - 1);
    p.fire('film_forward');
    p.fire('film_forward');
    assert.equal(p.state.film.count, of);
    p.fire('film_places', { payload: { value: '0' } });
    assert.equal(p.state.film.count, 0);
    assert.equal(p.state.film.button, 'Watch it grow');
    const moment = p.state.view.milestones[0];
    p.fire('moment_button', item(moment));
    assert.equal(p.state.film.count, moment.at);
    assert.match(p.state.board.caption, new RegExp(`^Step ${moment.at} of`));
});

test("no film of another player's moon tonight, and no moon at a wrong address", () => {
    const key = core.tonightCore().data.key;
    const night = core.tonightCore().data;
    const saved = as('other', () => save(playNight({ seed: night.seed, shape: night.shape }), key));
    const p = openPage(moon);
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read(saved.sys_id));
    assert.equal(p.state.view.canWatch, false);
    assert.match(p.state.view.why, /midnight/);
    p.fire('film_watch');
    assert.equal(p.state.film.playing, false);
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read('f'.repeat(32)));
    assert.equal(p.state.view.state, 'missing');
    p.fire('gone_button');
    assert.equal(p.seen.emit.at(-1).payload.route, 'sky');
    assert.equal(moonPageView('failed', null).state, 'failed');
});

test('the guest book: blank, sent, refused, no answer', () => {
    const saved = save(playNight({ seed: 15 }));
    const p = openPage(moon);
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read(saved.sys_id));
    p.fire('note_button');
    assert.equal(p.seen.executed.length, 0);
    assert.match(p.state.guest.say, /empty/);
    p.fire('note_field', { payload: { value: '  Nice moon.  ' } });
    p.fire('note_button');
    p.fire('note_button'); // a second press while it is under way sends nothing
    assert.equal(p.seen.executed.length, 1);
    p.heard('leave_note', 'DATA_OP_SUCCEEDED', api.leaveNoteForPage(p.seen.executed[0].input));
    assert.equal(p.state.guest.draft, '');
    assert.equal(p.state.view.notes.length, 1);
    assert.equal(p.state.view.notes[0].text, 'Nice moon.');
    p.fire('note_field', { payload: { value: 'Again' } });
    p.fire('note_button');
    p.wait(16000);
    assert.equal(p.state.guest.busy, false);
    assert.match(p.state.guest.say, /not saved/);
    // A second read of the same moon leaves the film where it is.
    p.fire('film_back');
    const count = p.state.film.count;
    p.heard('moon', 'DATA_FETCH_SUCCEEDED', read(saved.sys_id));
    assert.equal(p.state.film.count, count);
});
