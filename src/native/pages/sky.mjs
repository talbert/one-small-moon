// The Night sky: the finished moons of everybody as small round pictures in a black sky. New ones come by themselves.
// What the page shows stands in src/view/pages-view.js, what it does in src/native/includes/moon-sky.js.
import {
    COLOR, DONE, HAIRLINE, ME, MOONS, PAGE, READ, SCREEN, UNREAD, box, button, card, column, concat, data, either, equal, formula, heading, item, line,
    list, lit, map, node, not, note, on, ours, page, paragraph, picture, repeat, scriptsOf, state, strong, tab, tabs, text, type, watcher, words,
} from '../kit.mjs';
import { skyView, mineView, PAGE_SIZE } from '../../view/pages-view.js';
import { sky, dataUri } from '../../art/art.js';

const NAME = 'Small Moon Sky';
const scripts = scriptsOf(NAME, 'page-sky', ['sky_ready', 'sky_answered', 'sky_failed', 'sky_counted', 'sky_tabbed', 'sky_turned', 'sky_fresh',
    'sky_open', 'sky_best', 'sky_almanac', 'sky_act'], { includes: ['moon_sky'] });

/** The stars behind everything. They stay still. */
const STARS = `p{position:absolute;left:0;top:0;right:0;bottom:0;margin:0;font-size:0;background:url("${dataUri(sky(0))}") 0 0/1440px 810px repeat}`;
const behind = (elementId) => text(elementId, 'p', '\u200b', STARS, { styles: { default: { position: 'absolute', inset: '0', 'z-index': '0', 'pointer-events': 'none' } } });
/** A card with no ground and no frame, so that the moon hangs in the sky. */
const BARE = { '--now-card--border-width': '0px', ...Object.fromEntries(['', '--hover', '--active'].map((how) => [`--now-card--background-color-alpha${how}`, '0'])) };

const moonCard = (p) => card(`${p}_card`, item('label'), [
    text(`${p}_picture`, 'p', '\u200b', item('css'), { styles: { default: { 'align-self': 'center' } } }),
    strong(`${p}_name`, item('name')),
    line(`${p}_who`, [
        node(`${p}_face`, 'Avatar', { userName: item('grower'), size: lit('sm'), presence: lit(null), interaction: lit('none'), hideTooltip: lit(true) }),
        paragraph(`${p}_grower`, item('growerText'), type(14)),
    ]),
    note(`${p}_points`, item('points')),
], { styles: { default: BARE } }, scripts.run('sky_open'));

/** The moons of one tab: the wait, the empty sky, the grid and the pages. */
const moons = (p, label) => {
    const is = (value) => equal(state('view', 'state'), lit(value));
    return [
        note(`${p}_count`, state('view', 'count'), { isHidden: not(is('ready')) }),
        node(`${p}_loader`, 'Skeleton Loader Custom', { shape: lit('rectangle'), lines: lit(6) }, { isHidden: not(is('loading')) }),
        column(`${p}_empty`, [
            picture(`${p}_empty_moon`, state('view', 'empty', 'picture'), words('A bare moon with one rabbit asleep on it'), 240),
            heading(`${p}_empty_title`, state('view', 'empty', 'title'), 2),
            paragraph(`${p}_empty_words`, state('view', 'empty', 'words')),
            button(`${p}_empty_button`, state('view', 'empty', 'button'), { variant: 'primary' }, scripts.run('sky_act')),
        ], { css: { 'align-items': 'center', padding: '24px 0' }, isHidden: not(either(is('empty'), is('failed'))) }),
        repeat(`${p}_moons`, state('view', 'moons'), [moonCard(p)], { type: 'grid',
            layout: { 'grid-template-columns': 'repeat(auto-fill, minmax(160px, 1fr))', gap: '24px 16px' } }),
        node(`${p}_pages`, 'Pagination control', { total: state('view', 'total'), pageSizes: lit([PAGE_SIZE]), selectedPageSize: lit(PAGE_SIZE), hidePageSizeControl: lit(true),
            selectedPage: state('ask', 'page'), configAria: lit({ nav: { 'aria-label': `More moons, ${label}` } }) },
        { isHidden: not(state('view', 'paged')), eventMappings: [on(`${p}_pages`, 'sn_pagination_cont.NOW_PAGINATION_CONTROL#SELECTED_PAGE_SET', scripts.run('sky_turned'))] }),
    ];
};

// ---- Mine: the numbers of the player, the calendar of nights and the charts ----

const tile = (name, label, value, ...targets) => card(`tile_${name}`, words(label), [note(`tile_${name}_label`, label), paragraph(`tile_${name}_value`, value, type(28, 'font-weight: 700;'))],
    { styles: { default: { flex: '1 1 140px' } } }, ...targets);

const from = () => list(map({ allowRealTime: lit(true), dataCategories: lit(['trend', 'group', 'simple']), filterQuery: lit(`grower${ME}`), id: lit('my_moons'),
    isDatabaseView: lit(false), label: words('Moons'), reportSourceSysId: lit(null), sourceType: lit('table'), tableOrViewName: lit(MOONS) }));
const WHOLE = { customFormat: true, rounding: 'HALF_UP', decimalPrecision: 0, abbreviationEnabled: false, numberInTooltipsEnabled: true, thousandSeparatorEnabled: true };
const measure = (aggregateFunction, label) => list(map({ aggregateFunction: lit(aggregateFunction), ...(aggregateFunction === 'COUNT' ? {} : { aggregateField: lit('score') }),
    axisId: lit('primary'), dataSource: lit('my_moons'), id: lit('measure_1'), label: words(label), numberFormat: lit(WHOLE) }));
const daily = { groupBy: lit(null), numberOfPeriods: lit(3), trendBy: lit({ trendByFields: [{ field: 'sys_created_on', metric: 'measure_1' }], trendByFrequency: 'date', trendByMinuteInterval: null }) };
/** A chart draws nothing while its part has no height. */
const chart = (elementId, component, title, metrics, more) => column(`${elementId}_box`, [note(`${elementId}_title`, title), node(elementId, component, {
    dataSources: from(), metrics, headerTitle: words(title), showHeader: lit(false), sortBy: lit('value'), sortByOrder: lit('desc'), colorConfig: lit({ type: 'default' }),
    followFilters: lit(false), enableDrilldown: lit(false), applyDateRange: lit(false), ...more,
}, { styles: { default: { height: '280px', width: '100%' } } })], { css: { border: HAIRLINE, padding: '8px', flex: '1 1 340px', 'min-width': '0' } });

const has = not(state('mine', 'has'));
const numbers = line('mine_numbers', [
    tile('nights', 'Nights', state('mine', 'nights')),
    tile('best', 'Best moon', state('mine', 'best'), scripts.run('sky_best')),
    tile('found', 'Things found', state('mine', 'found'), scripts.run('sky_almanac')),
], { css: { gap: '16px' }, isHidden: has });
const story = column('mine_story', [
    line('mine_row', [
        column('calendar_part', [
            heading('calendar_heading', 'Your nights', 2),
            text('calendar_picture', 'p', '\u200b', state('mine', 'calendar', 'css')),
            note('calendar_text', state('mine', 'calendar', 'text')),
            note('calendar_key', 'A square is a day, a column is a week. Brighter means more nights.'),
        ], { css: { flex: '1 1 340px', 'min-width': '0' } }),
        column('grown_part', [
            heading('grown_heading', 'What you have grown', 2),
            repeat('grown_rows', state('mine', 'grown'), [line('grown_row', [
                text('grown_picture', 'p', '\u200b', item('css')),
                node('grown_bar', 'Progress bar', { label: item('label'), value: item('value'), max: lit(100), size: lit('sm') }, { styles: { default: { flex: '1 1 160px' } } }),
            ], { css: { 'flex-wrap': 'nowrap', gap: '12px' } })], { layout: { 'flex-direction': 'column', gap: '8px' } }),
        ], { css: { flex: '1 1 340px', 'min-width': '0' } }),
    ], { align: 'flex-start', css: { gap: '32px' } }),
    line('mine_charts', [
        chart('nights_chart', 'Column', 'Nights each day', measure('COUNT', 'Nights'), { ...daily, extensionType: lit('bar'), showLegend: lit(false) }),
        chart('best_chart', 'Line', 'Best points each day', measure('MAX', 'Best points'), { ...daily, extensionType: lit('line'), showMarkers: lit(true), showLegend: lit(false) }),
    ], { align: 'stretch', css: { gap: '16px' } }),
], { gap: '24px', isHidden: has });

const skyTabs = tabs('sky_tabs', 'Which moons', [
    tab('tonight', 'Tonight', 'star-outline', moons('tonight', 'tonight')),
    tab('all', 'All time', 'globe-outline', moons('all', 'all time')),
    tab('mine', 'Mine', 'user-outline', [numbers, ...moons('mine', 'yours'), story]),
], { targets: [scripts.run('sky_tabbed')] });

export const records = page(NAME, {
    route: 'sky', props: [SCREEN], scripts: scripts.rows,
    first: { ask: { tab: 'tonight', page: 0, round: 0 }, view: skyView('tonight', 'loading'), mine: mineView(null, '2026-01-01') },
    resources: [
        ours('sky', { tab: state('ask', 'tab'), page: state('ask', 'page'), limit: lit(PAGE_SIZE), round: state('ask', 'round') },
            { targets: { [READ]: scripts.run('sky_answered'), [UNREAD]: scripts.run('sky_failed') } }),
        ours('me', { round: state('ask', 'round') }, { targets: { [READ]: scripts.run('sky_counted') } }),
        watcher('new_moons', MOONS, 'scoreISNOTEMPTY', scripts.run('sky_fresh')),
    ],
    events: { MACROPONENT_READY: scripts.run('sky_ready'), MACROPONENT_PROPERTY_CHANGED: scripts.run('sky_ready') },
    body: [box('page_root', [
        behind('sky_stars'),
        column('sky_content', [heading('page_heading', 'Night sky', 1), skyTabs], { css: { ...PAGE, position: 'relative', 'z-index': '1' } }),
    ], { css: { position: 'relative', background: COLOR.sky, 'min-height': 'calc(100vh - 56px)', width: '100%' } })],
});
