// Each check of scripts/check-pages.mjs gets a small wrong example and must catch it. The good example at the start has no fault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkAll, checkFiles, checkSource, cssFaults, studyCode } from '../scripts/check-pages.mjs';

const parts = JSON.parse(readFileSync(new URL('../src/native/parts.json', import.meta.url), 'utf8'));
const lit = (value) => ({ type: 'JSON_LITERAL', value });
const state = (...address) => ({ type: 'STATE_BINDING', binding: { address } });
const node = (elementId, part, propertyValues = {}, more = {}) => ({ elementId, definition: { id: parts[part], type: 'MACROPONENT' }, propertyValues, ...more });
const repeater = (elementId, children, layout = { version: 'v', default: { type: 'grid' } }) => ({ elementId, definition: { id: null, type: 'REPEATER' }, propertyValues: {}, overrides: { composition: children, layout } });
const toScript = (id, payload) => ({ targetId: 'x', clientScript: { sysId: id, payload } });
const fn = (body) => `function handler({ api, event, helpers, imports }) {${body} }`;
const READY = fn("const name = () => helpers.screen.updateStatus({ title: 'Page', icon: 'x' }); name(); helpers.timing.setTimeout(name, 100);");
const CHANGED = fn("if (event.payload.name !== 'screen') return; api.setState('here', event.payload.value.isActive);");

/** A page that keeps all rules. `more` changes it. */
function pageOf({ body = [], first = [], scripts = {}, handlers = {}, shortcuts = {}, data = [], props = [{ name: 'screen' }], fields = {}, uses = {} } = {}) {
    const code = { ready: READY, changed: CHANGED, ...scripts };
    return [{ table: 'sys_ux_macroponent', sys_id: 'page', fields: { name: 'Page', category: 'page', extends: '19be392623033300f4b4c50947bf65ba', composition: JSON.stringify(body), data: JSON.stringify(data), props: JSON.stringify(props),
        state_properties: JSON.stringify(first), internal_event_mappings: JSON.stringify({ MACROPONENT_READY: [toScript('ready')], MACROPONENT_PROPERTY_CHANGED: [toScript('changed')], ...handlers }), keyboard_shortcuts: JSON.stringify(shortcuts), ...fields } },
    ...Object.entries(code).filter(([, c]) => c).map(([name, script]) => ({ table: 'sys_ux_client_script', sys_id: name, fields: { name, script, macroponent: 'page', includes: uses[name] ?? '' } }))];
}
const include = (name, script, includes = '') => ({ table: 'sys_ux_client_script_include', sys_id: `id_${name}`, fields: { name, api_name: `s.${name}`, script, includes } });
const faultsOf = (page, more = []) => checkAll({ records: [...pageOf(page), ...more] });
/** Each wrong page must give exactly faults of this rule. */
const catches = (rule, ...wrong) => wrong.forEach(([page, more], i) => {
    const faults = faultsOf(page, more);
    assert.ok(faults.length, `rule ${rule}, example ${i}: not caught`);
    faults.forEach((f) => assert.ok(f.includes(rule === 'native' ? 'native: ' : `rule ${rule}: `), `rule ${rule}, example ${i}: ${f}`));
});
const card = (id, children = [], aria = lit({ button: { 'aria-label': 'A' } })) => node(id, 'Card Base Container', { interaction: lit('click'), configAria: aria }, { overrides: { composition: children, layout: { version: 'v' } } });

test('a good page has no fault', () => {
    assert.deepEqual(faultsOf({ body: [repeater('board', [card('place', [node('t', 'Stylized text', { css: lit('p { color: red; }') })])])], first: [{ name: 'here', initialValue: lit(true) }] }), []);
});
test('a part called root', () => catches('root', [{ body: [node('root', 'Container')] }]));
test('1 a responsive value with its keys in the wrong place', () => catches(1, [{ body: [node('a', 'Container', {}, { width: { type: 'CLIENT_RESPONSIVE_QUERY', default: 1, queries: [] } })] }]));
test('2 api.state in late code', () => {
    const late = (body) => [{ scripts: { late: fn(body) } }];
    catches(2, late("helpers.timing.setTimeout(() => api.setState('a', api.state.a + 1), 5);"), late("const go = () => { const { state } = api; api.setState('a', state.a); }; helpers.timing.setTimeout(go, 5);"),
        late("Promise.resolve().then(() => api.setState('a', api.state.a));"), late("api.setState('a', ({ currentValue }) => { api.setState('b', 1); return currentValue; });"));
    const async_ = checkAll({ records: pageOf({ scripts: { late: `async ${fn("await Promise.resolve(); api.setState('a', api.state.a);")}` } }) });
    assert.ok(async_.some((f) => f.includes('rule 2: ')));
    assert.deepEqual(faultsOf({ scripts: { late: fn("const was = api.state.a; helpers.timing.setTimeout(() => api.setState('a', ({ currentValue }) => currentValue + was), 5);") } }), []);
});
test('3 a page that does not see that the player leaves', () => catches(3, [{ props: [] }], [{ handlers: { MACROPONENT_PROPERTY_CHANGED: [] }, scripts: { changed: '' } }], [{ scripts: { changed: fn('api.setState("a", 1);') } }]));
test('4 one page under two parents', () => {
    const screen = (id, parent) => ({ table: 'sys_ux_screen', sys_id: id, fields: { name: id, macroponent: 'page', parent_macroponent: parent } });
    catches(4, [{}, [screen('a', 'p1'), screen('b', 'p2')]]);
    assert.deepEqual(faultsOf({}, [screen('a', 'p1'), screen('b', 'p1')]), []);
});
test('5 a choice column that shows raw values', () => {
    const file = (text) => checkSource([{ name: 'tables.now.ts', text }]);
    assert.match(file("state: ChoiceColumn({ label: 'State', choices: {} })")[0], /rule 5/);
    assert.match(file("state: ChoiceColumn({ dropdown: 'dropdown_without_none', choices: {} })")[0], /default/);
    assert.deepEqual(file("state: ChoiceColumn({ dropdown: 'dropdown_without_none', default: 'a', choices: {} })"), []);
});
test('6 rows that the build drops', () => {
    assert.match(checkSource([{ name: 'a.now.ts', text: "table: 'sys_attachment'," }])[0], /rule 6/);
    assert.match(checkSource([{ name: 'a.now.ts', text: "table: 'sys_ux_form_action', table: 'sys_ux_form_action'," }])[0], /rule 6/);
});
test('7 the unsaved mark in two places', () => {
    const mark = fn("api.emit('SCREEN_STATUS_CHANGED', { status: { isDirty: true } });");
    catches(7, [{ scripts: { one: mark, two: mark } }], [{ scripts: { one: mark }, body: [node('b', 'Button', {}, { eventMappings: [{ targets: [toScript('one')] }] })] }],
        [{ scripts: { one: fn("imports['s.m']();") }, uses: { one: 'id_m' } }, [include('m', 'function include({ imports }) { return { isDirty: true }; }')]]);
});
test('8 a window with a sub-page in one event', () => catches(8, [{ body: [node('b', 'Button', {}, { eventMappings: [{ targets: [{ event: { apiName: 'sn_canvas_core.MODAL_SELECTED', payload: { type: 'MAP_CONTAINER', container: { viewportRoute: lit('x') } } } }] }] })] }]));
test('9 the shape of scripts and includes', () => {
    catches(9, [{ scripts: { a: 'const x = 1; function handler() {}' } }], [{ scripts: { a: fn('if (') } }], [{ scripts: { a: fn("'use strict';") } }], [{ scripts: { a: fn("imports['s.m']();") } }],
        [{}, [include('m', 'function include(tools) { return tools; }')]], [{}, [include('m', "function include({ imports }) { return imports['s.other'](); }")]],
        [{ scripts: { a: fn("imports['s.m']();") }, uses: { a: 'id_m' } }, [include('m', "function include({ imports }) { return imports['s.n'](); }", 'id_n'), include('n', 'function include({ imports }) { return 1; }')]]);
});
test('10 a script that only a shortcut names', () => catches(10, [{ scripts: { keys: fn('') }, shortcuts: { 'alt+a': [toScript('keys')] } }]));
test('11 charts with no trendBy or groupBy', () => catches(11, [{ body: [node('c', 'Line')] }], [{ body: [node('c', 'Column', { trendBy: lit([]) })] }], [{ body: [node('c', 'Vertical bar')] }]));
test('12 shapes and parts that did not work', () => catches(12, [{ body: [node('p', 'Pill list', { pills: lit([{ label: 'a' }]) })] }], [{ body: [node('k', 'Kanban Board')] }], [{ body: [node('k', 'Button', {}, { styleClasses: ['a'] })] }], [{ fields: { style_config: '{"a":1}' } }]));
test('13 a preset on another part', () => catches(13, [{ body: [node('b', 'Button', {}, { preset: { id: '259c0fea9323ce154fa0d7f25995808e' } })] }]));
test('14 the item of a Repeater, and a payload for a script', () => {
    catches(14, [{ scripts: { a: fn('api.setState("a", event.context.item.id);') } }], [{ scripts: { a: fn('api.setState("a", event.context.item["id"]);') } }],
        [{ body: [node('b', 'Button', {}, { eventMappings: [{ targets: [toScript('ready', { type: 'MAP_CONTAINER', container: { a: lit(1) } })] }] })] }]);
    assert.deepEqual(faultsOf({ scripts: { a: fn('api.setState("a", event.context.item.value.id);') } }), []);
});
test('15 names that a client script does not have', () => ['window.scrollTo(0, 0);', 'setTimeout(() => {}, 1);', "document.title = 'a';", "localStorage.getItem('a');", 'performance.now();', "fetch('/a');"]
    .forEach((body) => catches(15, [{ scripts: { a: fn(body) } }])));
test('16 focus too early, and on a part that cannot take it', () => {
    catches(16, [{ scripts: { a: fn("helpers.focus('b');") } }], [{ scripts: { a: fn("helpers.timing.setTimeout(() => helpers.focus('t'), 100);") }, body: [node('t', 'Heading')] }]);
    assert.deepEqual(faultsOf({ scripts: { a: fn("helpers.timing.setTimeout(() => helpers.focus('b'), 100);") }, body: [node('b', 'Button')] }), []);
});
test('17 a tab with no name, or named only once', () => catches(17, [{ scripts: { ready: fn('') } }], [{ scripts: { ready: fn("helpers.screen.updateStatus({ title: 'a', icon: 'b' });") } }]));
test('18 an object in a CONCAT', () => {
    const concat = (...container) => ({ type: 'FORMULA', transform: { operator: 'CONCAT', operands: { container } } });
    const first = [{ name: 'run', initialValue: lit({ score: 1 }) }];
    catches(18, [{ first, body: [node('t', 'Heading', { label: concat(lit('a'), state('run')) })] }], [{ body: [node('t', 'Heading', { label: concat(lit({})) })] }],
        [{ body: [node('t', 'Heading', { label: concat({ type: 'DATA_OUTPUT_BINDING', binding: { address: ['load', 'output', 'data'] } }) })] }]);
    assert.deepEqual(faultsOf({ first, body: [node('t', 'Heading', { label: concat(lit('a'), state('run', 'score')) })] }), []);
});
test('19 an error page with no rule of its own', () => {
    const registry = { table: 'sys_ux_page_registry', sys_id: 'r', fields: { path: 'small-moon', auth_routes: '{"404":"lost"}' } };
    catches(19, [{}, [registry]]);
    assert.deepEqual(faultsOf({}, [registry, { table: 'sys_security_acl', sys_id: 'a', fields: { name: 'x.1.small-moon.lost' } }]), []);
});
test('20 layout words in the styles of a Container', () => catches(20, [{ body: [node('c', 'Container', {}, { styles: { default: { gap: '8px' } }, overrides: { composition: [], layout: { version: 'v' } } })] }]));
test('21 a layout with no version, and a grid that is none', () => catches(21, [{ body: [node('c', 'Container', {}, { overrides: { composition: [], layout: { default: {} } } })] }],
    [{ body: [{ ...repeater('r', [], { version: 'v', default: { type: 'flex' } }), styles: { default: { 'grid-template-columns': '1fr' } } }] }]));
test('22 a card with no spoken name, and cut text in a card', () => catches(22, [{ body: [card('c', [], lit({ 'aria-label': 'A' }))] }], [{ body: [card('c', [node('t', 'Stylized text', { css: lit('p { overflow: hidden; }') })])] }]));
test('23 the css of a Stylized text', () => {
    catches(23, [{ body: [node('t', 'Stylized text', { css: lit('color: red;') })] }], [{ first: [{ name: 'view', initialValue: lit({ cells: [{ css: '@keyframes a { from { top: 0; } } p { top: 0; }' }] }) }] }]);
    assert.equal(cssFaults('p { color: red; } p { color: blue; }').length, 1);
    assert.equal(cssFaults('p { color: red; } p { color: blue !important; } @media (x) { p { color: red; } } p::before { color: red; }').length, 0);
});
test('24 a picture that moves only once', () => catches(24, [{ body: [node('a', 'Animation', { src: lit('/a.json') })] }], [{ body: [repeater('r', [node('a', 'Animation', { src: lit('data:x') })])] }]));
test('25 a player of sound that waits, or shows', () => {
    const player = (more, styles = { width: '1px', height: '1px', overflow: 'hidden' }) => [{ body: [node('box', 'Container', {}, { styles: { default: styles }, overrides: { composition: [node('s', 'Audio player', { sources: lit([]), autoplay: lit(true), ...more })], layout: { version: 'v' } } })] }];
    assert.deepEqual(faultsOf(player({})[0]), []);
    catches(25, player({ autoplay: lit(false) }), player({ sources: lit([{ src: 'a' }]) }), player({}, {}));
});
test('26 a key field that turns red', () => catches(26, [{ body: [node('k', 'Input URL', { manageInvalid: lit(true) })] }]));
test('27 the body of a tab, and a long header', () => catches(27, [{ body: [node('t', 'Tabs', {}, { overrides: { composition: [node('b', 'Container')], layout: { version: 'v' } } })] }], [{ body: [node('m', 'Confirmation message', { header: lit('a'.repeat(40)) })] }]));
test('28 a Role object where names belong', () => {
    assert.match(checkFiles([{ name: 'a.xml', text: '<roles>[object Object]</roles>' }])[0], /rule 28/);
    assert.match(checkSource([{ name: 'menu.now.ts', text: "Record({\n    data: { roles: [player] },\n})" }])[0], /rule 28/);
    assert.deepEqual(checkSource([{ name: 'menu.now.ts', text: "Record({\n    data: { roles: ['a'] },\n})\nconst m = ApplicationMenu({\n    roles: [player],\n})" }]), []);
});
test('29 a call with no right in the package', () => {
    const files = (rights) => [{ name: 'server/a.ts', text: 'row.insert()' }, { name: 'fluent/privileges.now.ts', text: rights }];
    assert.match(checkSource(files(''))[0], /rule 29/);
    assert.deepEqual(checkSource(files("targetName: 'GlideRecord.insert'")), []);
});
test('30 an install that deletes', () => {
    const file = [{ name: 'a.xml', text: '<x action="DELETE"/>' }];
    assert.match(checkFiles(file)[0], /rule 30/);
    assert.deepEqual(checkFiles(file, { allowDelete: true }), []);
});
test('31 the game in a preference', () => {
    catches(31, [{ data: [{ elementId: 'save', definition: { id: '0b84084c536910105a20ddeeff7b124b' }, inputValues: { name: lit('x_906694_smallmoon.run') } }] }]);
    assert.match(checkSource([{ name: 'server/a.ts', text: 'gs.getUser().savePreference(a, b)' }])[0], /rule 31/);
});
test('32 a call of the server with no time limit', () => catches(32, [{ scripts: { a: fn('api.data.save_run.execute({});') } }]));
test('native: no frame, no page of another kind, no unknown part, and UI Builder can open it', () => catches('native', [{ body: [node('f', 'Iframe')] }], [{ body: [{ elementId: 'z', definition: { id: 'custom', type: 'MACROPONENT' } }] }],
    [{ fields: { extends: '' } }], [{}, [{ table: 'sys_ui_page', sys_id: 'u', fields: {} }]]));
test('a script with a local name that looks like a global one is fine', () => assert.deepEqual(studyCode(fn('const window = 1; api.setState("a", window);')).faults, []));
