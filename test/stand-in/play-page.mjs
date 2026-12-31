// A stand-in for the page runtime of the play page, with a clock of its own. It runs the rows of a page as they go to the instance: the first state, the
// bindings, the events, the client scripts and the includes, in strict code with only the names that the platform allows.
// It proves our rows and scripts, not the platform.
//   const page = openPage(records, { brokers: { load: () => answer }, ... });
//   page.wait(100); page.press('again_button'); page.show('line').text; page.press('place', page.items('board')[15]);
import assert from 'node:assert/strict';
import { includeRecords } from '../../scripts/build-includes.mjs';

const ALLOWED = ['Array', 'Boolean', 'Date', 'Error', 'Infinity', 'JSON', 'Map', 'Math', 'NaN', 'Number', 'Object', 'Promise', 'RegExp', 'Set', 'String', 'Symbol', 'TypeError',
    'WeakMap', 'Float32Array', 'Int16Array', 'Uint8Array', 'console', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined'];
/** Compiles a function text. Any name that a page script does not have stops the test. */
function compile(code, globals) {
    const own = Object.keys(globals);
    const wall = new Proxy({}, { has: (_, name) => typeof name === 'string' && !ALLOWED.includes(name) && !own.includes(name),
        get: (_, name) => { if (name === Symbol.unscopables) return undefined; throw new Error(`A page script has no global "${String(name)}".`); } });
    return new Function('wall', ...own, `with(wall){ return (function(){"use strict";\nreturn (${code}\n);})() }`)(wall, ...own.map((name) => globals[name]));
}
const CLICKS = { 'Card Base Container': 'sn_card.NOW_CARD#CLICKED' };
const flat = (nodes, parents = []) => nodes.flatMap((n) => [{ node: n, parents }, ...flat(n.overrides?.composition ?? [], [...parents, n])]);

/**
 * brokers  elementId of a resource -> (input) => answer. The answer goes to the scripts as it comes from the platform.
 *          'none': it never answers. 'fail': the platform tells that it failed. { ms, answer }: the same after this time. Without an entry a write is only noted.
 * late     ms between setState and its update. 0 runs the update at once.
 * twice    runs each update two times and takes the second answer.
 * clone    gives each state value as a copy, so nothing can lean on an object staying the same.
 * As on the platform: `api.state` is a copy from the start of the script, so it is old inside a timer, and in the handler of a data
 * resource an update of setState does not run at once, only after the script.
 */
export function openPage(records, { brokers = {}, late = 0, twice = false, clone = false, answerMs = 200, start = Date.UTC(2030, 0, 1) } = {}) {
    const fields = records.find((r) => r.table === 'sys_ux_macroponent').fields;
    const includes = new Map(includeRecords().map((r) => [r.sys_id, r.fields]));
    const scripts = new Map(records.filter((r) => r.table === 'sys_ux_client_script').map((r) => [r.sys_id, r.fields]));
    const events = new Map(records.filter((r) => r.table === 'sys_ux_event').map((r) => [r.sys_id, r.fields.event_name]));
    const nodes = new Map(flat(fields.composition).map((one) => [one.node.elementId, one]));
    const state = Object.fromEntries(fields.state_properties.map((p) => [p.name, structuredClone(p.initialValue.value)]));
    const data = Object.fromEntries(fields.data.map((d) => [d.elementId, {}]));
    const seen = { calls: [], emit: [], focus: [], errors: [], status: [], spoken: [], sounds: 0, writes: 0, opened: [], most: 0 };
    let now = start, order = 0;
    const jobs = [];
    const at = (ms, fn) => { const id = (order += 1); jobs.push({ id, when: now + Math.max(0, ms ?? 0), fn }); return id; };

    // ---- scripts ----
    const globals = { Date: Object.assign(function () { throw new Error('new Date is not needed'); }, { now: () => now }), console: { error: (e) => seen.errors.push(e), log() {} } };
    const compiled = new Map();
    const code = (key, text) => { if (!compiled.has(key)) compiled.set(key, compile(text, globals)); return compiled.get(key); };
    const importsOf = (list) => {
        const ids = String(list || '').split(',').filter(Boolean);
        return new Proxy({}, { get: (_, name) => {
            const id = ids.find((one) => includes.get(one)?.api_name === name);
            if (!id) throw new Error(`The script does not list the include ${String(name)}.`);
            return (...more) => code(id, includes.get(id).script)({ imports: importsOf(includes.get(id).includes) }, ...more);
        } });
    };
    const helpers = { focus: (id) => { assert.ok(nodes.has(id), `focus on "${id}", which is not there`); seen.focus.push(id); }, screen: { updateStatus: (one) => seen.status.push(one) },
        timing: { setTimeout: (fn, ms) => at(ms, fn), clearTimeout: (id) => { const i = jobs.findIndex((job) => job.id === id); if (i >= 0) jobs.splice(i, 1); } } };
    let waiting = null; // the updates of a data handler that is running
    const makeApi = () => ({ state: Object.freeze({ ...state }), emit: (name, payload) => { seen.emit.push({ name, payload }); if (name === 'SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED') seen.spoken.push(payload.message); },
        data: Object.fromEntries(Object.entries(data).map(([id, one]) => [id, { ...one, execute: (input) => ask(id, input), refresh: (input) => ask(id, input) }])),
        setState(name, value) {
            assert.ok(name in state, `the page has no state "${name}"`);
            const update = () => {
                const old = state[name];
                if (twice && typeof value === 'function') value({ currentValue: old });
                const next = typeof value === 'function' ? value({ currentValue: old }) : value;
                assert.notEqual(next, undefined, `the state "${name}" would be undefined`);
                if (next === old) return;
                seen.writes += 1;
                if (name === 'sound' && next.length) seen.sounds += 1;
                state[name] = clone ? structuredClone(next) : next;
            };
            if (late) at(late, update); else if (waiting) waiting.push(update); else update();
        } });
    function runScript(id, event) {
        const script = scripts.get(id);
        assert.ok(script, `no client script ${id}`);
        code(id, script.script)({ api: makeApi(), event, helpers, imports: importsOf(script.includes) });
    }

    // ---- values ----
    const walk = (from, address, what) => address.reduce((one, key) => { assert.ok(one !== null && one !== undefined && key in Object(one), `${what} ${address.join('.')} has no "${key}"`); return one[key]; }, from);
    function value(v, item, payload) {
        if (v === null || v === undefined || typeof v !== 'object' || !v.type) return v;
        const again = (one) => value(one, item, payload);
        switch (v.type) {
            case 'JSON_LITERAL': return v.value;
            case 'TRANSLATION_LITERAL': return v.value.message;
            case 'STATE_BINDING': return walk(state, v.binding.address, 'state');
            case 'DATA_OUTPUT_BINDING': return v.binding.address.reduce((one, key) => one?.[key], data);
            case 'EVENT_PAYLOAD_BINDING': return walk(payload, v.binding.address, 'payload');
            case 'REPEATER_ITEM_BINDING': return walk(item, v.binding.address, 'item');
            case 'MAP_CONTAINER': return Object.fromEntries(Object.entries(v.container).map(([k, one]) => [k, again(one)]));
            case 'LIST_CONTAINER': return v.container.map(again);
            case 'CLIENT_RESPONSIVE_QUERY': return again(v.value.default);
            case 'BINARY': { const a = again(v.operation.left), b = again(v.operation.right); return { EQUAL: a === b, OR: a || b, AND: a && b }[v.operation.operator]; }
            case 'UNARY': return !again(v.operation.operand);
            case 'CLIENT_TRANSFORM': { const all = again(v.transform.operands); return v.transform.operator === 'IF' ? (all[0] ? all[1] : all[2]) : all.join(''); }
            default: throw new Error(`The stand-in does not know ${v.type}.`);
        }
    }

    // ---- events ----
    function fromData(targets, event) {
        const outer = waiting;
        waiting = [];
        fire(targets, event);
        const updates = waiting;
        waiting = outer;
        updates.forEach((update) => update());
    }
    function fire(targets, event, item) {
        // The conditions look at the page as it was at the press.
        for (const t of targets.filter((one) => !one.conditional || value(one.conditional, item, event.payload))) {
            if (t.type === 'CLIENT_SCRIPT') runScript(t.clientScript.sysId, event);
            else if (t.type === 'EVENT') { const payload = value(t.event.payload, item, event.payload); seen.opened.push({ name: events.get(t.event.sysId) ?? t.event.apiName, payload }); }
            else throw new Error(`The stand-in does not know the target ${t.type}.`);
        }
    }
    function ask(id, input = {}) {
        const resource = fields.data.find((d) => d.elementId === id);
        const all = { ...value({ type: 'MAP_CONTAINER', container: resource.inputValues }), ...input };
        seen.calls.push({ id, input: all, at: now });
        const made = brokers[id]?.(all) ?? null;
        const { ms = answerMs, answer = made } = made?.ms !== undefined || made?.answer !== undefined ? made : {};
        if (answer === 'none') return;
        at(ms, () => {
            const failed = answer === 'fail', kind = resource.readEvaluationMode === 'EAGER' ? 'FETCH' : 'OP';
            if (!failed && answer) data[id] = answer;
            else if (failed) delete data[id].output;
            const name = `sn_uxf.DATA_${kind}_${failed ? 'FAILED' : 'SUCCEEDED'}`;
            fromData(resource.eventMappings.filter((m) => m.sourceEventApiName === name).flatMap((m) => m.targets), { elementId: id, name, payload: failed ? {} : { data: answer ?? {} }, context: {} });
        });
    }
    const pageEvent = (name, payload = {}) => fire(fields.internal_event_mappings[name] ?? [], { name, payload, context: {} });

    const page = {
        state, seen, data, value,
        get game() { return state.game; },
        get view() { return state.game.view; },
        now: () => now,
        /** Runs all that is due in the next `ms`. */
        wait(ms = 1) {
            const until = now + ms;
            for (;;) {
                const job = jobs.reduce((a, b) => (b.when <= until && (!a || b.when < a.when || (b.when === a.when && b.id < a.id)) ? b : a), null);
                if (!job) break;
                jobs.splice(jobs.indexOf(job), 1);
                now = Math.max(now, job.when);
                job.fn();
            }
            now = until;
        },
        isShown(id) { const { node, parents } = nodes.get(id); return ![node, ...parents].some((n) => value(n.isHidden)); },
        /** The values of a part as the player gets them now. */
        show(id, item) { return value({ type: 'MAP_CONTAINER', container: nodes.get(id).node.propertyValues }, item); },
        items: (id) => value(nodes.get(id).node.repeatWith),
        /** Sends an event of a part. The part must be on the page. */
        event(id, name, payload = {}, item) {
            const { node } = nodes.get(id) ?? {};
            assert.ok(node, `no part "${id}"`);
            fire(node.eventMappings.filter((m) => m.sourceEventApiName.endsWith(name)).flatMap((m) => m.targets), { elementId: id, name, payload, context: item ? { item: { value: item } } : {} }, item);
        },
        /** A click or Enter. False when the part takes no press. */
        press(id, item) {
            const props = page.show(id, item);
            assert.ok(page.isShown(id), `"${id}" is hidden`);
            if (props.disabled || props.interaction === 'none') return false;
            page.event(id, '#CLICKED', {}, item);
            return true;
        },
        screen(isActive) { pageEvent('MACROPONENT_PROPERTY_CHANGED', { name: 'screen', value: { isActive } }); },
        /** Looks at every part, so that a binding to nothing stops the test. */
        look() {
            const draw = (n, item) => {
                if (value(n.isHidden, item)) return;
                value({ type: 'MAP_CONTAINER', container: n.propertyValues }, item);
                const items = n.repeatWith ? value(n.repeatWith, item) : null;
                if (n.repeatWith) assert.ok(Array.isArray(items), `${n.elementId} has no list`);
                for (const one of items ?? [item]) (n.overrides?.composition ?? []).forEach((child) => draw(child, one));
            };
            fields.composition.forEach((n) => draw(n));
        },
    };
    for (const d of fields.data) if (d.readEvaluationMode === 'EAGER') ask(d.elementId);
    pageEvent('MACROPONENT_READY');
    page.wait(late + 1);
    return page;
}
