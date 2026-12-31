// The base of the page builders: ids, values, targets, nodes and pages. Import it from ../kit.mjs, not from here.
// Nothing in this folder talks to an instance. A file in src/native/pages exports `records`, a list of rows.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { closure } from '../../../scripts/build-includes.mjs';

/** The scope of the app. Our own names start with it: `${SCOPE}.moon_view`. */
export const SCOPE = 'x_906694_smallmoon';
/** The Portal App Shell. Every page stands under it. */
export const SHELL = '1e3d29d9ff9c321033b2ffffffffffa2';
/** The address of the game. `${HOME}/play` is the play page. */
export const HOME = '/x/906694/small-moon';
const PAGE_TEMPLATE = '19be392623033300f4b4c50947bf65ba';
const DEFAULT_LAYOUT = '5832fd4d53c31010e6bcddeeff7b12db';

// ---- ids ----

/** Every id that id() has made: id -> { table, name }. The build looks if each one stands on a row of that table. */
export const made = new Map();
const isId = (name) => /^[0-9a-f]{32}$/.test(name);
/** The sys_id of our own row: id('sys_ux_macroponent', 'Small Moon Play'). Any name works. An id of 32 characters comes back as it is. */
export function id(table, name) {
    if (!name || typeof name !== 'string') throw new Error(`id() needs a name for ${table}.`);
    if (isId(name)) return name;
    const key = createHash('md5').update(`${SCOPE}/${table}/${name}`).digest('hex');
    made.set(key, { table, name });
    return key;
}
const parts = JSON.parse(readFileSync(new URL('../parts.json', import.meta.url), 'utf8'));
/** The id of a component of the platform, by its name in parts.json: part('Button'). An unknown name stops the build. */
export const part = (label) => {
    if (!parts[label]) throw new Error(`parts.json has no component "${label}".`);
    return parts[label];
};
/** One row: row('sys_ux_event', 'MY_EVENT', { event_name: 'MY_EVENT' }). The name makes its id. */
export const row = (table, name, fields) => ({ table, sys_id: id(table, name), fields });
/** The text of a file in src/native: source('scripts/play/press.js'). */
export const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// ---- values ----

/** A fixed value of any kind. */
export const lit = (value) => ({ type: 'JSON_LITERAL', value });
/** A text that people read. The platform can translate it. */
export const words = (message, comment = '') => ({ type: 'TRANSLATION_LITERAL', value: { code: null, comment, message } });
/** A value of the page state: state('view', 'line'). */
export const state = (...address) => ({ type: 'STATE_BINDING', binding: { address } });
/** The answer of a data resource: data('tonight', 'output', 'data', 'name'). */
export const data = (...address) => ({ type: 'DATA_OUTPUT_BINDING', binding: { address } });
/** An input of the page, such as a field of its address: prop('id'). */
export const prop = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'props' } });
/** The user: session('user', 'fullName'). */
export const session = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'session' } });
/** A value that an event brings, for the payload of a target. */
export const payload = (...address) => ({ type: 'EVENT_PAYLOAD_BINDING', binding: { address } });
/** A key of the item of the Repeater around this node. With no key: the whole item. */
export const item = (...address) => ({ type: 'REPEATER_ITEM_BINDING', binding: { address, category: 'value' } });
/** An object whose values can be bindings: map({ progressbar: map({ 'aria-label': state('x') }) }). */
export const map = (container) => ({ type: 'MAP_CONTAINER', container });
/** A list whose entries can be bindings. */
export const list = (...container) => ({ type: 'LIST_CONTAINER', container });
/** A calculation of the platform with a list of operands, such as CONCAT or IF. */
export const formula = (operator, ...operands) => ({ type: 'CLIENT_TRANSFORM', transform: { operator, operands: list(...operands) } });
/** Joins texts and numbers. An object in it makes the whole text empty: bind its last value. */
export const concat = (...values) => formula('CONCAT', ...values);
/** One value or the other. */
export const when = (condition, yes, no) => formula('IF', condition, yes, no);
export const compare = (left, operator, right) => ({ type: 'BINARY', operation: { left, operator, right } });
export const equal = (left, right) => compare(left, 'EQUAL', right);
export const either = (left, right) => compare(left, 'OR', right);
export const both = (left, right) => compare(left, 'AND', right);
export const not = (operand) => ({ type: 'UNARY', operation: { operand, operator: 'NOT' } });
/**
 * One value for a wide page and one for a narrow page (640 px or less, see page()). It also fits `isHidden`.
 * `default` and `queries` stand inside `value`. Without that key the page is white with no message.
 */
export const onPhone = (wide, narrow) => ({ type: 'CLIENT_RESPONSIVE_QUERY', value: { default: wide, queries: [{ queryId: PHONE, value: narrow }] } });
/** The name of the one break that page() makes, 640 px when the page says nothing else. Use it in `styles`: { default: {...}, queries: [{ queryId: PHONE, value: {...} }] }. */
export const PHONE = 'custom_ff_1';

// ---- targets and handlers ----

const target = (type, more) => ({
    broker: null, clientScript: null, conditional: null, declarativeAction: null, event: null, operation: null, targetId: null, type, ...more,
});
/** Runs a client script of the page. `scriptId` comes from scriptsOf().run, which most pages use instead. */
export const run = (scriptId, more) => target('CLIENT_SCRIPT', { clientScript: { payload: lit({}), sysId: id('sys_ux_client_script', scriptId) }, ...more });
/** Sends an event. `apiName` is the full name, `sysId` its sys_ux_event row. */
export const send = (apiName, sysId, value = lit({}), more) => target('EVENT', { event: { apiName, sysId, payload: value }, ...more });
/** Changes one value of the page state with no script. `more` can hold a `conditional`. */
export const setState = (name, value, more) => send('sn_uxf.MACROPONENT_STATE_UPDATE_REQUESTED', '32408b42ff7a10109046e490703bf176',
    map({ propName: lit(name), value }), more);
/** Asks a data resource of the page: 'REFRESH' for a read, 'EXECUTE' for a change. `again()` in data.mjs is shorter. */
export const call = (elementId, dataBrokerId, operationName, value = lit({}), more) => target('DATABROKER_OP', {
    operation: { dataBrokerId, operationName, parentResourceId: elementId, payload: value }, ...more });

const named = (key, targets) => targets.map((t, i) => ({ ...t, targetId: t.targetId ?? `${key}_${i + 1}` }));
const keyOf = (elementId, apiName) => `${elementId}_${apiName.split(/[#.]/).pop().toLowerCase()}`;
/** A handler on a component: on('start', 'sn_button.NOW_BUTTON#CLICKED', scripts.run('start')). */
export const on = (elementId, apiName, ...targets) => ({
    eventMappingId: keyOf(elementId, apiName), isConfiguration: false, offRowStorageId: null, sourceEventApiName: apiName,
    sourceEventCorrelationId: null, sourceEventDefinition: { apiName, id: null, type: 'UXEVENT' }, sourceEventSysId: null,
    targets: named(keyOf(elementId, apiName), targets),
});

// ---- nodes ----

const label = (elementId) => elementId.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
/**
 * A part of the platform: node('best_bar', 'Progress bar', { value: state('x') }, { eventMappings, isHidden, styles, slot }).
 * `styles` is { default: { css }, queries: [{ queryId: PHONE, value: { css } }] }. An elementId may stand on a page only once.
 */
export const node = (elementId, component, propertyValues = {}, more = {}) => ({
    definition: { id: part(component), type: component === 'Tabs' ? 'MACROPONENT_VIEWPORT' : 'MACROPONENT' }, elementId,
    elementLabel: label(elementId), eventMappings: [], isHidden: lit(null), preset: null, propertyValues, slot: null, styles: null, ...more,
});
/** Puts children into a node that draws them, such as a card: node('c', 'Card Base Container', {...}, { ...inside([...]) }). */
export const inside = (children, type = 'flex', styles = { 'flex-direction': 'column' }) => ({
    overrides: {
        composition: children,
        // Without `version` every child is 0 by 0 px.
        layout: { default: { children: null, items: children.map((c) => ({ element_id: c.elementId, styles: {} })), root: null,
            rules: null, styles, type }, version: '3.1.0' },
    },
});
// A Container draws two elements. `css` goes to the outer one, and the children stand in the inner one, which reads only `layout`.
// So a word about the place of the children in `css` moves to `layout` here.
const OF_CHILDREN = ['gap', 'flex-wrap', 'flex-direction', 'align-items', 'justify-content', 'grid-template-columns', 'grid-template-rows'];
/** A Container with children. `phone` is css for a page of 640 px or less. It cannot change how the children stand: give them a width instead. */
export const box = (elementId, children, { type, layout = { 'flex-direction': 'column' }, css, phone, props = {}, ...more } = {}) => {
    const all = Object.entries(css ?? {});
    const outer = Object.fromEntries(all.filter(([key]) => !OF_CHILDREN.includes(key)));
    const styles = Object.keys(outer).length || phone ? { default: outer, ...(phone ? { queries: [{ queryId: PHONE, value: phone }] } : {}) } : null;
    return node(elementId, 'Container', props, {
        styles, ...more, ...inside(children, type, { ...layout, ...Object.fromEntries(all.filter(([key]) => OF_CHILDREN.includes(key))) }),
    });
};
/**
 * Repeats its children for each entry of a list. For a grid: { type: 'grid', layout: { 'grid-template-columns': 'repeat(6, 1fr)', gap: '4px' } }.
 * A press inside it brings the entry to the script as event.context.item.value.
 */
export const repeat = (elementId, repeatWith, children, { type, layout, ...more } = {}) => ({
    definition: { id: 'REPEATER', type: 'REPEATER' }, elementId, elementLabel: label(elementId), eventMappings: [], isHidden: lit(null),
    preset: null, propertyValues: {}, repeatWith, slot: null, styles: null, ...more, ...inside(children, type, layout),
});

// ---- scripts of a page ----

/**
 * The client scripts of a page, one file for each: src/native/scripts/<folder>/<name>.js holds `function handler({ api, event, helpers, imports }) {...}`.
 *   const scripts = scriptsOf('Small Moon Play', 'play', ['ready', 'press'], { includes: ['moon_control'] });
 *   page(..., { scripts: scripts.rows, events: { MACROPONENT_READY: scripts.run('ready') } })
 * `includes` are names of scripts/build-includes.mjs. The includes that they use come along by themselves.
 */
export const scriptsOf = (pageName, folder, names, { includes = [] } = {}) => ({
    rows: names.map((name) => ({ name, code: source(`scripts/${folder}/${name}.js`), includes })),
    run: (name, more) => {
        if (!names.includes(name)) throw new Error(`${pageName} has no script "${name}".`);
        return run(`${pageName}/${name}`, more);
    },
});

// ---- pages ----

/** Every text of a page, for required_translations. */
export function messages(...trees) {
    const found = new Set();
    JSON.stringify(trees, (key, value) => {
        if (value?.type === 'TRANSLATION_LITERAL') found.add(value.value.message);
        return value;
    });
    return [...found].sort().map((message) => ({ message, comment: '' }));
}
const kindOf = (value) => (value !== null && typeof value === 'object' ? 'json' : typeof value);
const states = (first) => Object.entries(first).map(([name, value]) => ({ description: null, fieldType: kindOf(value),
    initialValue: lit(value), label: name, name, shape: '', valueType: kindOf(value) }));
/** One input of a page: a field of its address, for example. */
export const input = (name, { fieldType = 'string', valueType = 'string', mandatory = false } = {}) => ({ name, label: name, fieldType,
    typeMetadata: null, valueType, mandatory, defaultValue: null, description: null, readOnly: false, selectable: false });
/**
 * A page needs this input to hear that the player leaves and comes back: the event MACROPONENT_PROPERTY_CHANGED brings
 * { name: 'screen', value: { isActive } }. The shell keeps the page and its timers alive in between.
 */
export const SCREEN = input('screen', { fieldType: 'json' });

/** The app config row of the experience. The rows are in pages/shell.mjs. */
export const APP = () => id('sys_ux_app_config', 'One Small Moon');

/**
 * One page with its address: the page collection, the route, the page row, its scripts and its screen.
 *   page('Small Moon Play', { route: 'play', body: [column('page_root', [...])], first: { view: {...} }, resources: [...], scripts: scripts.rows,
 *       events: { MACROPONENT_READY: scripts.run('ready') } })
 * route      the address, such as 'play'. `fields: ['id']` makes play/{id}, and the page then needs props: [input('id')].
 *            `optional: ['shape']` allows play/params/shape/ring.
 * body       the parts, from top to bottom. `overlays` are windows and popovers that take no space.
 * first      the first value of each entry of the page state.
 * resources  the data of the page, from data.mjs.
 * events     page event -> target or list of targets: MACROPONENT_READY, MACROPONENT_PROPERTY_CHANGED.
 * links      relays from links.mjs, such as links: [go].
 * narrow     the width in px where PHONE begins, 640 when it is not given.
 * css        the place of the parts of `body`. `pageFields` and `screen` add or replace fields of the two rows.
 */
export function page(name, { route, fields = [], optional = [], body, overlays = [], props = [], first = {}, resources = [], events = {}, handled = [],
    links = [], scripts = [], css = { 'flex-direction': 'column' }, pageFields = {}, screen = {}, collection = name, narrow = 640 }) {
    if (!route) throw new Error(`${name} has no route.`);
    const owner = id('sys_ux_macroponent', name);
    const composition = [...body, ...overlays];
    checkNames(name, composition, resources);
    return [
        row('sys_ux_screen_type', collection, { name: collection }),
        row('sys_ux_app_route', route, { app_config: APP(), interoperable: false, name, order: 0, route_type: route, screen_type: id('sys_ux_screen_type', collection),
            parent_macroponent: SHELL, ...(fields.length ? { fields: fields.join(',') } : {}), ...(optional.length ? { optional_parameters: optional.join(',') } : {}) }),
        ...links.flatMap((link) => link.rows),
        row('sys_ux_macroponent', name, {
            name, category: 'page', extends: PAGE_TEMPLATE, schema_version: '1.0.0', props, bundles: [], keyboard_shortcuts: {},
            style_config: {}, data: resources, disable_auto_reflow: false,
            internal_event_mappings: Object.fromEntries(Object.entries(events)
                .map(([event, targets]) => [event, named(keyOf('page', event), [targets].flat())])),
            ...(handled.length ? { handled_events: handled.join(',') } : {}),
            ...(links.length ? { dispatched_events: links.map((link) => link.dispatched).join(',') } : {}),
            required_translations: messages(composition), state_properties: states(first), composition,
            form_factors: { [PHONE]: { 'max-width': narrow, reference: 'macroponent' } },
            layout: { default: { children: null, items: body.map((n) => ({ element_id: n.elementId, styles: {} })), root: null, rules: null,
                styles: css, templateId: DEFAULT_LAYOUT, type: 'flex' },
            queries: [{ layout: { items: [], styles: { ...css, height: 'auto', 'min-width': null }, type: 'flex' }, queryId: PHONE }],
            version: '3.1.0' },
            ...pageFields,
        }),
        ...scripts.map((s) => row('sys_ux_client_script', `${name}/${s.name}`, {
            name: s.name, macroponent: owner, type: 'default', target: 'macroponent', script_api_version: '2.0.0', required_translations: s.texts ?? [],
            script: s.code, ...(s.includes?.length ? { includes: closure(s.includes).map((i) => id('sys_ux_client_script_include', i)).join(',') } : {}),
        })),
        row('sys_ux_screen', name, {
            name, screen_type: id('sys_ux_screen_type', collection), app_config: APP(), macroponent: owner,
            parent_macroponent: SHELL, order: 1000, active: true, disable_auto_reflow: true,
            disable_interoperable: false, event_mappings: links.map((link) => link.mapping), required_translations: [],
            macroponent_config: { bare: lit(true), headerLevel: lit('1'), headingOnlyVisibleToScreenReaders: lit(false),
                interceptNotifications: lit(false), label: lit(''), propagateNotifications: lit(false), scrollable: lit('y') },
            ...screen,
        }),
    ];
}

/** Two parts with one elementId, or a handler with an unknown resource, fail with no message on the page. So the build stops here. */
function checkNames(pageName, composition, resources) {
    const seen = new Set();
    const walk = (n) => {
        if (seen.has(n.elementId)) throw new Error(`${pageName}: two parts are called "${n.elementId}".`);
        seen.add(n.elementId);
        // The platform calls the top node of each page "root". A part with that name makes the browser run in a circle: the page stays at "Loading...".
        if (n.elementId === 'root') throw new Error(`${pageName}: no part may be called "root". Use page_root.`);
        (n.overrides?.composition ?? []).forEach(walk);
    };
    [...composition, ...resources].forEach(walk);
    const known = new Set(resources.map((r) => r.elementId));
    JSON.stringify([composition, resources], (key, value) => {
        if (key === 'parentResourceId' && !known.has(value)) throw new Error(`${pageName}: no data resource is called "${value}".`);
        if (value?.type === 'DATA_OUTPUT_BINDING' && !known.has(value.binding.address[0])) throw new Error(`${pageName}: no data resource is called "${value.binding.address[0]}".`);
        return value;
    });
}
