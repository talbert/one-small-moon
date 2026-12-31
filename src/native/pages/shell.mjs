// The experience on the Portal App Shell: address, landing page, header, dark theme, logo, tab icon and font.
// Our own theme works only on this shell, and only with an empty parent_app.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { APP, SCOPE, SHELL, id, row } from '../kit.mjs';

const NAME = 'One Small Moon';
const PORTAL_CATEGORY = 'e1015c1e737a2010f0ca1e666bf6a78c';
const DEFAULT_THEME = 'a309795273230010fd843c78caf6a724';
const REGISTRY = id('sys_ux_page_registry', NAME);

// ---- the header ----

const route = (name) => ({ type: 'route', value: { route: name, fields: {} } });
const label = (message) => ({ translatable: true, message });
/** One link of the header. Only these icons are known to draw here: see docs/BUILD.md. */
const link = (message, name, icon, position) => ({ label: label(message), icon, type: 'navigation', primaryDisplay: 'both', position, value: route(name) });
const LINKS = [['Play', 'play', 'play-outline'], ['Almanac', 'almanac', 'document-outline'], ['Night sky', 'sky', 'star-outline']];
/**
 * The header does not draw the item at collapsingMenuId: its children go to the menu of the user. So the first item is that menu.
 * The header keeps 280 px for a search that is off, so with its links it is wider than a phone. A page that is used on a phone
 * needs its own links to the other pages.
 */
export const HEADER = {
    privatePage: {
        userPrefsEnabled: false, searchEnabled: false, notificationsEnabled: false, currentScreenLinkConfiguration: {}, logoRoute: route('play'),
        globalTools: { collapsingMenuId: 0, secondaryItems: [], primaryItems: [
            { label: label('User menu'), icon: 'user-group-outline', type: 'menu', primaryDisplay: 'both', position: 0, value: { children: [
                { label: label('Log out'), icon: 'open-link-outline', type: 'navigation', primaryDisplay: 'both', position: 0,
                    value: { type: 'external', opensWindow: false, value: { href: '/logout.do' } } }] } },
            ...LINKS.map(([message, name, icon], i) => link(message, name, icon, 10 + i)),
        ] },
    },
    publicPage: { menuEnabled: false, searchEnabled: false, logoRoute: route('play'), actionButtons: [] },
};
const FOOTER = { public_page: { enable_footer_topbar: false, footer_topbar_options: {}, enable_footer_bar: false, footer_bar_options: {} } };

/** One setting of the experience. The install runs no rule, so unique_name and required_translations are written here. */
const setting = (name, type, value, texts = []) => row('sys_ux_page_property', name, {
    page: REGISTRY, name, type, order: 1000, sys_domain: 'global', sys_domain_path: '/', unique_name: `${SCOPE}.${REGISTRY}.root.global.${name}`,
    required_translations: texts.map((message) => ({ message, code: '', comment: '' })), value: type === 'json' ? JSON.stringify(value, null, 4) : String(value) });

const experience = [
    row('sys_ux_app_config', NAME, { name: NAME, active: true, description: 'A small and friendly puzzle about a moon where things grow',
        landing_path: 'play', disable_auto_reflow: false, encode_query_string: false }),
    row('sys_ux_page_registry', NAME, { title: NAME, active: true, path: 'small-moon', root_macroponent: SHELL, parent_app: '', admin_panel: APP(), admin_panel_table: 'sys_ux_app_config',
        auth_routes: JSON.stringify({ custom404: 'not-found', custom403: 'no-access' }) }), // see lost.mjs
    row('sys_ux_registry_m2m_category', NAME, { page_registry: REGISTRY, experience_category: PORTAL_CATEGORY, order: 1000 }),
    setting('chrome_header', 'json', HEADER, ['User menu', 'Log out', ...LINKS.map(([message]) => message)]),
    setting('chrome_footer', 'json', FOOTER),
];

// ---- the theme: the dark side of the design system, for everybody ----

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
const [BLACK, GROUND, SURFACE, FAINT, MUTED, INK, WHITE] = ['#000000', '#111111', '#1E1E1E', '#4A4A4A', '#9A9A9A', '#EDEDED', '#FFFFFF'].map(rgb);
const [BLUE, RED, GREEN, YELLOW] = ['#7FA0FF', '#FF6B5E', '#5CC98A', '#FFD75E'].map(rgb);
// The stock theme takes its colors from one ramp: 0 is the ground, 7 a line, 9 quiet text and 18 text. So a turned ramp makes all parts dark.
const RAMP = [GROUND, SURFACE, SURFACE, FAINT, FAINT, FAINT, FAINT, MUTED, MUTED, MUTED, MUTED, MUTED, INK, INK, INK, INK, INK, INK, INK, WHITE, WHITE, WHITE];
const each = (value, ...names) => Object.fromEntries(names.map((name) => [name, value]));
const NAV = '--now-canvas-nav-item--simple-nav--';
const LINK = '--now-canvas-nav-item--simple-link-nav--';
const BAR = '--now-canvas-header-container';
export const THEME = {
    '--now-font-family': '"Source Sans 3", "Segoe UI", sans-serif',
    ...Object.fromEntries(RAMP.map((value, i) => [`--now-color--neutral-${i}`, value])),
    // 1 is the ground of a primary button, with neutral-0 as its text. 0 is the ground of a chosen thing.
    // So the one primary button is light with black words.
    ...Object.fromEntries([['primary', INK], ['secondary', BLUE], ['interactive', BLUE]].flatMap(([name, one]) => [SURFACE, one, WHITE, WHITE].map((value, i) => [`--now-color--${name}-${i}`, value]))),
    ...each(GROUND, '--now-color_background--primary', '--now-color_focus-ring_shadow', '--now-canvas-footer--background-color', '--now-window--background-color'),
    ...each(BLACK, `${BAR}--background-color`),
    '--now-canvas-header-logo--tall--height': '2rem',
    ...each(SURFACE, '--now-color_background--secondary', '--now-color_background--tertiary', `${NAV}background-color--hover`),
    ...each(INK, '--now-color_text--primary', '--now-color_text--secondary', '--now-color_border--primary', '--now-color_divider--primary',
        '--now-canvas-header-text--primary--color', `${NAV}color`, `${NAV}color--hover`, `${NAV}color--active`, `${LINK}color`, `${LINK}color--hover`, `${LINK}color--active`,
        '--now-text-link--primary--color', '--now-text-link--secondary--color', '--now-color_focus-ring',
        '--now-button--secondary--border-color', '--now-button--secondary--border-color--hover', '--now-button--secondary--border-color--active',
        '--now-button--primary--border-color', '--now-window--border-color', '--now-toggle_handle--background-color', '--now-toggle_handle--background-color--checked'),
    ...each(MUTED, '--now-color_text--tertiary', '--now-button--tertiary--color'),
    // A tertiary button is one that does nothing now, such as a tool with no use left.
    ...each(FAINT, '--now-button--tertiary--border-color'),
    ...each(BLUE, '--now-toggle_track--background-color--checked', '--now-toggle_track--background-color--checked_hover'),
    ...each(FAINT, `${BAR}-border--color`, '--now-color_border--secondary', '--now-color_border--tertiary', '--now-color_divider--secondary', '--now-color_divider--tertiary',
        '--now-canvas-footer--border-top-color'),
    ...each(BLUE, '--now-text-link--primary--color--hover', '--now-text-link--secondary--color--hover'),
    ...Object.fromEntries(Object.entries({ critical: RED, positive: GREEN, warning: YELLOW, info: BLUE }).map(([name, value]) => [`--now-color_alert--${name}-2`, value])),
    // The stock theme gives these three a color of its own, which is too light here: the ground of a highlighted value (light words on
    // pale yellow), the veil behind a window (it was white) and the line under the open tab (a green that no other part has).
    ...Object.fromEntries(['critical', 'high', 'warning', 'moderate', 'positive', 'info', 'low'].map((name) => [`--now-highlighted-value--tertiary_${name}--background-color`, SURFACE])),
    ...each(BLACK, '--now-modal_overlay--background-color'),
    ...each(BLUE, '--now-color_selection--primary-2'),
    ...each('0', ...['actionable', 'container', 'button', 'messaging', 'window', 'form-field', 'indicator', 'menu', 'form-control_handle', 'form-control_track']
        .map((name) => `--now-${name}--border-radius`)),
};
const THEME_ROW = id('sys_ux_theme', NAME);

// ---- the files of the theme ----

const fileOf = (file) => readFileSync(new URL(`../assets/${file}`, import.meta.url));
const hashOf = (bytes) => createHash('sha256').update(bytes).digest('hex');
/**
 * The platform gives out a file under the id and the date of its asset, and keeps it in its cache. An install with a new picture changes
 * neither of them, so everybody would go on seeing the old one. So a picture has an id of its contents: a new picture is a new asset.
 */
const picture = (key) => `${key}/${hashOf(fileOf(`${key}.svg`)).slice(0, 8)}`;
const CHUNK = 933336; // the size that the build tool uses for its own files
/**
 * A theme asset has no field for its file. The file is an attachment, in two parts at least: the head of the zip, then the rest.
 * The build tool drops attachments that Record() makes, with no message. So these rows ship as XML files in metadataDir:
 * `node scripts/make-theme-files.mjs` writes them, and the build runs it.
 */
function asset(key, name, category, file, mime) {
    const bytes = fileOf(file);
    const zip = gzipSync(bytes, { level: 9 });
    zip.fill(0, 4, 8); // no time, so that each build gives the same bytes
    zip[9] = 255; // no name of a computer kind
    const owner = row('sys_ux_theme_asset', key, { name, category });
    const attachment = id('sys_attachment', key);
    const rest = zip.subarray(10).toString('base64');
    if (rest.length > CHUNK) throw new Error(`${file} is too large for one part.`);
    return [owner,
        row('sys_attachment', key, { table_name: 'sys_ux_theme_asset', table_sys_id: owner.sys_id, file_name: file.split('/').pop(), content_type: mime,
            compressed: true, chunk_size_bytes: 700000, size_bytes: bytes.length, size_compressed: zip.length, state: 'pending',
            hash: hashOf(bytes) }),
        ...[zip.subarray(0, 10).toString('base64'), rest].map((text, position) => row('sys_attachment_doc', `${key}/${position}`, {
            sys_attachment: attachment, position, length: text.length, data: text })),
    ];
}
/** The rows of each file: the asset first, then its attachment and the parts. */
export const themeFiles = () => [
    asset(picture('logo'), 'One Small Moon logo', 'image', 'logo.svg', 'image/svg+xml'),
    asset(picture('favicon'), 'One Small Moon tab icon', 'image', 'favicon.svg', 'image/svg+xml'),
    asset('regular', 'Source Sans 3', 'font', 'fonts/SourceSans3-Regular.woff2', 'font/woff2'),
    asset('bold', 'Source Sans 3', 'font', 'fonts/SourceSans3-Bold.woff2', 'font/woff2'),
];
const uses = (key, properties, file = key) => row('sys_ux_theme_m2m_asset', key, { theme: THEME_ROW, asset: id('sys_ux_theme_asset', file), properties });
const weight = (value) => ({ 'font-style': 'normal', 'font-weight': value });

const look = [
    row('sys_ux_theme', NAME, { name: NAME, active: true, parent: DEFAULT_THEME, sys_domain: 'global', theme: JSON.stringify(THEME, null, 4) }),
    row('m2m_app_config_theme', NAME, { ux_app_configuration: APP(), theme: THEME_ROW, order: 100, sys_domain: 'global' }),
    uses('logo', { position: 'header_logo' }, picture('logo')),
    uses('favicon', { position: 'favicon' }, picture('favicon')),
    uses('regular', weight('400')),
    uses('bold', weight('700')),
];

export const records = [...experience, ...look];
