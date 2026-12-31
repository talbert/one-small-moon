// Tests what a script can test of a page: faults that the platform shows with no message, or only to a player. The number of a check is
// only its name here. The code beside it says what is wrong and what helps.
//   checkAll({ records, folder, source, allowDelete }) gives a list of faults, empty when all is well.
// records: rows { table, sys_id, fields } of pages (from src/native/pages, or read back from the built package).
// folder:  dist/app of a build, for the checks of the package. source: the src folder, for the checks of the Fluent and server files.
// test/base-check.test.mjs shows for each check a small wrong example that it catches.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { typescript } from './modules.mjs';

const parts = JSON.parse(readFileSync(new URL('../src/native/parts.json', import.meta.url), 'utf8'));
const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
/** Presets that we know, with the parts that they fit. A new preset must be read on the instance first: sys_ux_component_preset.component. */
const PRESETS = { '259c0fea9323ce154fa0d7f25995808e': ['9c14401e25035251d5ea66326d73bdfb', '5865e308432021105571609dc7b8f23b'] };
/** Our own preferences: the running night, the settings and what the player has seen. See PREFERENCES in parts/data.mjs. */
const SMALL = ['night', 'settings', 'seen'];
const GLOBALS = ['Array', 'Boolean', 'Date', 'Error', 'Infinity', 'JSON', 'Map', 'Math', 'NaN', 'Number', 'Object', 'Promise', 'RegExp', 'Set', 'String', 'Symbol',
    'TypeError', 'WeakMap', 'WeakSet', 'Float32Array', 'Int16Array', 'Uint8Array', 'console', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined', 'arguments'];

// ---- small tools ----

const json = (field, empty) => {
    const value = field && typeof field === 'object' && !Array.isArray(field) && 'display_value' in field ? field.value : field;
    if (typeof value !== 'string') return value ?? empty;
    try { return value.trim() ? JSON.parse(value) : empty; } catch { return empty; }
};
const plain = (field) => String((field && typeof field === 'object' && 'value' in field ? field.value : field) ?? '');
/** Calls see(object, key) for each object of a tree. */
const each = (tree, see) => { JSON.stringify(tree ?? null, (key, value) => { if (value && typeof value === 'object') see(value, key); return value; }); };
const is = (node, ...labels) => labels.some((label) => parts[label] === node.definition?.id);
const literal = (value) => (value?.type === 'JSON_LITERAL' ? value.value : value?.type === 'TRANSLATION_LITERAL' ? value.value?.message : undefined);
const isMissing = (value) => value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length) || (value.type && 'value' in value && isMissing(value.value));
const stylesOf = (node) => [node.styles?.default ?? {}, ...(node.styles?.queries ?? []).map((q) => q.value ?? {})];

/** The pages, each with its parts (and the parts around them), its first state and its scripts. */
function read(records) {
    const rows = (table) => records.filter((r) => r.table === table);
    const includes = new Map(rows('sys_ux_client_script_include').map((r) => [r.sys_id, { name: plain(r.fields.name), api: plain(r.fields.api_name), code: plain(r.fields.script),
        uses: plain(r.fields.includes).split(',').filter(Boolean) }]));
    const pages = rows('sys_ux_macroponent').filter((r) => ['page', 'sub_page', ''].includes(plain(r.fields.category))).map((r) => {
        const nodes = [];
        const walk = (list, around) => (list ?? []).forEach((node) => { nodes.push({ node, around }); walk(node.overrides?.composition, [node, ...around]); });
        walk(json(r.fields.composition, []), []);
        return { id: r.sys_id, name: plain(r.fields.name), row: r, nodes, data: json(r.fields.data, []), props: json(r.fields.props, []), handlers: json(r.fields.internal_event_mappings, {}),
            shortcuts: json(r.fields.keyboard_shortcuts, {}), first: Object.fromEntries(json(r.fields.state_properties, []).map((s) => [s.name, literal(s.initialValue)])),
            scripts: rows('sys_ux_client_script').filter((s) => plain(s.fields.macroponent) === r.sys_id).map((s) => ({ id: s.sys_id, name: plain(s.fields.name), code: plain(s.fields.script),
                uses: plain(s.fields.includes).split(',').filter(Boolean) })) };
    });
    return { rows, includes, pages };
}
const targetsOf = (page) => page.nodes.flatMap(({ node }) => node.eventMappings ?? []).concat(page.data.flatMap((d) => d.eventMappings ?? [])).flatMap((m) => m.targets ?? []);
const pageTargets = (page) => Object.values(page.handlers).flat();
const scriptIds = (targets) => new Set(targets.map((t) => t.clientScript?.sysId).filter(Boolean));
/** The code of a script with the code of all includes that it lists. */
const allCode = (script, includes) => [script.code, ...script.uses.map((id) => includes.get(id)?.code ?? '')].join('\n');

// ---- the code of a client script ----

const studied = new Map();
/** Reads a script with the compiler. Gives { faults, imports }. */
export function studyCode(code) {
    if (studied.has(code)) return studied.get(code);
    const ts = typescript();
    const file = ts.createSourceFile('x.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const faults = [], imports = new Set();
    const add = (rule, text) => { const f = `rule ${rule}: ${text}`; if (!faults.includes(f)) faults.push(f); };
    for (const problem of file.parseDiagnostics) add(9, `it does not parse: ${ts.flattenDiagnosticMessageText(problem.messageText, ' ')}`);
    // The compiler lets some faults pass that a browser refuses, such as 'use strict' in a function with { ... } as its parameter.
    try { new Function(`return (${code.trim().replace(/;$/, '')}\n)`); } catch (e) { if (!file.parseDiagnostics.length && /^\s*(async\s+)?function/.test(code)) add(9, `a browser cannot read it: ${e.message}`); }
    const declared = new Set(), named = new Map();
    const isFunction = (n) => n && (ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n));
    const bind = (name) => { if (ts.isIdentifier(name)) declared.add(name.text); else name.elements?.forEach((e) => e.name && bind(e.name)); };
    const visit = (n, see) => { see(n); ts.forEachChild(n, (child) => visit(child, see)); };
    visit(file, (n) => {
        if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isFunctionExpression(n)) && n.name) bind(n.name);
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && isFunction(n.initializer)) named.set(n.name.text, n.initializer);
        if (ts.isFunctionDeclaration(n) && n.name) named.set(n.name.text, n);
    });
    const path = (n) => (ts.isPropertyAccessExpression(n) ? `${path(n.expression)}.${n.name.text}` : ts.isIdentifier(n) ? n.text : ts.isNonNullExpression(n) || ts.isParenthesizedExpression(n) ? path(n.expression) : '?');
    const has = (body, test) => { let found = false; visit(body, (n) => { if (test(n)) found = true; }); return found; };
    const readsState = (n) => ts.isPropertyAccessExpression(n) && path(n) === 'api.state' || (ts.isVariableDeclaration(n) && ts.isObjectBindingPattern(n.name) && n.initializer?.getText() === 'api'
        && n.name.elements.some((e) => (e.propertyName ?? e.name).getText() === 'state'));
    const late = (fn, where) => {
        const body = isFunction(fn) ? fn : ts.isIdentifier(fn) ? named.get(fn.text) : null;
        if (!body) return;
        if (has(body, readsState)) add(2, `api.state is read ${where}, where it is old. Use api.setState(name, ({ currentValue }) => next)`);
    };
    visit(file, (n) => {
        if (ts.isCallExpression(n)) {
            const called = path(n.expression), last = called.split('.').pop();
            if (called.endsWith('timing.setTimeout') || called.endsWith('timing.setInterval')) late(n.arguments[0], 'in a timer');
            if (['then', 'catch', 'finally'].includes(last) && called.includes('.')) n.arguments.forEach((a) => late(a, 'after a promise'));
            // An update can run more than once, so it may not do anything besides giving the next value.
            if (called === 'api.setState' && isFunction(n.arguments[1]) && has(n.arguments[1], (m) => ts.isCallExpression(m)
                && /^(api\.(setState|emit)|helpers\..*|Math\.random)$/.test(path(m.expression)))) add(2, 'an update given to api.setState does something besides giving the next value');
            if (called === 'helpers.focus') {
                let inside = false;
                for (let up = n.parent; up && !ts.isSourceFile(up); up = up.parent) if (isFunction(up) && up.name?.text !== 'handler' && up.name?.text !== 'include') inside = true;
                if (!inside) add(16, 'helpers.focus is called at once. Ask about 100 ms later, in a timer');
            }
            if (called === 'use' && n.arguments[0] && ts.isStringLiteral(n.arguments[0]) && n.arguments[0].text.startsWith('moon_')) imports.add(n.arguments[0].text);
        }
        if (ts.isAwaitExpression(n)) {
            let up = n.parent;
            while (up && !isFunction(up)) up = up.parent;
            if (up && has(up, (m) => m.pos > n.end && readsState(m))) add(2, 'api.state is read after await, where it is old');
        }
        if (ts.isElementAccessExpression(n) && n.expression.getText() === 'imports' && ts.isStringLiteral(n.argumentExpression)) imports.add(n.argumentExpression.text);
        if ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) && n.expression.getText().replaceAll('?', '') === 'event.context.item'
            && !(ts.isPropertyAccessExpression(n) && n.name.text === 'value')) add(14, `${n.getText()}: the item stands in event.context.item.value`);
        if (ts.isPropertyAccessExpression(n) && /clientScript$/.test(path(n.expression)) && n.name.text === 'payload') add(14, 'clientScript.payload never arrives in a script');
        if (ts.isIdentifier(n) && n.text && !declared.has(n.text) && !GLOBALS.includes(n.text)) {
            const p = n.parent;
            const isName = (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isBindingElement(p) && p.propertyName === n)
                || ts.isMethodDeclaration(p) || ts.isGetAccessor(p) || ts.isPropertyDeclaration(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p);
            if (!isName) add(15, `the name ${n.text} is not there in a client script`);
        }
    });
    const tops = file.statements.filter((s) => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression));
    const answer = { faults, imports: [...imports], tops: tops.map((s) => (ts.isFunctionDeclaration(s) ? s.name.text : ts.SyntaxKind[s.kind])),
        first: ts.isFunctionDeclaration(tops[0] ?? file) ? tops[0].parameters[0]?.getText() ?? '' : '' };
    studied.set(code, answer);
    return answer;
}

// ---- css of the Stylized text ----

/** The rules of a css text, only the outer ones: [{ selector, body }]. */
export function cssRules(css) {
    const out = [];
    for (let i = 0, from = 0, deep = 0, open = 0; i < css.length; i++) {
        if (css[i] === '{' && deep++ === 0) open = i;
        if (css[i] === '}' && --deep === 0) { out.push({ selector: css.slice(from, open).trim(), body: css.slice(open + 1, i) }); from = i + 1; }
    }
    return out;
}
const wordsOf = (body) => body.split(';').map((d) => d.split(':')).filter((d) => d.length > 1).map(([name, ...rest]) => ({ name: name.trim(), value: rest.join(':') }));
export function cssFaults(css) {
    const rules = cssRules(css);
    if (!css.trim()) return [];
    if (!rules.length || !rules[0].selector) return ['rule 23: the css of a Stylized text has no selector. Write p { ... }'];
    if (rules[0].selector.startsWith('@')) return ['rule 23: the first rule must be the one of the text itself, such as p { ... }: the part marks only the first'];
    const first = new Set(wordsOf(rules[0].body).map((w) => w.name));
    return rules.slice(1).filter((r) => r.selector === rules[0].selector).flatMap((r) => wordsOf(r.body).filter((w) => first.has(w.name) && !w.value.includes('!important'))
        .map((w) => `rule 23: a later rule for ${r.selector} sets ${w.name} again, and the first rule wins`));
}

// ---- the checks of the pages ----

const CHECKS = [
    // New in this game: a part with the name of the platform's own top node. The page stays at "Loading..." with an empty console.
    ({ page, say }) => page.nodes.forEach(({ node }) => { if (node.elementId === 'root') say('root', 'a part is called "root", as the top node of the platform: the page never shows'); }),
    // 1. A white page with an empty console.
    ({ page, say }) => each([page.row.fields.composition, page.row.fields.data, page.row.fields.layout].map((f) => json(f)), (v) => {
        if (v.type === 'CLIENT_RESPONSIVE_QUERY' && (!v.value || !('default' in v.value) || !Array.isArray(v.value.queries))) say(1, 'a CLIENT_RESPONSIVE_QUERY needs `default` and `queries` inside `value`');
    }),
    // 2, 9, 14, 15, 16: the code of the scripts, and the includes that they name.
    ({ page, say, includes }) => page.scripts.forEach((script) => {
        const { faults, imports, tops } = studyCode(script.code);
        faults.forEach((f) => say('', `script ${script.name}: ${f}`));
        if (tops.length !== 1 || tops[0] !== 'handler') say(9, `script ${script.name} must be one function handler and nothing else`);
        const listed = script.uses.map((id) => includes.get(id)?.api);
        const need = (names) => names.forEach((name) => { if (!listed.includes(name)) say(9, `script ${script.name} does not list the include ${name}`); });
        need(imports);
        script.uses.forEach((id) => { if (includes.has(id)) need(includes.get(id).uses.map((other) => includes.get(other)?.api ?? other)); });
    }),
    // 3. The page stays alive when the player leaves.
    ({ page, say, includes }) => {
        if (!page.props.some((p) => p.name === 'screen')) say(3, 'the page does not declare the property `screen`');
        const ids = scriptIds([page.handlers.MACROPONENT_PROPERTY_CHANGED ?? []].flat());
        const code = page.scripts.filter((s) => ids.has(s.id)).map((s) => allCode(s, includes)).join('\n');
        if (!ids.size) say(3, 'the page does not handle MACROPONENT_PROPERTY_CHANGED');
        else if (!/isActive/.test(code) || !/screen/.test(code)) say(3, 'the script on MACROPONENT_PROPERTY_CHANGED does not look at `screen` and `isActive`');
    },
    // 7. The unsaved mark.
    ({ page, say, includes }) => {
        const marking = page.scripts.filter((s) => /isDirty/.test(s.code));
        if (marking.length > 1) say(7, 'more than one script sets the unsaved mark');
        const parts_ = scriptIds(targetsOf(page));
        marking.forEach((s) => { if (parts_.has(s.id)) say(7, `script ${s.name} sets the unsaved mark and runs on an event of a part, not of the page`); });
        if (page.scripts.some((s) => s.uses.some((id) => /isDirty/.test(includes.get(id)?.code ?? '')))) say(7, 'an include sets the unsaved mark: do it in one script of the page');
    },
    // 8. The keys viewport... of a plain MODAL_SELECTED do nothing.
    ({ page, say }) => targetsOf(page).concat(pageTargets(page)).forEach((t) => {
        const keys = t.event?.payload?.container ?? literal(t.event?.payload) ?? {};
        if (t.event?.apiName === 'sn_canvas_core.MODAL_SELECTED' && ['viewportElementId', 'viewportRoute'].some((k) => !isMissing(keys[k]))) say(8, 'a window with a sub-page needs its own viewport load event first');
    }),
    // 10. A script that only a shortcut names never reaches the browser.
    ({ page, say }) => {
        const known = scriptIds(targetsOf(page).concat(pageTargets(page)));
        scriptIds(Object.values(page.shortcuts).flat()).forEach((id) => { if (!known.has(id)) say(10, `only a shortcut names the script ${page.scripts.find((s) => s.id === id)?.name ?? id}`); });
    },
    // 11. Charts over time.
    ({ page, say }) => page.nodes.forEach(({ node }) => {
        if (is(node, 'Column', 'Line', 'Area', 'Step', 'Spline') && isMissing(node.propertyValues?.trendBy)) say(11, `${node.elementId} is a chart over time and has no trendBy`);
        if (is(node, 'Vertical bar', 'Horizontal bar') && isMissing(node.propertyValues?.groupBy)) say(11, `${node.elementId} has no groupBy`);
    }),
    // 12. Shapes, and parts that did not work. Native: no frame.
    ({ page, say }) => {
        page.nodes.forEach(({ node }) => {
            const pills = is(node, 'Pill list') ? literal(node.propertyValues?.pills) : null;
            if (pills && !pills.every((p) => 'pillText' in p && p.pillValue && 'id' in p.pillValue)) say(12, `${node.elementId}: a pill is { pillText, pillValue: { id } }`);
            if (is(node, 'Presentational List', 'List, presentational', 'Search facets', 'Kanban Board')) say(12, `${node.elementId}: this part did not draw in the tests`);
            if (/CONDITIONAL/.test(node.definition?.type ?? '') || node.conditionals) say(12, `${node.elementId}: no conditional renderer`);
            if (!isMissing(node.styleClasses) || !isMissing(node.classes)) say(12, `${node.elementId}: no style class`);
            if (is(node, 'Iframe', 'iFrame', 'Assessment Iframe')) say('native', `${node.elementId} is a frame`);
            if (!Object.values(parts).includes(node.definition?.id) && node.definition?.type !== 'REPEATER') say('native', `${node.elementId}: ${node.definition?.id} is not a part of the platform that parts.json knows`);
        });
        const config = json(page.row.fields.style_config, {});
        if (Object.keys(config).length) say(12, 'no style class');
        const hoisted = json(page.row.fields.hoistedContent ?? page.row.fields.hoisted_content, []);
        if (!isMissing(hoisted) && Object.keys(hoisted).length) say(12, 'no left panel or bottom bar');
    },
    // 13. A preset fits one part.
    ({ page, say }) => page.nodes.forEach(({ node }) => {
        const preset = node.preset?.id ?? node.preset;
        if (preset && !(PRESETS[preset] ?? []).includes(node.definition?.id)) say(13, `${node.elementId}: nobody has read that the preset ${typeof preset === 'string' ? preset : ''} fits this part`);
    }),
    // 14. The payload of a script target never arrives.
    ({ page, say }) => targetsOf(page).concat(pageTargets(page)).forEach((t) => {
        const sent = t.clientScript?.payload;
        if (sent && !isMissing(sent) && Object.keys(literal(sent) ?? sent.container ?? sent).length) say(14, `${t.targetId}: a script never sees clientScript.payload`);
    }),
    // 16. Focus only on a part that can take it.
    ({ page, say, includes }) => page.scripts.forEach((s) => [...allCode(s, includes).matchAll(/helpers\.focus\(\s*['"]([^'"]+)['"]/g)].forEach(([, id]) => {
        const found = page.nodes.find(({ node }) => node.elementId === id)?.node;
        if (found && is(found, 'Heading', 'Stylized text', 'Container', 'Image')) say(16, `${id} cannot take the focus`);
    })),
    // 17. The name of the tab, at once and a moment later.
    ({ page, say, includes }) => {
        const ids = scriptIds([page.handlers.MACROPONENT_READY ?? []].flat());
        const code = page.scripts.filter((s) => ids.has(s.id)).map((s) => allCode(s, includes)).join('\n');
        if (!/updateStatus\(\s*\{[^}]*title/.test(code)) say(17, 'no script on MACROPONENT_READY names the tab with helpers.screen.updateStatus({ title, icon })');
        else if (!/setTimeout/.test(code)) say(17, 'the tab gets its name only once: say it again after 100 ms');
    },
    // 18. An object in a CONCAT makes the whole text empty.
    ({ page, say }) => {
        const lookUps = new Set(page.data.filter((d) => d.definition?.id === LOOK_UP).map((d) => d.elementId));
        each(page.nodes.map(({ node }) => node.propertyValues), (v) => {
            if (v.transform?.operator !== 'CONCAT') return;
            (v.transform.operands?.container ?? []).forEach((one) => {
                const address = one.binding?.address ?? [];
                const at = address.join('.');
                if (one.type === 'JSON_LITERAL' && one.value && typeof one.value === 'object') say(18, 'an object stands in a CONCAT');
                if (one.type === 'STATE_BINDING') {
                    const value = address.reduce((o, k) => o?.[k], page.first);
                    if (value && typeof value === 'object') say(18, `the state ${at} in a CONCAT is an object`);
                }
                if (one.type === 'DATA_OUTPUT_BINDING' && ((lookUps.has(address[0]) && address[1] === 'results' && address.length < 5) || ['output', 'data', 'results'].includes(address.at(-1)))) say(18, `${at} in a CONCAT is an object: bind its last value`);
            });
        });
    },
    // 20, 21. How children stand belongs to the layout.
    ({ page, say }) => page.nodes.forEach(({ node }) => {
        const layout = node.overrides?.layout;
        if (is(node, 'Container') && layout) stylesOf(node).forEach((s) => ['gap', 'flex-wrap', 'align-items', 'justify-content'].forEach((word) => { if (word in s) say(20, `${node.elementId}: ${word} in the styles does nothing. Put it in the layout`); }));
        if (layout && !layout.version) say(21, `${node.elementId}: the layout has no version, so its children are 0 by 0 px`);
        if (node.definition?.type === 'REPEATER' && /"grid-template/.test(JSON.stringify(node)) && layout?.default?.type !== 'grid') say(21, `${node.elementId}: a grid needs overrides.layout with type grid`);
    }),
    // 22. Cards: a spoken name, and no cut text.
    ({ page, say }) => page.nodes.forEach(({ node, around }) => {
        if (is(node, 'Card Base Container') && literal(node.propertyValues?.interaction) === 'click') {
            const aria = node.propertyValues.configAria?.container ?? literal(node.propertyValues.configAria);
            const button = aria?.button?.container ?? literal(aria?.button) ?? aria?.button;
            if (isMissing(button?.['aria-label'])) say(22, `${node.elementId}: the spoken name is configAria = { button: { 'aria-label': ... } }`);
        }
        if (is(node, 'Stylized text') && around.some((n) => is(n, 'Card Base Container')) && /(^|[;{\s])overflow(-[xy])?:\s*(hidden|clip|auto|scroll)/.test(String(literal(node.propertyValues?.css) ?? ''))) say(22, `${node.elementId}: do not clip text in a card`);
    }),
    // 23. The css of a Stylized text, in the page and in its first state.
    ({ page, say }) => {
        page.nodes.forEach(({ node }) => { const css = is(node, 'Stylized text') && literal(node.propertyValues?.css); if (css) cssFaults(css).forEach((f) => say('', `${node.elementId}: ${f}`)); });
        const seen = new Set();
        each(page.first, (v) => { if (typeof v.css === 'string') cssFaults(v.css).forEach((f) => { if (!seen.has(f)) { seen.add(f); say('', `the first state: ${f}`); } }); });
    },
    // 24, 25. Animation and sound.
    ({ page, say }) => page.nodes.forEach(({ node, around }) => {
        const values = node.propertyValues ?? {};
        if (is(node, 'Animation')) {
            if (/^(data|blob):/.test(String(literal(values.src) ?? ''))) say(24, `${node.elementId}: src needs a real address on the server`);
            if (!around.some((n) => n.definition?.type === 'REPEATER')) say(24, `${node.elementId} plays only once: put it in a Repeater that can be emptied and filled`);
        }
        if (is(node, 'Audio player')) {
            const start = values.sources?.type === 'STATE_BINDING' ? values.sources.binding.address.reduce((o, k) => o?.[k], page.first) : literal(values.sources);
            if (!Array.isArray(start) || start.length) say(25, `${node.elementId}: start with an empty list of sources`);
            if (literal(values.autoplay) !== true) say(25, `${node.elementId}: autoplay must be true`);
            const hidden = around[0]?.styles?.default ?? {};
            if (hidden.width !== '1px' || hidden.height !== '1px' || hidden.overflow !== 'hidden') say(25, `${node.elementId}: put it in a Container of 1 by 1 px with overflow hidden`);
        }
        // 26. Input URL as a key field.
        if (is(node, 'Input URL') && !(literal(values.manageInvalid) === true && literal(values.invalid) === false && literal(values.manageValue) === true && literal(values.value) === '')) {
            say(26, `${node.elementId}: set manageInvalid true, invalid false, manageValue true and an empty value`);
        }
        // 27. Tabs and the Confirmation message.
        if (is(node, 'Tabs')) (node.overrides?.composition ?? []).forEach((body) => { if (body.styles?.default?.display !== 'block') say(27, `${body.elementId}: the body of a tab needs display: block`); });
        if (is(node, 'Confirmation message') && String(literal(values.header) ?? '').length > 30) say(27, `${node.elementId}: its header is one line. Put the sentence in caption`);
    }),
    // 31. Only our own names are preferences.
    ({ page, say }) => page.data.forEach((d) => {
        if (d.definition?.id !== '0b84084c536910105a20ddeeff7b124b') return;
        const name = String(literal(d.inputValues?.name) ?? '');
        if (!SMALL.includes(name.split('.').pop())) say(31, `${d.elementId}: "${name}" is not one of our preferences: night, settings, seen`);
    }),
    // 32. A page that waits for the server has its own time limit.
    ({ page, say, includes }) => page.scripts.forEach((s) => {
        const code = allCode(s, includes);
        if (/api\.data\??\.(\w+|\[[^\]]+\])\??\.execute\(/.test(code) && !/timing\.setTimeout/.test(code)) say(32, `script ${s.name} calls the server and sets no time limit of its own`);
    }),
];

function checkRows({ rows, includes, pages }) {
    const faults = [];
    // 4. One page never stands under two parents.
    const parents = new Map();
    for (const r of rows('sys_ux_screen')) {
        const page = plain(r.fields.macroponent), parent = plain(r.fields.parent_macroponent);
        if (parents.has(page) && parents.get(page) !== parent) faults.push(`rule 4: the page of the screen "${plain(r.fields.name)}" stands under two parents`);
        parents.set(page, parent);
    }
    // 9. An include is one function that gets { imports }.
    for (const { name, code, uses } of includes.values()) {
        const study = studyCode(code);
        study.faults.forEach((f) => faults.push(`include ${name}: ${f}`));
        if (study.tops.length !== 1 || study.tops[0] !== 'include') faults.push(`rule 9: the include ${name} must be one function include and nothing else`);
        else if (!/^\{\s*imports\b/.test(study.first)) faults.push(`rule 9: the include ${name} must be function include({ imports }, ...)`);
        const listed = uses.map((id) => includes.get(id)?.name);
        study.imports.map((n) => n.split('.').pop()).forEach((n) => { if (!listed.includes(n)) faults.push(`rule 9: the include ${name} does not list ${n}`); });
    }
    // 19. Error pages have an access rule of their own.
    for (const r of rows('sys_ux_page_registry')) {
        const routes = Object.values(json(r.fields.auth_routes, {}) ?? {}).filter((x) => typeof x === 'string');
        routes.forEach((route) => { if (!rows('sys_security_acl').some((a) => plain(a.fields.name).endsWith(`.${plain(r.fields.path)}.${route}`))) faults.push(`rule 19: the error page "${route}" has no route ACL of its own`); });
    }
    // Native, and 28.
    for (const table of ['sys_ui_page', 'sys_ux_lib_component', 'sys_ux_lib_source_script', 'sys_ui_macro']) if (rows(table).length) faults.push(`native: the package has a row of ${table}`);
    pages.forEach((page) => { if (page.name && plain(page.row.fields.extends) !== '19be392623033300f4b4c50947bf65ba') faults.push(`native: ${page.name} does not extend the Page Template, so UI Builder cannot open it`); });
    return faults;
}

// ---- the checks of the files and of the package ----

const under = (folder) => (existsSync(folder) ? readdirSync(folder).flatMap((f) => { const p = join(folder, f); return statSync(p).isDirectory() ? under(p) : [p]; }) : []);
/** The Fluent and server files. `files` = [{ name, text }]. */
export function checkSource(files) {
    const faults = [];
    const rights = files.find((f) => /privileges\.now\.ts$/.test(f.name))?.text ?? '';
    for (const { name, text } of files) {
        if (/\.now\.ts$/.test(name)) {
            for (const [, body] of text.matchAll(/ChoiceColumn\(\{([\s\S]*?)choices:/g)) {
                if (!/dropdown: 'dropdown_with(out)?_none'/.test(body)) faults.push(`rule 5: ${name}: a ChoiceColumn has no dropdown, so people see the raw value`);
                else if (/without_none/.test(body) && !/default:/.test(body)) faults.push(`rule 5: ${name}: a ChoiceColumn with no empty line needs a default`);
            }
            if (/table: 'sys_attachment(_doc)?'/.test(text)) faults.push(`rule 6: ${name}: the build drops sys_attachment rows. Ship them as XML in metadataDir`);
            if ((text.match(/table: 'sys_ux_form_action'/g) ?? []).length > 1) faults.push(`rule 6: ${name}: ship several form actions as XML in metadataDir`);
            for (const [, body] of text.matchAll(/^(?:export const \w+ = )?Record\(\{([\s\S]*?)^\}\)/gm)) if (/\broles: \[\s*[^'"\]\s]/.test(body)) faults.push(`rule 28: ${name}: roles in a Record() are names, not Role objects`);
        }
        if (/src\/server\/|^server\//.test(name)) {
            if (/savePreference\(/.test(text)) faults.push(`rule 31: ${name}: a preference written on the server does not reach an open page`);
            // 29. The rights of the calls that our server code makes.
            for (const [call, target] of [['.insert()', 'GlideRecord.insert'], ['.update()', 'GlideRecord.update'], ['.deleteRecord()', 'GlideRecord.deleteRecord'], ['.deleteMultiple()', 'GlideRecord.deleteMultiple'],
                ['.setValue(', 'GlideRecord.setValue'], ['response.setStatus(', 'ScriptableServiceResultBuilder.setStatus'], ['response.setBody(', 'ScriptableServiceResultBuilder.setBody']]) {
                if (text.includes(call) && !rights.includes(`'${target}'`)) faults.push(`rule 29: ${name} calls ${target}, and privileges.now.ts has no row for it`);
            }
        }
    }
    return faults;
}
/** The files of the built package. `files` = [{ name, text }]. */
export function checkFiles(files, { allowDelete = false } = {}) {
    const faults = [];
    for (const { name, text } of files) {
        if (!allowDelete && /action="DELETE"/.test(text) && !/sys_choice/.test(name)) faults.push(`rule 30: the install would delete rows: ${name}`);
        if (text.includes('[object Object]')) faults.push(`rule 28: ${name} holds [object Object]`);
        for (const [tag] of text.matchAll(/<element [^>]*>/g)) if (/\bchoice="0"/.test(tag) && new RegExp(`${/name="(\\w+)"/.exec(tag)?.[1]}[\\s\\S]*<sys_choice`).test(text)) faults.push(`rule 5: ${name}: a choice column shows raw values`);
    }
    return [...new Set(faults)];
}

/** All checks for what is given. */
export function checkAll({ records = [], folder, source, allowDelete }) {
    const known = read(records);
    const faults = checkRows(known);
    for (const page of known.pages) {
        const say = (rule, text) => { const f = `${page.name}: ${rule === '' ? '' : rule === 'native' ? 'native: ' : `rule ${rule}: `}${text}`; if (!faults.includes(f)) faults.push(f); };
        for (const check of CHECKS) check({ page, say, includes: known.includes });
    }
    const load = (path, root) => ({ name: path.slice(root.length + 1), text: readFileSync(path, 'utf8') });
    if (source) faults.push(...checkSource(under(source).filter((p) => /\.(ts|js)$/.test(p) && !/generated|fluent\/native\/includes/.test(p)).map((p) => load(p, source))));
    if (folder) faults.push(...checkFiles(under(folder).filter((p) => p.endsWith('.xml')).map((p) => load(p, folder)), { allowDelete }));
    return faults;
}
