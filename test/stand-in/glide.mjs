// A small stand-in for Glide, with the unique indexes of our three tables, so that the server code runs in Node.
// Import this file before src/server/moon-core.ts.
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';

const S = 'x_906694_smallmoon_';
export const db = {};
/** An empty database, for the start of each test. It is 2026-12-24, 20:00 in Denver. */
export function resetDb() {
    Object.assign(db, { [`${S}moon`]: [], [`${S}note`]: [], [`${S}night`]: [], now: Date.UTC(2026, 11, 25, 3), user: 'ann', count: 0, errors: [], beforeInsert: null, broken: false });
}
const UNIQUE = { [`${S}moon`]: ['claim', 'once'], [`${S}note`]: ['slot'], [`${S}night`]: ['night_key'] };
const toText = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const plain = (v) => (v === true ? '1' : v === false ? '0' : v === undefined || v === null ? '' : String(v));

class Rows {
    tests = []; sorts = []; from = 0; to = Infinity; at = -1; values = {};
    constructor(table) { this.table = table; if (!db[table]) throw new Error(`No table ${table}`); }
    addQuery(field, op, value) {
        if (value === undefined) [op, value] = ['=', op];
        const is = { '=': (a) => plain(a) === plain(value), '!=': (a) => plain(a) !== plain(value), '>': (a) => Number(a) > Number(value) }[op];
        if (!is) throw new Error(`The stand-in does not know ${op}`);
        this.tests.push((row) => is(row[field]));
    }
    orderBy(field) { this.sorts.push([field, 1]); }
    orderByDesc(field) { this.sorts.push([field, -1]); }
    setLimit(n) { this.to = n; }
    chooseWindow(from, to) { this.from = from; this.to = to; }
    query() {
        if (db.broken) throw new Error('The database sleeps');
        const by = (a, b) => { for (const [f, way] of this.sorts) if (a[f] !== b[f]) return (a[f] < b[f] ? -1 : 1) * way; return 0; };
        this.found = db[this.table].filter((row) => this.tests.every((t) => t(row))).sort(by).slice(this.from, this.to);
    }
    next() { this.at++; return this.at < this.found.length; }
    getValue(field) { const v = plain(this.found[this.at][field]); return v === '' ? null : v; }
    getDisplayValue(field) { const v = this.getValue(field); return v && `${v[0].toUpperCase()}${v.slice(1)} Example`; }
    getUniqueValue() { return this.getValue('sys_id'); }
    initialize() {}
    setValue(field, value) { this.values[field] = value; }
    insert() {
        db.beforeInsert?.(this);
        // An empty value is NULL in the database, and two of them do not clash.
        if (UNIQUE[this.table].some((only) => this.values[only] && db[this.table].some((row) => row[only] === this.values[only]))) return null;
        db.count += 1;
        const row = { ...this.values, sys_id: createHash('md5').update(String(db.count)).digest('hex'), number: `MOON${1000 + db.count}`, sys_created_on: toText(db.now) };
        db[this.table].push(row);
        return row.sys_id;
    }
}
globalThis.__glide = {
    GlideRecord: Rows,
    GlideAggregate: class extends Rows {
        addAggregate() {}
        groupBy(field) { this.group = field; }
        query() {
            super.query();
            const groups = new Map(this.group ? [] : [['', []]]);
            for (const row of this.found) { const k = this.group ? row[this.group] : ''; groups.set(k, [...(groups.get(k) ?? []), row]); }
            this.found = [...groups].map(([k, rows]) => ({ [this.group ?? 'none']: k, rows }));
        }
        getAggregate(kind, field) { const { rows } = this.found[this.at]; return String(kind === 'MAX' ? Math.max(...rows.map((r) => Number(r[field]))) : rows.length); }
    },
    GlideDateTime: class { getNumericValue() { return db.now; } },
    GlideDigest: class { getSHA256Hex(text) { return createHash('sha256').update(text).digest('hex'); } },
    gs: { getUserID: () => db.user, error: (t) => db.errors.push(t), warn() {}, info() {} },
};
registerHooks({ resolve(name, context, next) {
    if (name !== '@servicenow/glide') return next(name, context);
    return { url: `data:text/javascript,${encodeURIComponent('export const { gs, GlideRecord, GlideAggregate, GlideDateTime, GlideDigest } = globalThis.__glide')}`, shortCircuit: true };
} });
