// The Almanac: the 13 things to find, as two family trees that read from left to right. A press shows one of them large.
// What the page shows stands in src/view/pages-view.js, what it does in src/native/includes/moon-almanac.js.
import {
    COLOR, FRAME, PAGE, READ, SCREEN, UNREAD, box, button, card, column, data, equal, heading, item, line, lit, node, not, note, ours, page, paragraph, picture,
    repeat, scriptsOf, state, strong, text, type, words, PHONE,
} from '../kit.mjs';
import { almanacView } from '../../view/pages-view.js';
import { ALMANAC_PAGE, EMPTY } from '../../words/words.js';

const NAME = 'Small Moon Almanac';
const scripts = scriptsOf(NAME, 'page-almanac', ['book_ready', 'book_answered', 'book_failed', 'book_choose', 'book_again'], { includes: ['moon_almanac'] });
const is = (value) => equal(state('view', 'state'), lit(value));

/** One family: its name, the rule, and a card for each thing. */
const family = (key, title, rule) => column(`${key}_family`, [
    heading(`${key}_heading`, title, 2),
    note(`${key}_rule`, rule),
    repeat(`${key}_things`, state('view', key), [card(`${key}_card`, item('label'), [
        text(`${key}_picture`, 'p', '\u200b', item('css'), { styles: { default: { 'align-self': 'center' } } }),
        paragraph(`${key}_name`, item('title'), type(14, 'text-align: center; font-weight: 700;')),
        paragraph(`${key}_mark`, item('mark'), type(12, `text-align: center; min-height: 17px; color: ${COLOR.muted};`)),
    ], {}, scripts.run('book_choose'))], { type: 'grid', layout: { 'grid-template-columns': 'repeat(auto-fill, minmax(96px, 1fr))', gap: '8px' } }),
], { gap: '8px' });

const detail = column('book_detail', [
    text('detail_picture', 'p', '\u200b', state('view', 'detail', 'css'), { styles: { default: { 'align-self': 'center' } } }),
    heading('detail_title', state('view', 'detail', 'title'), 2),
    strong('detail_how', state('view', 'detail', 'how')),
    paragraph('detail_first', state('view', 'detail', 'first'), type(14), { isHidden: not(state('view', 'detail', 'first')) }),
    paragraph('detail_grown', state('view', 'detail', 'grown'), type(14), { isHidden: not(state('view', 'detail', 'grown')) }),
    paragraph('detail_funny', state('view', 'detail', 'funny'), type(16), { isHidden: not(state('view', 'detail', 'funny')), configAria: lit({ 'aria-live': 'polite' }) }),
], { gap: '8px', css: { ...FRAME, flex: '1 1 260px', 'max-width': '320px', 'box-sizing': 'border-box', 'align-self': 'flex-start' },
    phone: { order: '-1', 'max-width': '100%', flex: '1 1 100%' } });

export const records = page(NAME, {
    route: 'almanac', props: [SCREEN], scripts: scripts.rows,
    first: { book: { status: 'loading', found: {}, chosen: '' }, view: almanacView('loading'), round: 0 },
    resources: [ours('me', { round: state('round') }, { targets: { [READ]: scripts.run('book_answered'), [UNREAD]: scripts.run('book_failed') } })],
    events: { MACROPONENT_READY: scripts.run('book_ready'), MACROPONENT_PROPERTY_CHANGED: scripts.run('book_ready') },
    body: [column('page_root', [
        heading('page_heading', 'Almanac', 1),
        node('book_loader', 'Skeleton Loader Custom', { shape: lit('rectangle'), lines: lit(5) }, { isHidden: not(is('loading')) }),
        column('book_fault', [strong('fault_title', EMPTY.failed.title), paragraph('fault_words', EMPTY.failed.words),
            button('fault_again', EMPTY.failed.button, { variant: 'primary' }, scripts.run('book_again'))], { isHidden: not(is('failed')) }),
        column('book_ready', [
            node('found_bar', 'Progress bar', { label: state('view', 'count'), value: state('view', 'found'), max: state('view', 'of') },
                { styles: { default: { 'max-width': '320px' } } }),
            node('found_all', 'Alert', { status: lit('positive'), icon: lit('circle-check-outline'), header: words('All of them'), content: words(ALMANAC_PAGE.all) },
                { isHidden: not(state('view', 'all')) }),
            line('book_line', [
                column('book_families', [
                    family('plants', ALMANAC_PAGE.plants, 'Three that touch become the next one.'),
                    family('rabbits', ALMANAC_PAGE.rabbits, 'A shut-in rabbit digs a burrow. Three that touch become the next one.'),
                    family('sky', 'From the sky', 'It grows nothing by itself, and helps with everything.'),
                ], { gap: '24px', css: { flex: '1 1 480px', 'min-width': '0' } }),
                detail,
            ], { align: 'flex-start', css: { gap: '24px' } }),
        ], { isHidden: not(is('ready')) }),
    ], { css: PAGE })],
});
