// One moon: large, with the film of its night (Watch it grow) and the guest book.
// What the page shows stands in src/view/pages-view.js, what it does in src/native/includes/moon-replay.js.
import {
    COLOR, DONE, FAILED, FRAME, HAIRLINE, NOTES, PAGE, READ, SCREEN, UNREAD, box, button, column, either, equal, heading, input, item, line, lit, node, not,
    note, on, ours, page, paragraph, picture, prop, quiet, repeat, scriptsOf, state, strong, text, type, watcher, words,
} from '../kit.mjs';
import { moonPageView } from '../../view/pages-view.js';
import { NO_FILM } from '../includes/moon-replay.js';
import { GUEST_BOOK, EMPTY } from '../../words/words.js';

const NAME = 'Small Moon One Moon';
const scripts = scriptsOf(NAME, 'page-moon', ['film_ready', 'film_answered', 'film_failed', 'film_watch', 'film_back', 'film_forward', 'film_scrubbed',
    'film_moment', 'film_faster', 'note_typed', 'note_leave', 'note_done', 'film_sky', 'film_act'], { includes: ['moon_replay'] });
const is = (value) => equal(state('view', 'state'), lit(value));
const none = (address) => not(state(...address));

/** The side of one place. The board is 7 by 7 places: the grid of 6 by 6 lies half a place in from each side. */
const SIDE = 'min(72px, calc((100vw - 32px) / 7))';
const stage = box('moon_stage', [
    text('stage_sky', 'p', '\u200b', state('board', 'sky'), { styles: { default: { position: 'absolute', inset: '0', 'pointer-events': 'none' } } }),
    text('stage_disc', 'p', '\u200b', state('board', 'disc'), { styles: { default: { position: 'absolute', left: '0', top: '0' } } }),
    box('stage_grid', [repeat('stage_cells', state('board', 'cells'), [
        // The css of a place lays it over its parent, so the parent is the size of one place.
        text('stage_cell', 'p', item('text'), item('css'), { configAria: { type: 'MAP_CONTAINER', container: { 'aria-label': item('name') } },
            styles: { default: { display: 'block', position: 'relative', width: 'var(--u)', height: 'var(--u)' } } }),
    ], { type: 'grid', layout: { 'grid-template-columns': 'repeat(6, var(--u))', 'grid-auto-rows': 'var(--u)', gap: '0' } })],
    { css: { position: 'absolute', left: 'calc(var(--u) / 2)', top: 'calc(var(--u) / 2)', width: 'calc(var(--u) * 6)' } }),
], { css: { '--u': SIDE, position: 'relative', width: 'calc(var(--u) * 7)', height: 'calc(var(--u) * 7)', background: COLOR.sky, flex: '0 0 auto', 'align-self': 'center' } });

const filmable = not(state('view', 'canWatch'));
const film = column('film_part', [
    stage,
    line('film_words', [
        paragraph('film_caption', state('board', 'caption'), type(16), { isHidden: not(state('film', 'started')), configAria: lit({ 'aria-live': 'polite' }) }),
        note('film_score', state('board', 'score'), { isHidden: not(state('film', 'started')) }),
        note('film_sunrise', state('board', 'sunrise'), { isHidden: not(state('film', 'started')) }),
    ], { css: { gap: '16px' } }),
    line('film_buttons', [
        button('film_watch', state('film', 'button'), { variant: 'primary' }, scripts.run('film_watch')),
        button('film_back', 'Back', {}, scripts.run('film_back')),
        button('film_forward', 'Forward', {}, scripts.run('film_forward')),
        node('film_fast', 'Toggle', { label: words('Faster'), labelPosition: lit('end') },
            { eventMappings: [on('film_fast', 'sn_toggle.NOW_TOGGLE#CHECKED_SET', scripts.run('film_faster'))] }),
    ], { css: { gap: '16px' }, isHidden: filmable }),
    node('film_places', 'Stepper', { items: state('film', 'scrub', 'items'), selectedItem: state('film', 'scrub', 'selected'), hideNumbers: lit(true), size: lit('sm') },
        { isHidden: filmable, eventMappings: [on('film_places', 'sn_stepper.NOW_STEPPER#SELECTED_ITEM_SET', scripts.run('film_scrubbed'))] }),
    node('film_why', 'Alert', { status: lit('info'), icon: lit('circle-info-outline'), header: words('No film'), content: state('view', 'why') },
        { isHidden: none(['view', 'why']) }),
    column('moments', [
        heading('moments_heading', 'The big moments', 2),
        repeat('moment_rows', state('view', 'milestones'), [
            quiet('moment_button', item('label'), {}, scripts.run('film_moment')),
        ], { layout: { 'flex-direction': 'column', 'align-items': 'flex-start', gap: '4px' } }),
    ], { gap: '8px', isHidden: filmable }),
], { css: { flex: '1 1 480px', 'min-width': '0' } });

const facts = column('moon_facts', [
    heading('page_heading', state('view', 'title'), 1),
    line('grower_line', [
        node('grower_face', 'Avatar', { userName: state('view', 'growerName'), size: lit('md'), presence: lit(null), interaction: lit('none'), hideTooltip: lit(true) }),
        strong('grower_name', state('view', 'grower')),
    ]),
    paragraph('moon_points', state('view', 'points'), type(28, 'font-weight: 700;')),
    strong('moon_place', state('view', 'place')),
    paragraph('moon_place_words', state('view', 'placeLine')),
    node('moon_ended', 'Highlighted value', { label: state('view', 'ended'), color: lit('info'), variant: lit('secondary'), icon: lit('') }),
    note('moon_night', state('view', 'night')),
    repeat('grown_things', state('view', 'grown'), [line('grown_thing', [
        text('grown_picture', 'p', '\u200b', item('css')), note('grown_label', item('label')),
    ], { css: { gap: '4px' } })], { layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', gap: '8px 16px' } }),
], { gap: '8px' });

const book = column('guest_book', [
    heading('book_heading', state('view', 'notesTitle'), 2),
    paragraph('book_none', `${EMPTY.notes.title}. ${EMPTY.notes.words}`, type(14, `color: ${COLOR.muted};`), { isHidden: none(['view', 'noNotes']) }),
    repeat('book_notes', state('view', 'notes'), [column('book_note', [
        line('note_head', [
            node('note_face', 'Avatar', { userName: item('author'), size: lit('sm'), presence: lit(null), interaction: lit('none'), hideTooltip: lit(true) }),
            note('note_who', item('head')),
        ]),
        paragraph('note_text', item('text'), type(16, 'overflow-wrap: anywhere;')),
    ], { gap: '4px', css: { 'border-top': HAIRLINE, padding: '8px 0' } })], { layout: { 'flex-direction': 'column' } }),
    node('note_field', 'Textarea', { label: words(GUEST_BOOK.label), placeholder: words(GUEST_BOOK.hint), value: state('guest', 'draft'), maxlength: lit(GUEST_BOOK.max),
        showCounter: lit(true), rows: lit(2), manageInvalid: lit(true), invalid: lit(false) },
    { eventMappings: [on('note_field', 'sn_textarea.NOW_TEXTAREA#VALUE_SET', scripts.run('note_typed'))] }),
    line('note_buttons', [button('note_button', GUEST_BOOK.button, {}, scripts.run('note_leave')),
        paragraph('note_say', state('guest', 'say'), type(14), { configAria: lit({ 'aria-live': 'polite' }) })]),
], { gap: '8px', css: FRAME });

const first = moonPageView('loading', null);

export const records = page(NAME, {
    route: 'moon', fields: ['id'], props: [SCREEN, input('id')], scripts: scripts.rows,
    first: { view: first, board: first.board, film: NO_FILM, card: null, guest: { draft: '', say: ' ', busy: false, call: 0 }, round: 0 },
    resources: [
        ours('moon', { id: prop('id'), round: state('round') }, { targets: { [READ]: scripts.run('film_answered'), [UNREAD]: scripts.run('film_failed') } }),
        ours('leave_note', {}, { targets: { [DONE]: scripts.run('note_done'), [FAILED]: scripts.run('note_done') } }),
    ],
    events: { MACROPONENT_READY: scripts.run('film_ready'), MACROPONENT_PROPERTY_CHANGED: scripts.run('film_ready') },
    body: [column('page_root', [
        quiet('back_to_sky', 'Back to the night sky', { styles: { default: { 'align-self': 'flex-start' } } }, scripts.run('film_sky')),
        node('moon_loader', 'Skeleton Loader Custom', { shape: lit('rectangle'), lines: lit(5) }, { isHidden: not(is('loading')) }),
        column('moon_gone', [
            picture('gone_moon', state('view', 'empty', 'picture'), words('A bare moon with one rabbit asleep on it'), 240),
            heading('gone_title', state('view', 'empty', 'title'), 2),
            paragraph('gone_words', state('view', 'empty', 'words')),
            button('gone_button', state('view', 'empty', 'button'), { variant: 'primary' }, scripts.run('film_act')),
        ], { css: { 'align-items': 'center' }, isHidden: not(either(is('missing'), is('failed'))) }),
        line('moon_line', [film, column('moon_side', [facts, book], { gap: '24px', css: { flex: '1 1 300px', 'max-width': '420px', 'min-width': '0' }, phone: { 'max-width': '100%' } })],
            { align: 'flex-start', css: { gap: '32px' }, isHidden: not(is('ready')) }),
    ], { css: PAGE })],
});
