// Runs a page of the game in node: its first state, its client scripts and the includes that each script lists, with a
// virtual clock. It proves our code, not the platform. The server answers come from the real server code and a stand-in.
import { includes, closure, includeId, SCOPE } from '../scripts/build-includes.mjs';

const ALL = includes();
const BY_ID = new Map(Object.keys(ALL).map((name) => [includeId(name), name]));

function importsFor(names) {
    const made = {};
    const inner = {};
    inner.get = (_, key) => {
        const name = key.replace(`${SCOPE}.`, '');
        if (!names.includes(name)) throw new Error(`Attempted to import undeclared client script include: ${key}`);
        return (cache = made) => new Function(`return ${ALL[name].code}`)()({ imports: new Proxy({}, inner) }, cache);
    };
    return new Proxy({}, inner);
}

export function openPage(records, { answers = {}, event = {} } = {}) {
    const page = records.find((r) => r.table === 'sys_ux_macroponent').fields;
    const state = Object.fromEntries(page.state_properties.map((p) => [p.name, structuredClone(p.initialValue.value)]));
    const rows = records.filter((r) => r.table === 'sys_ux_client_script');
    const byId = new Map(rows.map((r) => [r.sys_id, r.fields]));
    const jobs = [];
    let now = 0, order = 0;
    const seen = { emit: [], titles: [], executed: [], refreshed: [] };
    const helpers = {
        timing: { setTimeout: (fn, ms) => { jobs.push({ id: (order += 1), at: now + ms, fn }); return order; },
            clearTimeout: (id) => { const i = jobs.findIndex((j) => j.id === id); if (i >= 0) jobs.splice(i, 1); } },
        screen: { updateStatus: ({ title }) => seen.titles.push(title) },
        focus: () => {},
    };
    const data = {};
    page.data.forEach((r) => {
        data[r.elementId] = { output: answers[r.elementId] ?? null, refresh: () => seen.refreshed.push(r.elementId),
            execute: (input) => seen.executed.push({ name: r.elementId, input }) };
    });
    // As on the platform: `api.state` is a copy from the start of the script, and in the handler of a data resource an update of
    // setState does not run at once.
    let waiting = null;
    const makeApi = () => ({
        state: Object.freeze({ ...state }), data, emit: (name, payload) => seen.emit.push({ name, payload }),
        setState: (name, value) => {
            if (!(name in state)) throw new Error(`the page has no state ${name}`);
            const update = () => { state[name] = typeof value === 'function' ? value({ currentValue: state[name] }) : value; };
            if (waiting) waiting.push(update); else update();
        },
    });
    /** Runs every client script that these targets name. */
    const runTargets = (targets, more = {}) => targets.filter((t) => t.type === 'CLIENT_SCRIPT').forEach((t) => {
        const script = byId.get(t.clientScript.sysId);
        const names = (script.includes ? script.includes.split(',') : []).map((id) => BY_ID.get(id));
        new Function(`return (${script.script})`)()({ api: makeApi(), event: { payload: {}, ...more }, helpers, imports: importsFor(names) });
    });
    const nodes = new Map();
    const walk = (list) => list.forEach((n) => { nodes.set(n.elementId, n); walk(n.overrides?.composition ?? []); });
    walk(page.composition);
    return {
        state, data, seen, nodes, runTargets,
        /** A press or another event of a part. */
        fire(elementId, more = {}) {
            const n = nodes.get(elementId);
            if (!n || !n.eventMappings.length) throw new Error(`no handler on ${elementId}`);
            runTargets(n.eventMappings.flatMap((m) => m.targets), { elementId, ...more });
        },
        /** An event of a data resource: DATA_FETCH_SUCCEEDED and so on. */
        heard(resource, event, output, more = {}) {
            if (output !== undefined) data[resource].output = output;
            const r = page.data.find((d) => d.elementId === resource);
            const mapping = r.eventMappings.find((m) => m.sourceEventApiName.endsWith(event));
            waiting = [];
            runTargets(mapping.targets, { payload: { data: { output: data[resource].output } }, ...more });
            const updates = waiting;
            waiting = null;
            updates.forEach((update) => update());
        },
        page(name, payload) { runTargets(page.internal_event_mappings[name], { payload }); },
        wait(ms) {
            const end = now + ms;
            for (;;) {
                jobs.sort((a, b) => a.at - b.at || a.id - b.id);
                if (!jobs.length || jobs[0].at > end) break;
                const job = jobs.shift();
                now = job.at;
                job.fn();
            }
            now = end;
        },
        ready: () => { runTargets(page.internal_event_mappings.MACROPONENT_READY, { payload: {}, ...event }); },
    };
}
export { closure };
