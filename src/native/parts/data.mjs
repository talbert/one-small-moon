// What a page can ask the platform for. Each builder gives one entry for `resources` of page().
// The answer is bound with data('<elementId>', ...). A script reads it as api.data.<elementId>.
import { SCOPE, call, id, lit, on } from './core.mjs';

/** Events of a data resource, for `targets`. */
export const READ = 'sn_uxf.DATA_FETCH_SUCCEEDED';
export const UNREAD = 'sn_uxf.DATA_FETCH_FAILED';
export const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
export const FAILED = 'sn_uxf.DATA_OP_FAILED';

const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
const COUNT = '546cccd25310101024e5ddeeff7b123b';
const WATCHER = 'bba46ec077223010f5025df90f5a9920';
const READ_PREFERENCES = '83114bc453231010c495ddeeff7b12d9';
const SAVE_PREFERENCE = '0b84084c536910105a20ddeeff7b124b';
export const MOONS = `${SCOPE}_moon`;
export const NOTES = `${SCOPE}_note`;
/** The filter value "is me", for a reference to a user: `grower${ME}`. */
export const ME = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe';

/** Any data broker. `eager`: it runs when the page opens, and again when an input changes. Else it waits for call(). */
export const resource = (elementId, broker, kind, inputs, { eager = false, targets = {} } = {}) => ({
    definition: { id: broker, type: kind }, elementId, elementLabel: elementId, inputValues: inputs,
    eventMappings: Object.entries(targets).map(([event, t]) => on(elementId, event, ...[t].flat())), readEvaluationMode: eager ? 'EAGER' : 'EXPLICIT',
});

// ---- our own brokers ----

/**
 * The brokers of the game. All are TRANSFORM brokers on the server code in src/server, for the role of the player only.
 * Each answers { ok: true, round, data } or { ok: false, round, code, message }. `round` comes back as it was sent.
 */
export const BROKERS = {
    save_moon: { name: 'Save moon', does: 'Plays a finished night again and saves it, once.', writes: true, method: 'saveMoon',
        inputs: { seed: 'number', shape: 'string', first: 'boolean', moves: 'string', night_key: 'string', round: 'number' } },
    leave_note: { name: 'Leave note', does: 'Writes a line into the guest book of a moon.', writes: true, method: 'leaveNote',
        inputs: { moon: 'string', text: 'string', round: 'number' } },
    tonight: { name: 'Tonight', does: "Tonight's moon: its key, seed and shape, the best tries and the own best.", method: 'tonight', inputs: { round: 'number' } },
    me: { name: 'Me', does: 'The nights, the best moon, the found things and the next goals of the player.', method: 'me', inputs: { round: 'number' } },
    sky: { name: 'Sky', does: 'One page of finished moons: tonight, all or mine.', method: 'sky', inputs: { tab: 'string', page: 'number', limit: 'number', round: 'number' } },
    moon: { name: 'Moon', does: 'One finished moon with its moves, its place and its guest book.', method: 'moon', inputs: { id: 'string', round: 'number' } },
};
/** The sys_id of one of our own brokers. */
export const brokerOf = (key) => {
    if (!BROKERS[key]) throw new Error(`There is no broker "${key}". See BROKERS in parts/data.mjs.`);
    return id('sys_ux_data_broker_transform', key);
};
/**
 * One of our own brokers: ours('tonight', {}, { targets: { [READ]: scripts.run('tonight') } }).
 * A read (tonight, me, sky, moon) runs when the page opens. Its answer is data('tonight', 'output', 'data', 'name').
 * A write (save_moon, leave_note) waits: api.data.save_moon.execute({ seed, shape, first, moves, night_key, round }) in a script,
 * and the script on [DONE] finds the answer in event.payload.data.output.
 * `eager: false` keeps a read waiting. `elementId` is for a second one of a kind on a page.
 */
export const ours = (key, inputs = {}, { elementId = key, eager = !BROKERS[key]?.writes, targets } = {}) => {
    const broker = brokerOf(key);
    const types = BROKERS[key].inputs;
    for (const name of Object.keys(inputs)) if (!types[name]) throw new Error(`The broker ${key} has no input "${name}".`);
    const empty = { number: 0, string: '', boolean: false };
    return resource(elementId, broker, 'TRANSFORM', Object.fromEntries(Object.entries(types).map(([name, kind]) => [name, inputs[name] ?? lit(empty[kind])])), { eager, targets });
};
/** The target that reads one of our own brokers again: again('sky'). */
export const again = (key, elementId = key, more) => call(elementId, brokerOf(key), 'REFRESH', lit({}), more);

// ---- the stock brokers ----

/** Rows of a table that the player may read. `query` is a text or one binding. Answer: data(id, 'results', 0, 'name', 'displayValue'). */
export const rows = (elementId, table, query, fields, { orderBy = 'sys_created_on', sortType = 'desc', limit = 10, offset = lit(null), targets, eager = true } = {}) =>
    resource(elementId, LOOK_UP, 'COMPOSITE', { table: lit(table), encodedQuery: typeof query === 'string' ? lit(query) : query,
        returnFields: lit(fields), orderBy: lit(orderBy), sortType: lit(sortType), limit: lit(String(limit)), offset, queryCategory: lit(''),
        returnFieldMetadata: lit(false) }, { eager, targets });
/** The number of rows. Answer: data(id, 'output', 'data', 'GlideAggregate_Query', '0', 'count'). */
export const count = (elementId, table, query, targets) => resource(elementId, COUNT, 'GRAPHQL', { table: lit(table),
    encodedQuery: typeof query === 'string' ? lit(query) : query, groupBy: lit(''), returnRowCount: lit(true) }, { eager: true, targets });
/** Hears each new or changed row while the page is open: watcher('new_moons', MOONS, 'scoreISNOTEMPTY', again('sky')). */
export const watcher = (elementId, table, conditions, ...targets) => resource(elementId, WATCHER, 'CLIENT_STATE',
    { table: lit(table), filterConditions: lit(conditions), subscribe: lit(true) },
    { eager: true, targets: { 'sn_record_watcher.RECORD_WATCHER#MESSAGE_RECEIVED': targets } });

// ---- the preferences of the player: they are there on each computer ----

/** The names of our preferences: the running night, the settings, and what the player has seen already. */
export const PREFERENCES = { night: `${SCOPE}.night`, settings: `${SCOPE}.settings`, seen: `${SCOPE}.seen` };
/**
 * Reads preferences when the page opens: readPreferences('mine', ['night', 'settings'], scripts.run('ready')).
 * The script finds a list in api.data.mine.result.preferences, one { name, value } for each that is there. The name is the full one of PREFERENCES.
 */
export const readPreferences = (elementId, names, ...targets) => resource(elementId, READ_PREFERENCES, 'COMPOSITE',
    { preferences: lit(names.map((name) => PREFERENCES[name] ?? name).join(',')), includeRoles: lit(false) }, { eager: true, targets: targets.length ? { [READ]: targets, [UNREAD]: targets } : {} });
/** Writes one preference. In a script: api.data.<elementId>.execute({ name: '<full name>', value: JSON.stringify(x) }). A row holds 65,000 characters. */
export const savePreference = (elementId, name, targets) => resource(elementId, SAVE_PREFERENCE, 'GRAPHQL', { name: lit(PREFERENCES[name] ?? name), value: lit('') }, { targets });
