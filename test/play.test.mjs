// The play page as its rows, with a stand-in for the page runtime and the real server code on a stand-in for Glide.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { db, resetDb } from './stand-in/glide.mjs';
import { openPage } from './stand-in/play-page.mjs';
import { playNight as simplePlayer } from './stand-in/player.mjs';
import { moonEngine } from '../src/engine/moon.js';
import { records } from '../src/native/pages/play.mjs';
import { PREF, blank } from '../src/native/includes/moon-control.js';
import { includeRecords } from '../scripts/build-includes.mjs';
import { COACH, LEAVE, SAVE } from '../src/words/words.js';
import { checkAll } from '../scripts/check-pages.mjs';

const api = await import('../src/server/moon-api.ts');
const E = moonEngine();
const MOON = 'x_906694_smallmoon_moon';
beforeEach(resetDb);

/** A page with the server behind it. `prefs` is the store of the preferences, so a second page can read it. */
function open({ prefs = {}, save = (f) => f(), mine, brokers = {}, ...more } = {}) {
    const write = ({ name, value }) => { prefs[name] = value; return {}; };
    const page = openPage(records, { ...more, brokers: {
        save_moon: (input) => save(() => ({ output: api.saveMoonForPage(input) }), input),
        tonight: (input) => ({ output: api.tonightForPage(input) }),
        me: (input) => ({ output: api.meForPage(input) }),
        mine: mine ?? (() => ({ result: { preferences: Object.entries(prefs).map(([name, value]) => ({ name, value })) } })),
        save_night: write, save_seen: write, save_settings: write, ...brokers,
    } });
    page.prefs = prefs;
    return page;
}
const ready = (more) => { const page = open(more); page.wait(500); page.look(); return page; };
const place = (page, i) => page.press('place', page.items('board')[i]);
const card = (page, name) => page.press(`${name}_card`);
const line = (page) => page.view.line.text;
const calm = (page) => assert.deepEqual(page.seen.errors, []);
const saves = (page) => page.seen.calls.filter((c) => c.id === 'save_moon');
const stored = (page) => JSON.parse(page.prefs[PREF.night]);
/** Plays one move of the engine by hand. */
function hand(page, move) {
    if (move === 'P') return card(page, 'pocket');
    if (move === 'U') return card(page, 'rewind');
    if (move === 'F') { page.press('settings_button'); return page.press('end_button'); }
    if (move[0] === 'M') { card(page, 'meteor'); return place(page, E.PLACES.indexOf(move[1])); }
    return place(page, E.PLACES.indexOf(move));
}
/** Plays a new night of the page to its end, by the moves of the simple player for its seed. */
function playNight(page, pace = 300) {
    const { seed, shape, first } = page.game.night;
    assert.equal(page.game.night.moves, '');
    const moves = E.split(simplePlayer({ seed, shape, first }).moves);
    moves.forEach((move, i) => {
        const was = page.game.night;
        page.wait(pace);
        hand(page, move);
        assert.notEqual(page.game.night, was, `move ${i} ${move}: ${line(page)}`);
        if (i % 10 === 0) page.look();
    });
    page.wait(500);
    page.look();
}

test('the rows pass the page checks, and the first state holds no night', () => {
    assert.deepEqual(checkAll({ records: [...records, ...includeRecords()] }), []);
    const first = blank();
    assert.equal(first.night, null);
    assert.ok(first.view.cells.every((c) => c.disabled && c.name === '' && !c.css.includes('url(')));
});

test('a first-ever player gets the first night at once, and one press makes a chain', () => {
    const page = open();
    page.look();
    assert.equal(line(page), '');
    assert.ok(page.items('board').every((c) => page.show('place', c).interaction === 'none'), 'no press while the saved night is on its way');
    page.wait(400);
    page.look();
    assert.equal(page.game.night.first, true);
    assert.equal(line(page), COACH.start);
    assert.deepEqual(page.seen.status[0], { title: 'Play', icon: 'play-outline' });
    assert.ok(page.seen.spoken.includes(COACH.start));
    assert.match(page.show('place', page.items('board')[E.FIRST.press]).configAria.button['aria-label'], /Would grow/);
    assert.equal(page.isShown('pocket_card'), false);
    assert.equal(page.isShown('wish'), false);
    assert.equal(page.isShown('change_button'), false);
    assert.equal(page.seen.sounds, 0);
    assert.equal(place(page, E.FIRST.press), true);
    assert.equal(page.game.night.cells[E.FIRST.press], 'tree', 'flower, bush, tree');
    assert.equal(line(page), COACH.chain);
    page.wait(50);
    assert.equal(page.seen.sounds, 1);
    assert.equal(page.show('tone_player').sources.length, 1);
    assert.equal(page.show('tone_player').muted, false);
    assert.equal(page.state.burst.length, 0);
    page.wait(1000);
    const burst = page.state.burst;
    assert.equal(burst.length, E.FIRST.press + 1, 'the film stands on the pressed place');
    assert.match(page.show('burst_film', burst.at(-1)).src, /animations\/discover$/);
    page.look();
    page.wait(4000);
    assert.equal(page.state.burst.length, 0);
    assert.equal(stored(page).moves, E.PLACES[E.FIRST.press]);
    calm(page);
});

test('a whole night, its save, and Grow another moon', () => {
    const page = ready({ prefs: { [PREF.settings]: '{"sound":false}' } });
    playNight(page);
    const { night } = page.game;
    assert.ok(night.over);
    assert.equal(page.isShown('result'), true);
    assert.equal(page.isShown('play_column'), false);
    assert.equal(db[MOON].length, 1);
    assert.equal(db[MOON][0].score, night.score, 'the server counts the same');
    assert.equal(page.view.result.saveText, SAVE.saved);
    assert.equal(page.view.result.place, 'The first moon in the sky');
    assert.equal(page.isShown('save_button'), false);
    assert.equal(page.isShown('change_button'), true);
    assert.ok(page.items('board').every((c) => page.show('place', c).interaction === 'none'));
    assert.equal(saves(page).length, 1);
    page.press('sky_button');
    assert.equal(page.seen.opened.length || page.seen.emit.filter((e) => e.name === 'NAV_ITEM_SELECTED').length, 1);
    page.press('again_button');
    page.look();
    assert.equal(page.game.night.moves, '');
    assert.equal(page.game.night.first, false);
    assert.equal(page.isShown('result'), false);
    assert.equal(page.game.memory.finished, 1);
    page.wait(2000);
    assert.equal(stored(page).seed, page.game.night.seed);
    calm(page);
});

test('a night comes back on another computer, also a finished one', () => {
    const page = ready();
    place(page, E.FIRST.press);
    page.wait(100);
    place(page, page.game.night.cells.indexOf(''));
    page.wait(3000);
    const next = ready({ prefs: { ...page.prefs } });
    assert.deepEqual(next.game.night.cells, page.game.night.cells);
    assert.equal(next.game.night.moves, page.game.night.moves);
    assert.match(line(next), /Welcome back|kept your place|did not touch/);
    calm(next);
    hand(page, 'F');
    page.wait(2000);
    const after = ready({ prefs: { ...page.prefs } });
    assert.equal(after.isShown('result'), true);
    assert.equal(db[MOON].length, 1, 'the second save of the same night gives the same row');
    assert.equal(after.game.memory.finished, 1);
});

test('the answer about the saved night is late: a night begins, nothing is written over it, and the saved one takes its place', () => {
    const page = ready();
    place(page, E.FIRST.press);
    page.wait(3000);
    const prefs = { ...page.prefs }, kept = prefs[PREF.night];
    const slow = open({ prefs, mine: () => ({ ms: 6000, answer: { result: { preferences: Object.entries(prefs).map(([name, value]) => ({ name, value })) } } }) });
    slow.wait(2900);
    assert.equal(slow.game.stage, 'waiting', 'no board of a wrong night before the time is up');
    slow.wait(200);
    assert.equal(slow.game.stage, 'playing');
    assert.equal(prefs[PREF.night], kept);
    slow.wait(4000);
    assert.equal(slow.game.night.moves, E.PLACES[E.FIRST.press]);
    calm(slow);
});

test('the preferences are written at most once in 1.5 seconds, and at once when the page is left', () => {
    const page = ready();
    page.wait(2000);
    const writes = () => page.seen.calls.filter((c) => c.id === 'save_night');
    const before = writes().length;
    for (let i = 0; i < 6; i += 1) { place(page, page.game.night.cells.indexOf('')); page.wait(300); }
    assert.ok(writes().length - before <= 2, `${writes().length - before} writes in 1.8 s`);
    page.wait(2000);
    assert.equal(stored(page).moves, page.game.night.moves);
    place(page, page.game.night.cells.indexOf(''));
    page.wait(100);
    place(page, page.game.night.cells.indexOf(''));
    page.screen(false);
    assert.equal(writes().at(-1).input.value.includes(page.game.night.moves), true);
    page.screen(true);
    page.wait(500);
    page.look();
    calm(page);
});

test('a press in the middle of a movement is taken at once', () => {
    const page = ready();
    place(page, E.FIRST.press);
    page.wait(60);
    const free = page.game.night.cells.indexOf('');
    assert.equal(place(page, free), true);
    assert.equal(page.game.night.moves.length, 2);
    assert.equal(line(page).length > 0, true);
    page.wait(2000);
    page.look();
    calm(page);
});

test('a press on a taken place, and a double click', () => {
    const page = ready();
    const taken = page.game.night.cells.findIndex((c) => c);
    place(page, taken);
    assert.equal(page.game.night.moves, '');
    assert.ok(page.view.cells[taken].css.includes('260ms'), 'it shakes');
    page.wait(400);
    const free = page.game.night.cells.indexOf('');
    place(page, free);
    place(page, free);
    assert.equal(page.game.night.moves.length, 1);
    calm(page);
});

test('the meteor waits for a press on a thing, and a second press on it stops it', () => {
    const page = ready();
    for (let i = 0; i < 10; i += 1) { place(page, page.game.night.cells.indexOf('')); page.wait(300); }
    page.look();
    assert.equal(page.isShown('meteor_card'), true);
    card(page, 'meteor');
    assert.equal(page.game.mode, 'meteor');
    assert.equal(line(page), 'Press the thing to remove.');
    assert.equal(page.view.meteor.pressed, true);
    card(page, 'meteor');
    assert.equal(page.game.mode, 'play');
    card(page, 'meteor');
    const moves = page.game.night.moves;
    page.wait(300);
    place(page, page.game.night.cells.indexOf(''));
    assert.equal(page.game.night.moves, moves, 'a free place is not a thing');
    assert.equal(page.game.mode, 'meteor');
    const thing = page.game.night.cells.findIndex((c) => c && c !== 'rabbit');
    page.wait(300);
    place(page, thing);
    assert.equal(page.game.night.cells[thing], '');
    assert.equal(page.game.mode, 'play');
    assert.equal(page.show('meteor_card').interaction, 'none', 'the only meteor is used');
    page.wait(2000);
    page.look();
    calm(page);
});

test('a failed save says so and has Save again, and the night is kept when the player goes on', () => {
    let down = true;
    const page = ready({ save: (f) => (down ? 'fail' : f()) });
    hand(page, E.PLACES[E.FIRST.press]);
    page.wait(300);
    hand(page, 'F');
    page.wait(500);
    page.look();
    assert.equal(page.view.result.saveText, SAVE.failed);
    assert.equal(page.isShown('save_button'), true);
    page.press('save_button');
    page.wait(500);
    assert.equal(db[MOON].length, 0);
    down = false;
    page.press('save_button');
    page.wait(500);
    assert.equal(db[MOON].length, 1);
    assert.equal(page.view.result.saveText, SAVE.saved);
    down = true;
    page.press('again_button');
    hand(page, E.PLACES[page.game.night.cells.indexOf('')]);
    hand(page, 'F');
    page.wait(500);
    page.press('again_button');
    page.wait(2000);
    assert.equal(JSON.parse(page.prefs[PREF.seen]).left.length, 1);
    down = false;
    const next = ready({ prefs: page.prefs });
    next.wait(2000);
    assert.equal(db[MOON].length, 2);
    assert.equal(JSON.parse(next.prefs[PREF.seen]).left.length, 0);
    calm(next);
});

test('a save with no answer counts as failed after 10 seconds', () => {
    const page = ready({ save: () => 'none' });
    hand(page, E.PLACES[E.FIRST.press]);
    page.wait(300);
    hand(page, 'F');
    page.wait(9000);
    assert.equal(page.game.save.status, 'saving');
    page.wait(2000);
    assert.equal(page.view.result.saveText, SAVE.failed);
    calm(page);
});

test('change of moon and tonight: a running night is left only after a yes', () => {
    const page = ready();
    hand(page, E.PLACES[E.FIRST.press]);
    page.wait(300);
    hand(page, 'F');
    page.wait(500);
    page.press('again_button');
    page.wait(100);
    // With no move there is nothing to lose.
    page.press('change_button');
    page.press('moon_ring');
    assert.equal(page.game.night.shape, 'ring');
    assert.ok(!page.seen.opened.some((e) => e.payload?.headerLabel === LEAVE.title));
    page.wait(300);
    hand(page, E.PLACES[page.game.night.cells.indexOf('')]);
    page.press('moon_tonight');
    assert.equal(page.game.night.shape, 'ring', 'it asks first');
    assert.ok(page.seen.opened.some((e) => e.payload?.headerLabel === LEAVE.title));
    page.press('leave_yes');
    page.look();
    assert.equal(page.game.key, '2026-12-24');
    const tonight = api.tonightForPage({ round: 0 }).data;
    assert.deepEqual([page.game.night.seed, page.game.night.shape, page.game.night.moves], [tonight.seed, tonight.shape, '']);
    hand(page, E.PLACES[page.game.night.cells.indexOf('')]);
    hand(page, 'F');
    page.wait(500);
    assert.equal(page.view.result.saveText, SAVE.saved);
    assert.equal(db[MOON].at(-1).night_key, '2026-12-24');
    calm(page);
});

test('the line under the score names the next moon to beat', () => {
    db.user = 'bob';
    const other = ready({ prefs: { [PREF.settings]: '{"sound":false}' } });
    playNight(other);
    db.user = 'ann';
    const page = ready();
    place(page, E.FIRST.press);
    assert.match(page.view.score.goal, /^Bob's .* Moon has [\d,]+$/);
    calm(page);
});

test('settings: sound, hints and calm motion are used at once and kept', () => {
    const page = ready();
    page.press('settings_button');
    const flip = (id) => page.event(id, '#CHECKED_SET', { value: !page.show(id).checked });
    flip('sound_switch');
    flip('calm_switch');
    flip('hints_switch');
    page.wait(300);
    place(page, E.FIRST.press);
    page.wait(2000);
    assert.equal(page.seen.sounds, 0);
    assert.equal(page.state.burst.length, 0);
    assert.ok(page.view.cells.every((c) => !c.css.includes('animation:b')));
    assert.ok(page.view.cells.every((c) => !/center top\/\.42em/.test(c.css)), 'no place glows');
    assert.deepEqual(JSON.parse(page.prefs[PREF.settings]), { sound: false, calm: true, hints: false });
    calm(page);
});

test('the script still works when an update waits or runs twice', () => {
    for (const more of [{ late: 7 }, { twice: true }, { clone: true }]) {
        resetDb();
        const page = ready(more);
        place(page, E.FIRST.press);
        page.wait(1000);
        assert.equal(page.game.night.moves.length, 1);
        assert.equal(page.seen.sounds, 1);
        hand(page, 'F');
        page.wait(1000);
        assert.equal(db[MOON].length, 1);
        assert.equal(page.view.result.saveText, SAVE.saved);
        calm(page);
    }
});

// ---- the review findings ----

const list = (prefs) => ({ result: { preferences: Object.entries(prefs).map(([name, value]) => ({ name, value })) } });
const writes = (page) => page.seen.calls.filter((c) => c.id.startsWith('save_') && c.id !== 'save_moon');
const free = (page, n = 0) => page.game.night.cells.flatMap((c, i) => (c === '' ? [i] : []))[n];
const press = (page, n = 0) => { place(page, free(page, n)); page.wait(400); };
/** A store with a night of 3 moves in it. */
function used() {
    const page = ready();
    for (let i = 0; i < 3; i += 1) press(page);
    page.wait(3000);
    return { prefs: page.prefs, moves: page.game.night.moves };
}

test('a failed read of the saved night writes nothing, reads again, and then brings the night back', () => {
    for (const how of ['fail', 'none']) {
        resetDb();
        const { prefs, moves } = used();
        const kept = { ...prefs };
        let down = true;
        const page = ready({ prefs, mine: () => (down ? how : list(prefs)) });
        page.wait(3000);
        assert.equal(page.game.stage, 'playing', 'there is a night to play');
        press(page);
        page.wait(40000);
        page.screen(false);
        assert.equal(writes(page).length, 0, how);
        assert.deepEqual(prefs, kept);
        down = false;
        page.screen(true);
        page.wait(16000);
        assert.equal(page.game.night.moves, moves);
        press(page);
        page.wait(3000);
        assert.equal(stored(page).moves, page.game.night.moves);
        assert.ok(page.game.night.moves.startsWith(moves));
        calm(page);
    }
});

test('a page that stays open reads the saved night again when the player comes back, or after a long rest', () => {
    for (const back of [(page) => { page.screen(false); page.wait(1000); page.screen(true); page.wait(500); }, (page) => page.wait(70000)]) {
        resetDb();
        const laptop = ready();
        press(laptop);
        laptop.wait(3000);
        const other = ready({ prefs: laptop.prefs });
        for (let i = 0; i < 4; i += 1) press(other);
        other.wait(3000);
        const theirs = other.game.night.moves;
        back(laptop);
        place(laptop, free(laptop));
        laptop.wait(4000);
        assert.equal(laptop.game.night.moves.slice(0, theirs.length), theirs);
        assert.ok(stored(laptop).moves.startsWith(theirs), 'the later moves are not written over');
        calm(laptop);
    }
});

test('after a long rest with nothing new elsewhere the press counts, once', () => {
    const page = ready();
    press(page);
    page.wait(70000);
    place(page, free(page));
    assert.equal(page.game.night.moves.length, 1, 'it waits for the saved night');
    page.wait(1000);
    assert.equal(page.game.night.moves.length, 2);
    calm(page);
});

test('a finished night that the late preferences bring is not written over: it goes to the sky', () => {
    let down = true;
    const first = ready({ save: (f) => (down ? 'fail' : f()) });
    hand(first, E.PLACES[E.FIRST.press]);
    first.wait(300);
    hand(first, 'F');
    first.wait(3000);
    assert.equal(db[MOON].length, 0);
    down = false;
    const prefs = { ...first.prefs };
    const slow = open({ prefs, mine: () => ({ ms: 6000, answer: list(first.prefs) }) });
    slow.wait(7000);
    assert.equal(db[MOON].length, 1);
    assert.equal(db[MOON][0].moves, first.game.night.moves);
    calm(slow);
});

test("a choice of tonight's moon that is still on its way does not take away a night that the player went on with", () => {
    let slow = false;
    const page = ready({ brokers: { tonight: (input) => (slow ? { ms: 3000, answer: { output: api.tonightForPage(input) } } : 'none') } });
    hand(page, E.PLACES[page.game.night.cells.indexOf('')]);
    page.wait(300);
    hand(page, 'F');
    page.wait(500);
    page.press('again_button');
    page.wait(100);
    slow = true;
    page.press('moon_tonight');
    press(page);
    press(page);
    const { seed, moves } = page.game.night;
    page.wait(5000);
    assert.deepEqual([page.game.night.seed, page.game.night.moves, page.game.key], [seed, moves, '']);
    calm(page);
});

test('an older night that failed goes up after the next save, and the result on the page stays', () => {
    let down = true;
    const page = ready({ save: (f) => (down ? 'fail' : f()) });
    hand(page, E.PLACES[E.FIRST.press]);
    page.wait(300);
    hand(page, 'F');
    page.wait(500);
    page.press('again_button');
    page.wait(300);
    down = false;
    hand(page, E.PLACES[free(page)]);
    page.wait(300);
    hand(page, 'F');
    page.wait(2000);
    assert.equal(db[MOON].length, 2);
    assert.equal(page.game.left.length, 0);
    assert.equal(page.view.result.saveText, SAVE.saved);
    assert.equal(page.game.save.data.number, db[MOON][0].number, 'the card is of the night on the board');
    calm(page);
});

test('an unsent night that the sky has closed for is said in plain words and dropped', () => {
    let down = false;
    const page = ready({ save: (f) => (down ? 'fail' : f()) });
    hand(page, E.PLACES[E.FIRST.press]);
    page.wait(300);
    hand(page, 'F');
    page.wait(500);
    down = true;
    page.press('again_button');
    page.wait(100);
    page.press('moon_tonight');
    page.wait(300);
    hand(page, E.PLACES[free(page)]);
    hand(page, 'F');
    page.wait(2000);
    down = false;
    db.now += 30 * 3600000;
    // As the night on the board.
    const same = ready({ prefs: { ...page.prefs } });
    same.wait(3000);
    assert.equal(same.view.result.saveText, SAVE.nightGone);
    assert.equal(same.game.left.length, 0);
    // As an older night, behind a new one.
    down = true;
    page.press('again_button');
    page.wait(2000);
    assert.equal(JSON.parse(page.prefs[PREF.seen]).left.length, 1);
    down = false;
    const next = ready({ prefs: page.prefs });
    next.wait(3000);
    assert.equal(line(next), `${SAVE.earlier} ${SAVE.nightGone}`);
    assert.ok(next.seen.spoken.includes(line(next)));
    assert.equal(JSON.parse(next.prefs[PREF.seen]).left.length, 0);
    calm(next);
});

test('a first night is only for a player who has never finished one', () => {
    const old = ready();
    hand(old, E.PLACES[E.FIRST.press]);
    old.wait(300);
    hand(old, 'F');
    old.wait(500);
    // Preferences gone, and the server answers late: no first night in between.
    const late = open({ brokers: { me: (input) => ({ ms: 6000, answer: { output: api.meForPage(input) } }) }, mine: () => ({ ms: 5000, answer: list({}) }) });
    late.wait(3100);
    assert.equal(late.game.night.first, false);
    press(late);
    late.wait(5000);
    assert.equal(late.game.night.first, false);
    // Nothing is known after 3 s, and later the player turns out to be new: the first night comes then.
    resetDb();
    const fresh = open({ brokers: { me: (input) => ({ ms: 6000, answer: { output: api.meForPage(input) } }) }, mine: () => ({ ms: 5000, answer: list({}) }) });
    fresh.wait(3100);
    assert.equal(fresh.game.night.first, false);
    fresh.wait(3000);
    assert.equal(fresh.game.night.first, true);
    calm(fresh);
});
