// The play page. All that it shows stands in the page state `game.view` (src/view/moon-view.js makes it), and all that happens is in
// src/native/includes/moon-control.js. Each script here only calls one function of it. It looks like docs/preview.html.
//
// Wide: the sky with the moon on the left, one column of 320 px on the right. Phone: line, hand, moon, sunrise, then the rest.
// The moon is three layers: the disc, a Repeater with 36 cards as a grid, and the bursts over it, which let each press through.
import { blank } from '../includes/moon-control.js';
import { LEAVE, MOON_KINDS, SETTINGS, SHAPES, TOOLS, END } from '../../words/words.js';
import {
    COLOR, DONE, FAILED, HAIRLINE, MOONS, PHONE, READ, RULE, SCREEN, UNREAD, again, box, button, column, equal, inside, item, line, lit, map, navigation, node, not, note,
    on, ours, page, paragraph, quiet, readPreferences, repeat, savePreference, scriptsOf, send, slotted, state, text, type, watcher, when, windowsOf, words, concat,
} from '../kit.mjs';

const NAME = 'Small Moon Play';
const go = navigation(NAME), windows = windowsOf(NAME);
const scripts = scriptsOf(NAME, 'page-play', ['ready', 'loaded', 'changed', 'press', 'tool', 'choose', 'again', 'leave', 'sky', 'end', 'save', 'saved', 'setting'],
    { includes: ['moon_control'] });
const view = (...address) => state('game', 'view', ...address);
const U = 'var(--u)';
const times = (n) => `calc(${U} * ${n})`;
const gone = { default: {}, queries: [{ queryId: PHONE, value: { display: 'none' } }] };
const narrow = { default: { display: 'none' }, queries: [{ queryId: PHONE, value: { display: 'block' } }] };
/** A wrapper that is there on a wide page only, or on a phone only. */
const wideOnly = (elementId, child) => box(elementId, [child], { styles: gone });
const phoneOnly = (elementId, child, css = {}) => box(elementId, [child], { styles: { default: { ...css, ...narrow.default }, queries: narrow.queries } });
const big = (size, more = '') => type(size, `font-weight: 700; ${more}`);

// ---- the moon ----

// The card draws a ground, a frame and space of its own. These take them away, so the disc behind it can be seen.
const BARE = { '--now-card--border-width': '0px', ...Object.fromEntries(['', '--hover', '--active'].map((how) => [`--now-card--background-color-alpha${how}`, '0'])) };
const grid = { type: 'grid', layout: { 'grid-template-columns': `repeat(6, ${U})`, 'grid-auto-rows': U, gap: '0px' }, styles: { default: { width: times(6), height: times(6) } } };
const inner = { position: 'absolute', left: times(0.5), top: times(0.5), width: times(6), height: times(6) };
const board = repeat('board', view('cells'), [node('place', 'Card Base Container', {
    size: lit('sm'), hideShadow: lit(true), interaction: when(item('disabled'), lit('none'), lit('click')), configAria: map({ button: map({ 'aria-label': item('name') }) }),
}, {
    eventMappings: [on('place', 'sn_card.NOW_CARD#CLICKED', scripts.run('press'))],
    // `grid` makes the frame of the card as large as the place.
    styles: { default: { width: U, height: U, display: 'grid', ...BARE } },
    ...inside([text('place_text', 'p', item('text'), item('css'))]),
})], grid);

const bursts = repeat('bursts', state('burst'), [box('burst_place', [node('burst_film', 'Animation',
    { src: item('src'), tokenId: lit(null), autoplay: lit(true), loop: lit(false) },
    // A part that is hidden when it comes into the page reads no file, so only the last place of the list plays.
    { isHidden: not(item('on')), styles: { default: { display: 'block', width: times(2), height: times(2), margin: `calc(${U} * -0.5) 0 0 calc(${U} * -0.5)` } } })],
{ css: { width: U, height: U } })], grid);

const stage = box('stage', [
    text('disc', 'p', lit('\u200b'), view('disc', 'css')),
    box('board_box', [board], { css: inner }),
    box('burst_box', [bursts], { css: { ...inner, 'pointer-events': 'none', 'z-index': '5' } }),
], { css: { position: 'relative', width: times(7), height: times(7), flex: '0 0 auto' }, props: { ariaRegionName: words('The moon') } });

// ---- the parts beside and over the moon ----

/** A panel over the sky, on a phone. */
const BOXED = { margin: '0 12px 8px', padding: '8px', border: HAIRLINE, 'background-color': COLOR.ground };
const hand = (p, css) => column(`${p}hand`, [
    line(`${p}hand_head`, [note(`${p}hand_label`, TOOLS.hand.label), note(`${p}next_label`, TOOLS.next.label)], { css: { 'justify-content': 'space-between' } }),
    line(`${p}hand_row`, [
        box(`${p}hand_frame`, [text(`${p}hand_pic`, 'p', lit('\u200b'), view('hand', 'css'))],
            { css: { flex: '0 0 auto', border: RULE, 'background-color': COLOR.surface, 'line-height': '0' } }),
        column(`${p}hand_words`, [
            paragraph(`${p}hand_new`, view('hand', 'newText'), big(14, `color: ${COLOR.light};`), { isHidden: not(view('hand', 'isNew')) }),
            paragraph(`${p}hand_name`, view('hand', 'title'), big(20)),
            paragraph(`${p}hand_wants`, view('hand', 'wants'), type(14)),
        ], { gap: '2px', css: { flex: '1 1 120px', 'min-width': '0' } }),
        box(`${p}next_frame`, [text(`${p}next_pic`, 'p', lit('\u200b'), view('next', 'css'))], { css: { flex: '0 0 auto', border: HAIRLINE, 'line-height': '0' } }),
    ], { gap: '12px', align: 'flex-start', css: { 'flex-wrap': 'nowrap', 'min-height': p ? '68px' : '98px' } }),
], { gap: '4px', css, isHidden: view('result', 'shown') });

// The card has 16 px of space at its sides, which a name of ten letters needs.
const centered = (color, extra = '') => `p { margin: 0 -14px; font-size: 14px; line-height: 1.4; text-align: center; white-space: nowrap; color: ${color}; ${extra} }`;
const tool = (name, label, css) => node(`${name}_card`, 'Card Base Container', {
    size: lit('sm'), hideShadow: lit(true), interaction: when(view(name, 'off'), lit('none'), lit('click')), configAria: map({ button: map({ 'aria-label': label }) }),
}, {
    eventMappings: [on(`${name}_card`, 'sn_card.NOW_CARD#CLICKED', scripts.run('tool'))], isHidden: not(view(name, 'shown')),
    styles: { default: { display: 'grid', height: '76px', 'min-width': '0' } },
    ...inside([column(`${name}_body`, [
        box(`${name}_frame`, [text(`${name}_pic`, 'p', lit('\u200b'), view(name, 'css'))], { css: { 'line-height': '0', '--pic': '36px' } }),
        text(`${name}_text`, 'p', view(name, 'label'), css ?? centered(COLOR.ink)),
    ], { gap: '2px', css: { 'align-items': 'center' } })]),
});
const tools = box('tools', [
    tool('pocket', concat(view('pocket', 'label'), lit(' '), view('pocket', 'title'))),
    // While the meteor waits for a press, its name stands on light ground.
    tool('meteor', view('meteor', 'label'), when(view('meteor', 'pressed'), lit(centered(COLOR.ground, `font-weight: 700; background: ${COLOR.ink};`)), lit(centered(COLOR.ink)))),
    tool('rewind', view('rewind', 'label')),
], { type: 'grid', layout: { 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '8px' }, css: { 'min-height': '76px' } });

const wish = box('wish_place', [column('wish', [
    note('wish_title', view('wish', 'title')),
    paragraph('wish_text', view('wish', 'text')),
    node('wish_bar', 'Progress bar', { value: view('wish', 'value'), max: view('wish', 'max'), label: lit(''), size: lit('md'),
        configAria: map({ progressbar: map({ 'aria-label': view('wish', 'text') }) }) }),
    note('wish_progress', view('wish', 'progress')),
], { gap: '4px', css: { 'border-top': HAIRLINE, 'padding-top': '8px' }, isHidden: not(view('wish', 'shown')) })], { css: { 'min-height': '105px' } });

const score = box('score_place', [column('score', [
    note('score_label', 'Score'),
    text('score_number', 'p', view('score', 'text'), view('score', 'css')),
    note('score_goal', view('score', 'goal')),
], { gap: '2px', css: { 'border-top': HAIRLINE, 'padding-top': '8px' }, isHidden: not(view('score', 'shown')) })], { css: { 'min-height': '85px' } });

const result = (p, css) => {
    const r = (key) => view('result', key);
    const count = (key) => line(`${p}${key}_row`, [paragraph(`${p}${key}_label`, r(`${key}Label`)), text(`${p}${key}_number`, 'p', r(key === 'total' ? 'total' : key), view('result', 'css', key))],
        { css: { 'justify-content': 'space-between' } });
    return column(`${p}result`, [
        note(`${p}result_title`, r('title')),
        paragraph(`${p}result_name`, r('name'), big(28, 'line-height: 1.15;')),
        column(`${p}result_counts`, [count('grew'), count('stands'), count('total')], { gap: '6px', css: { 'border-top': HAIRLINE, 'border-bottom': HAIRLINE, padding: '12px 0' } }),
        column(`${p}result_place`, [paragraph(`${p}rank_text`, r('place')), note(`${p}rank_line`, r('placeLine')), note(`${p}best_text`, r('best'))], { gap: '2px' }),
        line(`${p}best_row`, [
            box(`${p}best_frame`, [text(`${p}best_pic`, 'p', lit('\u200b'), r('bestCss'))], { css: { flex: '0 0 auto', 'line-height': '0', '--pic': '56px' } }),
            column(`${p}best_words`, [note(`${p}best_label`, r('bestLabel')), paragraph(`${p}best_name`, r('bestName'))], { gap: '2px' }),
        ], { gap: '12px' }),
        button(`${p}again_button`, END.again, { variant: 'primary', props: { size: lit('lg') } }, scripts.run('again')),
        line(`${p}result_links`, [
            quiet(`${p}sky_button`, END.sky, {}, scripts.run('sky')),
            quiet(`${p}link_moon_tonight`, END.tonight, {}, scripts.run('choose')),
        ], { gap: '8px' }),
        note(`${p}save_text`, r('saveText')),
        button(`${p}save_button`, view('result', 'saveAgain'), { isHidden: not(r('canSaveAgain')) }, scripts.run('save')),
    ], { gap: '12px', css, isHidden: not(r('shown')) });
};

const links = line('links', [
    quiet('change_button', 'Change moon', { isHidden: not(view('links', 'change')) }, windows.open('change_box', 'Change moon')),
    quiet('settings_button', SETTINGS.title, {}, windows.open('settings_box', SETTINGS.title)),
], { gap: '16px', css: { 'margin-top': 'auto' } });

// ---- the two columns ----

const left = column('left', [
    text('sky', 'p', lit('\u200b'), view('sky', 'css')),
    box('sky_side', [text('earth', 'p', lit('\u200b'), view('earth', 'css'))],
        { styles: { default: { position: 'absolute', left: '24px', top: '64px', bottom: '64px', width: '64px', '--earth': '64px', 'pointer-events': 'none' }, queries: gone.queries } }),
    box('line_box', [text('line', 'p', view('line', 'text'), `p { margin: 0; font-size: 20px; line-height: 1.25; text-align: center; text-shadow: 1px 1px #000000, -1px -1px #000000, 1px -1px #000000, -1px 1px #000000; }`)],
        { css: { position: 'relative', 'min-height': '56px', 'max-width': '720px', padding: '0 16px', 'align-items': 'center', 'justify-content': 'center' } }),
    phoneOnly('hand_phone', hand('phone_', BOXED), { position: 'relative', '--pic': '64px' }),
    phoneOnly('result_phone', result('phone_', BOXED), { position: 'relative' }),
    stage,
    box('sunrise_box', [paragraph('sunrise', view('sunrise', 'text'), `p { margin: 0; font-size: 16px; line-height: 1.4; white-space: nowrap; background: ${COLOR.ground}; border: ${HAIRLINE}; padding: 4px 8px; }`, { isHidden: not(view('sunrise', 'shown')) })],
        { css: { position: 'absolute', left: '16px', bottom: '16px' }, phone: { position: 'relative', left: 'auto', bottom: 'auto', margin: '4px 0' } }),
], { gap: '0px', css: { position: 'relative', overflow: 'hidden', 'min-width': '0', 'align-items': 'center', 'justify-content': 'center' } });

const side = column('side', [
    wideOnly('hand_wide', hand('')),
    box('play_parts', [column('play_column', [tools, wish, score], { gap: '16px' })], {}),
    wideOnly('result_wide', result('')),
    links,
    // The player of the sounds draws controls that nobody needs. It starts with no source, because it plays its first one at once.
    box('sound_box', [node('tone_player', 'Audio player', { sources: state('sound'), muted: state('game', 'hush'), autoplay: lit(true), loop: lit(false) })],
        { css: { visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px', position: 'absolute' } }),
], { gap: '16px', css: { position: 'relative', padding: '16px', 'border-left': RULE, 'background-color': COLOR.ground, 'min-width': '0', overflow: 'auto', 'box-sizing': 'border-box' },
    phone: { 'border-left': '0', padding: '12px', overflow: 'visible' } });
// At the end the tools, the wish and the score make way for the result.
side.overrides.composition[1].isHidden = view('result', 'shown');

// ---- windows ----

const flip = (name) => node(`${name}_switch`, 'Toggle', { label: words(name === 'hints' ? 'Hints' : SETTINGS[name].label), size: lit('md'), checked: state('game', 'settings', name), manageChecked: lit(true), labelPosition: lit('end') },
    { eventMappings: [on(`${name}_switch`, 'sn_toggle.NOW_TOGGLE#CHECKED_SET', scripts.run('setting'))] });
/** A small window. The buttons that act on the night close it. */
const sheet = (elementId, children, size = 'sm') => node(elementId, 'Custom modal', { size: lit(size), defer: lit(true) },
    inside([column(`${elementId}_body`, children, { gap: '8px', css: { padding: '0' } })]));
const ask = () => ({ ...windows.open('leave_window', LEAVE.title), conditional: equal(state('game', 'asks'), lit(true)) });
const moon = (key, words_) => [
    button(`moon_${key}`, words_.label, {}, scripts.run('choose'), windows.close('change_box'), ask()),
    note(`moon_${key}_words`, words_.words),
];
const settings = sheet('settings_box', [
    flip('sound'), flip('hints'), flip('calm'),
    button('end_button', SETTINGS.end.label, { props: { disabled: view('result', 'shown') } }, scripts.run('end'), windows.close('settings_box')),
    note('end_words', SETTINGS.end.tip),
]);
const change = sheet('change_box', [...moon('tonight', MOON_KINDS.tonight), ...Object.entries(SHAPES).flatMap(([key, w]) => moon(key, w))], 'md');
const leaveWindow = node('leave_window', 'Custom modal', { size: lit('sm'), defer: lit(true) }, inside([column('leave_body', [
    paragraph('leave_text', LEAVE.words),
    line('leave_actions', [
        button('leave_yes', LEAVE.yes, { variant: 'primary' }, scripts.run('leave'), windows.close('leave_window')),
        button('leave_no', LEAVE.no, {}, windows.close('leave_window')),
    ]),
], { css: { padding: '0' }, gap: '16px' })]));

const heard = scripts.run('loaded'), told = scripts.run('saved');
export const records = page(NAME, {
    route: 'play', props: [SCREEN], links: [go, windows], scripts: scripts.rows,
    first: { game: blank(), here: true, sound: [], burst: [] },
    events: { MACROPONENT_READY: scripts.run('ready'), MACROPONENT_PROPERTY_CHANGED: scripts.run('changed') },
    resources: [
        ours('save_moon', {}, { targets: { [DONE]: told, [FAILED]: told } }),
        ours('tonight', {}, { targets: { [READ]: heard, [UNREAD]: heard } }),
        ours('me', {}, { targets: { [READ]: heard, [UNREAD]: heard } }),
        readPreferences('mine', ['night', 'settings', 'seen', 'glide.polaris.animation_disabled'], heard),
        savePreference('save_night', 'night'), savePreference('save_settings', 'settings'), savePreference('save_seen', 'seen'),
        // A new moon in the sky can change the moon to beat.
        watcher('new_moons', MOONS, 'scoreISNOTEMPTY', again('tonight'), again('me')),
    ],
    body: [box('page_root', [left, side], {
        type: 'grid', layout: { 'grid-template-columns': 'var(--cols)', 'grid-template-rows': 'var(--rows)', gap: '0px', height: '100%' },
        styles: {
            default: { '--u': 'calc(min(620px, 100vh - 176px, 100vw - 352px) / 7)', '--cols': 'minmax(0, 1fr) 320px', '--rows': 'minmax(0, 1fr)',
                width: '100%', height: 'calc(100vh - 56px)', 'min-height': '520px', 'background-color': COLOR.sky },
            queries: [{ queryId: PHONE, value: { '--u': 'calc((100vw - 4px) / 7)', '--cols': 'minmax(0, 1fr)', '--rows': 'auto', height: 'auto', 'min-height': '0' } }],
        },
    })],
    overlays: [
        settings, change, leaveWindow,
    ],
    pageFields: { disable_auto_reflow: true },
});
