// The small parts of a page, in the look of the design system: dark ground, light ink, 1 px rules, square corners, sizes 12, 14, 16, 20 and 28.
import { box, concat, inside, lit, node, on, words, PHONE } from './core.mjs';

/** The colors of the game as text for css. No other color. A page is dark for everybody, so they are fixed values. */
export const COLOR = {
    sky: '#000000', ground: '#111111', surface: '#1E1E1E', faint: '#4A4A4A', moon: '#5C5C5C', muted: '#9A9A9A', pale: '#B0B0B0', ink: '#EDEDED', white: '#FFFFFF',
    leaf: '#1F6B3A', green: '#5CC98A', deep: '#1D44B8', blue: '#7FA0FF', plum: '#7A2FA8', violet: '#C9A0F0', alarm: '#B3261E', red: '#FF6B5E', light: '#FFD75E',
};
export const RULE = `1px solid ${COLOR.ink}`;
export const HAIRLINE = `1px solid ${COLOR.faint}`;
/** The frame around a panel. */
export const FRAME = { border: RULE, padding: '16px' };
/** The space around a whole page. */
export const PAGE = { padding: '16px', 'max-width': '1456px', margin: '0 auto', width: '100%', 'box-sizing': 'border-box' };

/** Children under each other: column('id', [children], { gap: '8px', css: { flex: '1 1 320px' }, phone: { ... }, isHidden }). */
export const column = (elementId, children, { css, gap = '12px', ...more } = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'column', gap }, css, ...more });
/** Children beside each other. They go to a new line when there is no room. */
export const line = (elementId, children, { css, gap = '8px', align = 'center', ...more } = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', 'align-items': align, gap }, css, ...more });

const text_ = (value) => (typeof value === 'string' ? words(value) : value);
/** The css of a text: type(20, 'font-weight: 700;'). The part puts its own mark only before the first rule, so there is one rule. */
export const type = (size, more = '') => `p { margin: 0; font-size: ${size}px; line-height: 1.4; font-variant-numeric: tabular-nums; ${more} }`;
/** A text with any tag and any css. The css can be a binding, such as state('view', 'css'). It can draw pictures and move. */
export const text = (elementId, tag, value, css, more) => node(elementId, 'Stylized text',
    { tag: lit(tag), text: text_(value), css: typeof css === 'string' ? lit(css) : css }, more);
/** A line of 16 px. `value` is a text or a binding. */
export const paragraph = (elementId, value, css = type(16), more = {}) => text(elementId, 'p', value, css, more);
/** A bold line of 16 px. */
export const strong = (elementId, value, more) => paragraph(elementId, value, type(16, 'font-weight: 700;'), more);
/** A quiet line of 14 px in gray. */
export const note = (elementId, value, more) => paragraph(elementId, value, type(14, `color: ${COLOR.muted};`), more);
/** A real heading of level 1 to 4. A page has one of level 1. */
export const heading = (elementId, label, level = 2, more) => node(elementId, 'Heading',
    { label: text_(label), level: lit(String(level)), variant: lit(`header-${{ 1: 'primary', 2: 'secondary' }[level] ?? 'tertiary'}`), hasNoMargin: lit(true) }, more);

/** A button: button('again', 'Grow another moon', { variant: 'primary', isHidden, props: { disabled } }, scripts.run('again')). One primary button for a screen. */
export const button = (elementId, label, { variant = 'secondary', props = {}, ...more } = {}, ...targets) => node(elementId, 'Button',
    { label: text_(label), variant: lit(variant), size: lit('md'), ...props },
    { eventMappings: targets.length ? [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', ...targets)] : [], ...more });
const place = (href) => (typeof href === 'string' ? lit(href) : href);
/** An underlined link to an address: link('scores', 'Night sky', `${HOME}/sky`). The browser loads the page new. For a page of the game with no reload take quiet(). */
export const link = (elementId, label, href, { opensWindow = false, props = {}, ...more } = {}) => node(elementId, 'Text link',
    { label: text_(label), href: place(href), underlined: lit(true), variant: lit('primary'), opensWindow: lit(opensWindow), ...props }, more);
/** A small button that looks like a link: quiet('to_sky', 'See it in the sky', {}, go.send({ route: 'sky' })). */
export const quiet = (elementId, label, { props = {}, ...more } = {}, ...targets) => node(elementId, 'Button bare',
    { label: text_(label), variant: lit('tertiary'), size: lit('md'), ...props },
    { eventMappings: targets.length ? [on(elementId, 'sn_button.NOW_BUTTON_BARE#CLICKED', ...targets)] : [], ...more });
/** A card that a player can press. It is a real button for the keyboard; `name` is what a screen reader says. */
export const card = (elementId, name, children, { props = {}, ...more } = {}, ...targets) => node(elementId, 'Card Base Container',
    { size: lit('sm'), interaction: lit('click'), hideShadow: lit(true), configAria: { type: 'MAP_CONTAINER', container: { button: { type: 'MAP_CONTAINER', container: { 'aria-label': text_(name) } } } }, ...props },
    { eventMappings: targets.length ? [on(elementId, 'sn_card.NOW_CARD#CLICKED', ...targets)] : [], ...more, ...inside(children) });
/** A picture of a fixed size: a data address or a file of the platform. `src` and `alt` can be bindings. */
export const picture = (elementId, src, alt, size = 64, more = {}) => node(elementId, 'Image',
    { src: place(src), alt: text_(alt), fit: lit('contain'), position: lit('center center'), width: lit(size), height: lit(size) },
    { styles: { default: { flex: '0 0 auto', width: `${size}px` } }, ...more });

/** Tabs that stand on the page: tab('mine', 'Mine', 'user-outline', [children]). Only the open tab is on the page. */
export const tab = (id, label, icon, children) => ({ id, label, icon, children });
/** `selected` binds the open tab to the state. `targets` hear UXF_TAB_SET#TAB_SELECTED. */
export const tabs = (elementId, label, entries, { selected, targets = [], ...more } = {}) => node(elementId, 'Tabs',
    { items: lit([]), ariaLabel: text_(label), ...(selected ? { selectedTab: selected } : {}) }, {
        items: entries.map(({ id, label: name, icon }, i) => ({ icon, id, label: words(name), order: (i + 1) * 100, type: 'local' })),
        eventMappings: targets.length ? [on(elementId, 'now_uxf_tab_set.UXF_TAB_SET#TAB_SELECTED', ...targets)] : [],
        // The body of a tab is drawn as inline, so its padding takes no space without `display: block`.
        overrides: { composition: entries.map(({ id, children }) => column(id, children, { slot: id, name: id, css: { display: 'block', padding: '16px 0' }, gap: '16px' })), layout: null }, ...more,
    });
/** Children that go into named slots of their parent have no layout of their own: node('x', 'Accordion', {}, slotted([...])). */
export const slotted = (children) => ({ overrides: { composition: children } });
/** Hides a part on a page of 640 px or less. */
export const wideOnly = { queries: [{ queryId: PHONE, value: { display: 'none' } }] };
/** Joins texts, numbers and bindings to one text. */
export const joined = (...values) => concat(...values.map(text_));
