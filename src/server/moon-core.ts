import { gs, GlideAggregate, GlideDateTime, GlideDigest, GlideRecord } from '@servicenow/glide'
import { moonEngine } from '../engine/moon.js'
import { EMPTY, GUEST_BOOK, SAVE, moonName } from '../words/words.js'
import { msToMidnight, nightKey, nightOfText } from './calendar.js'
import { ENGINE_VERSION } from './engine-version.js'
import { MOST_NOTE, MOST_NOTES, isMoonBody, isRowId, moonOf, noteText, playAgain, readJson, resultText } from './night-rules.js'

// The one place that reads and writes the tables of the game. The REST routes and the data brokers both call it.
// The player always comes from the session, never from the input. Points are never read from the input: the server plays
// the moves with the engine of the game and counts for itself.

export type Answer =
    | { ok: true; status: number; data: any }
    | { ok: false; status: number; code: string; message: string }

export const MOON_TABLE = 'x_906694_smallmoon_moon'
export const NOTE_TABLE = 'x_906694_smallmoon_note'
export const NIGHT_TABLE = 'x_906694_smallmoon_night'
const MOST_SEED = 2147483646
const BEST = 10 // moons in the list of tonight
const RUNGS = 5 // next goals above the best of the player
const HISTORY = 100 // nights of the player for the charts
const NOTES = 50
const GRACE_MS = 3600000 // so long after midnight in Denver the night of yesterday still takes moons

const E: any = moonEngine()
const SHAPES = Object.keys(E.SHAPES)

/** `message` is a sentence for the player. */
const ERRORS: Record<string, { status: number; message: string }> = {
    invalid_body: { status: 400, message: 'The sky could not read this. It was not saved.' },
    bad_moves: { status: 422, message: SAVE.refused },
    not_finished: { status: 422, message: 'This night is not over yet. A moon goes up when it is finished.' },
    wrong_night: { status: 409, message: "This is not the moon of that night, so it cannot count for tonight's moon." },
    night_gone: { status: 409, message: SAVE.nightGone },
    taken: { status: 409, message: SAVE.taken },
    first_taken: { status: 409, message: SAVE.firstTaken },
    note_limit: { status: 409, message: GUEST_BOOK.limit },
    no_moon: { status: 404, message: `${EMPTY.moon.title}. ${EMPTY.moon.words}` },
    note_empty: { status: 422, message: GUEST_BOOK.blank },
    note_too_long: { status: 422, message: `The note is too long. ${MOST_NOTE} letters fit.` },
    save_failed: { status: 500, message: SAVE.failed },
    note_failed: { status: 500, message: GUEST_BOOK.failed },
    read_failed: { status: 500, message: EMPTY.failed.words },
}
function failure(code: string): Answer {
    return { ok: false, status: ERRORS[code]!.status, code, message: ERRORS[code]!.message }
}
/** Runs one call. A fault goes to the log and never to the player. */
function safely(what: string, code: string, work: () => Answer): Answer {
    try {
        return work()
    } catch (e) {
        gs.error('One Small Moon: ' + what + ' failed. ' + e)
        return failure(code)
    }
}

// ---- rows ----

function find(table: string, tests: Record<string, unknown>, more?: (row: any) => void): any {
    const row: any = new GlideRecord(table as any)
    for (const name of Object.keys(tests)) row.addQuery(name, tests[name])
    if (more) more(row)
    row.query()
    return row
}
const first = (table: string, tests: Record<string, unknown>, more?: (row: any) => void): any => {
    const row = find(table, tests, (r) => {
        if (more) more(r)
        r.setLimit(1)
    })
    return row.next() ? row : null
}
/** The sys_id of the new row, or '' when the table refused it, for example by a unique index. */
function insert(table: string, values: Record<string, unknown>): string {
    try {
        const row: any = new GlideRecord(table as any)
        row.initialize()
        for (const name of Object.keys(values)) row.setValue(name, values[name])
        return String(row.insert() || '')
    } catch (e) {
        return ''
    }
}
function count(table: string, tests: Record<string, unknown>, above?: number): number {
    const rows: any = new GlideAggregate(table as any)
    for (const name of Object.keys(tests)) rows.addQuery(name, tests[name])
    if (above !== undefined) rows.addQuery('score', '>', above)
    rows.addAggregate('COUNT')
    rows.query()
    return rows.next() ? Number(rows.getAggregate('COUNT')) : 0
}
const text = (row: any, name: string): string => String(row.getValue(name) || '')
const number = (row: any, name: string): number => Number(row.getValue(name) || 0)
const yes = (row: any, name: string): boolean => text(row, name) === '1'
const person = (row: any, name: string): string => String(row.getDisplayValue(name) || 'Somebody')
const highest = (row: any): void => {
    row.orderByDesc('score')
    row.orderBy('number')
}
const nowMs = (): number => new GlideDateTime().getNumericValue()

// ---- tonight's moon ----

/**
 * The seed and the shape of a night. They do not exist before somebody first asks in that night, and they are not made from the
 * date, so nobody can know them early. The unique index on night_key keeps one row when two players ask first at the same moment:
 * both read the row that won. No player, page or web service can read this table.
 */
function nightRow(key: string, make: boolean): { seed: number; shape: string } | null {
    let row = first(NIGHT_TABLE, { night_key: key })
    if (!row && make) {
        insert(NIGHT_TABLE, { night_key: key, seed: 1 + Math.floor(Math.random() * MOST_SEED), shape: SHAPES[Math.floor(Math.random() * SHAPES.length)] })
        row = first(NIGHT_TABLE, { night_key: key })
    }
    return row ? { seed: number(row, 'seed'), shape: text(row, 'shape') } : null
}
/** The best points of each player in one night, the highest first. */
function bestOfNight(key: string): { grower: string; score: number }[] {
    const rows: any = new GlideAggregate(MOON_TABLE as any)
    rows.addQuery('night_key', key)
    rows.addAggregate('MAX', 'score')
    rows.groupBy('grower')
    rows.query()
    const out: { grower: string; score: number }[] = []
    while (rows.next()) out.push({ grower: String(rows.getValue('grower') || ''), score: Number(rows.getAggregate('MAX', 'score')) })
    return out.sort((a, b) => b.score - a.score)
}
/** The place of a player in a night: only the best try of each player counts. */
function placeInNight(all: { grower: string; score: number }[], player: string): { rank: number; of: number; score: number } | null {
    const own = all.filter((one) => one.grower === player)[0]
    return own ? { rank: 1 + all.filter((one) => one.score > own.score).length, of: all.length, score: own.score } : null
}

/** GET tonight */
export function tonightCore(): Answer {
    return safely('reading tonight', 'read_failed', () => {
        const player = gs.getUserID()
        const ms = nowMs()
        const key = nightKey(ms)
        const night = nightRow(key, true)
        if (!night) return failure('read_failed')
        const all = bestOfNight(key)
        const place = placeInNight(all, player)
        const bestTry = (grower: string) => cardOf(first(MOON_TABLE, { night_key: key, grower }, highest), player)
        const best = all.slice(0, BEST).map((one) => bestTry(one.grower))
        const mine = place ? Object.assign(bestTry(player), { rank: place.rank, of: place.of }) : null
        return { ok: true, status: 200, data: { key, seed: night.seed, shape: night.shape, name: moonName(night.seed, ''), best, mine, of: all.length, ms_left: msToMidnight(ms) } }
    })
}

// ---- a moon as the pages show it ----

function cardOf(row: any, player: string): any {
    return {
        sys_id: String(row.getUniqueValue()), number: text(row, 'number'), name: text(row, 'name'), grower: person(row, 'grower'), mine: text(row, 'grower') === player,
        score: number(row, 'score'), turns: number(row, 'turns'), best: text(row, 'best_thing'), ended: text(row, 'ended'), shape: text(row, 'shape'),
        cells: readJson(text(row, 'cells'), []), night_key: text(row, 'night_key'), created: text(row, 'sys_created_on'), day: nightOfText(text(row, 'sys_created_on')),
    }
}
/** The place of a moon among all moons. Moons with the same points share a place. */
const placeOf = (score: number) => ({ rank: 1 + count(MOON_TABLE, {}, score), of: count(MOON_TABLE, {}) })

/** The moons just above these points, the lowest first, and then the highest of all: so the last goal is always the top of the sky. */
function above(score: number, player: string, most: number): { name: string; score: number; sys_id: string }[] {
    const goal = (row: any) => ({ name: moonOf(person(row, 'grower'), text(row, 'name')), score: number(row, 'score'), sys_id: String(row.getUniqueValue()) })
    const row = find(MOON_TABLE, {}, (r) => {
        r.addQuery('score', '>', score)
        r.addQuery('grower', '!=', player)
        r.orderBy('score')
        r.setLimit(most)
    })
    const out: any[] = []
    while (row.next()) out.push(goal(row))
    if (out.length === most && most > 1) {
        const top = first(MOON_TABLE, {}, (r) => {
            r.addQuery('grower', '!=', player)
            highest(r)
        })
        if (top && number(top, 'score') > out[out.length - 1].score) out.push(goal(top))
    }
    return out
}
const bestOf = (player: string, not = ''): any => first(MOON_TABLE, { grower: player }, (r) => {
    if (not) r.addQuery('sys_id', '!=', not)
    highest(r)
})

// ---- save ----

/** The moon in the sky with this seed and this result, the one of this player first. */
function twin(body: any, night: any, player: string): any {
    const cells = JSON.stringify(night.cells)
    const row = find(MOON_TABLE, { seed: body.seed, score: night.score })
    let other: string | null = null
    while (row.next()) {
        if (text(row, 'shape') !== body.shape || yes(row, 'first') !== body.first || text(row, 'cells') !== cells) continue
        if (text(row, 'grower') === player) return { mine: true, row: first(MOON_TABLE, { sys_id: String(row.getUniqueValue()) }) }
        other = String(row.getUniqueValue())
    }
    return other ? { mine: false } : null
}

/** POST moons. `body` = { seed, shape, first, moves, night_key }. Points in it are ignored. */
export function saveMoonCore(body: any): Answer {
    if (!isMoonBody(body, SHAPES)) return failure('invalid_body')
    return safely('saving a moon', 'save_failed', () => {
        const player = gs.getUserID()
        const played = playAgain(E, body)
        if (!played) return failure('bad_moves')
        const { night, grown } = played
        if (!night.over) return failure('not_finished')

        // A night that is in the sky already: the same answer again for its grower, at any later time. Nobody else can take it.
        const there = twin(body, night, player)
        if (there) return there.mine ? saved(there.row, player, 'same') : failure('taken')
        if (body.first && first(MOON_TABLE, { grower: player, first: true })) return failure('first_taken')

        if (body.night_key) {
            // A night that began before midnight still counts for its own day, for a short time.
            const ms = nowMs()
            if (body.night_key > nightKey(ms)) return failure('wrong_night')
            if (body.night_key < nightKey(ms - GRACE_MS)) return failure('night_gone')
            const row = nightRow(body.night_key, body.night_key === nightKey(ms))
            if (!row || row.seed !== body.seed || row.shape !== body.shape) return failure('wrong_night')
        }

        // Two columns with a unique index, so the database decides also when two saves come at the same moment. `claim` is the seed and
        // a hash of the result: one moon once, whoever sends it. `once` lets one first night in for each player.
        const claim = `${body.seed}:${new GlideDigest().getSHA256Hex(resultText(body, night))}`
        const once = body.first ? `first:${player}` : claim
        const id = insert(MOON_TABLE, {
            claim, once, grower: player, name: moonName(body.seed, night.best), seed: body.seed, shape: body.shape, first: body.first, night_key: body.night_key, moves: body.moves,
            score: night.score, turns: night.turn, best_thing: night.best, ended: night.over, cells: JSON.stringify(night.cells), grown: JSON.stringify(grown),
            engine_version: ENGINE_VERSION,
        })
        const row = first(MOON_TABLE, { claim })
        if (row) return text(row, 'grower') === player ? saved(row, player, id ? 'new' : 'same') : failure('taken')
        if (body.first && first(MOON_TABLE, { once })) return failure('first_taken')
        gs.error('One Small Moon: the row of a moon could not be written.')
        return failure('save_failed')
    })
}
/** What the page of the result needs. `fit`: new, or same when this night was in the sky already. */
function saved(row: any, player: string, fit: string): Answer {
    const card = cardOf(row, player)
    const other = bestOf(player, card.sys_id)
    const before = other ? number(other, 'score') : 0
    const night = card.night_key ? placeInNight(bestOfNight(card.night_key), player) : null
    return { ok: true, status: fit === 'new' ? 201 : 200, data: Object.assign(card, placeOf(card.score), {
        fit, is_best: !other || card.score > before, my_best: Math.max(before, card.score), next: above(card.score, player, 1)[0] || null, night,
        grown: readJson(text(row, 'grown'), {}) }) }
}

// ---- the player ----

/** GET me */
export function meCore(): Answer {
    return safely('reading a player', 'read_failed', () => {
        const player = gs.getUserID()
        const found: Record<string, { count: number; first: string }> = {}
        const history: any[] = []
        let nights = 0
        const row = find(MOON_TABLE, { grower: player }, (r) => {
            r.orderBy('sys_created_on')
            r.orderBy('number')
        })
        while (row.next()) {
            nights += 1
            const day = nightOfText(text(row, 'sys_created_on'))
            const grown = readJson(text(row, 'grown'), {})
            for (const name of Object.keys(grown)) {
                if (!found[name]) found[name] = { count: 0, first: day }
                found[name]!.count += Number(grown[name]) || 0
            }
            history.push({ sys_id: String(row.getUniqueValue()), name: text(row, 'name'), score: number(row, 'score'), turns: number(row, 'turns'), best: text(row, 'best_thing'), ended: text(row, 'ended'), day })
            if (history.length > HISTORY) history.shift()
        }
        const top = nights ? bestOf(player) : null
        const best = top ? Object.assign(cardOf(top, player), placeOf(number(top, 'score'))) : null
        const goals: any[] = above(best ? best.score : 0, player, RUNGS)
        if (best) goals.unshift({ mine: true, score: best.score })
        return { ok: true, status: 200, data: { nights, best, found, goal: goals[0] || null, goals, history } }
    })
}

// ---- the night sky ----

/** One page of moons. tab: tonight (the best first), all (the best first) or mine (the newest first). `page` counts from 0. */
export function skyCore(input: any): Answer {
    return safely('reading the sky', 'read_failed', () => {
        const player = gs.getUserID()
        const tab = ['tonight', 'all', 'mine'].indexOf(input.tab) >= 0 ? input.tab : 'all'
        const limit = Math.min(48, Math.max(1, Math.floor(Number(input.limit)) || 24))
        const page = Math.min(10000, Math.max(0, Math.floor(Number(input.page)) || 0))
        const tests: Record<string, unknown> = tab === 'tonight' ? { night_key: nightKey(nowMs()) } : tab === 'mine' ? { grower: player } : {}
        const row = find(MOON_TABLE, tests, (r) => {
            if (tab === 'mine') r.orderByDesc('number')
            else highest(r)
            r.chooseWindow(page * limit, (page + 1) * limit)
        })
        const moons: any[] = []
        while (row.next()) moons.push(cardOf(row, player))
        return { ok: true, status: 200, data: { tab, page, limit, of: count(MOON_TABLE, tests), moons } }
    })
}

/**
 * One moon with its moves and its guest book. Tonight's moon is the same for everybody, so the moves of another player stay hidden until
 * midnight: `hidden` is true then and `moves` is empty. `same_rules` is false for a moon of an older engine: its moves may give another moon now.
 */
export function moonCore(id: unknown): Answer {
    if (!isRowId(id)) return failure('no_moon')
    return safely('reading a moon', 'read_failed', () => {
        const player = gs.getUserID()
        const row = first(MOON_TABLE, { sys_id: id })
        if (!row) return failure('no_moon')
        const card = cardOf(row, player)
        const hidden = !card.mine && Boolean(card.night_key) && card.night_key === nightKey(nowMs())
        return { ok: true, status: 200, data: Object.assign(card, placeOf(card.score), {
            seed: number(row, 'seed'), first: yes(row, 'first'), hidden, moves: hidden ? '' : text(row, 'moves'), grown: readJson(text(row, 'grown'), {}),
            same_rules: text(row, 'engine_version') === ENGINE_VERSION, notes: notesOf(String(id), player), notes_count: count(NOTE_TABLE, { moon: id }) }) }
    })
}
function notesOf(moon: string, player: string): any[] {
    const row = find(NOTE_TABLE, { moon }, (r) => {
        r.orderByDesc('number')
        r.setLimit(NOTES)
    })
    const out: any[] = []
    while (row.next()) {
        out.push({ sys_id: String(row.getUniqueValue()), number: text(row, 'number'), author: person(row, 'author'), mine: text(row, 'author') === player, text: text(row, 'text'),
            created: text(row, 'sys_created_on'), day: nightOfText(text(row, 'sys_created_on')) })
    }
    return out
}
/** Writes one line into the guest book of a moon, under the name of the player. */
export function leaveNoteCore(body: any): Answer {
    if (!body || !isRowId(body.moon)) return failure('no_moon')
    const words = noteText(body.text)
    if (!words) return failure('note_empty')
    if (words.length > MOST_NOTE) return failure('note_too_long')
    return safely('writing a note', 'note_failed', () => {
        if (!first(MOON_TABLE, { sys_id: body.moon })) return failure('no_moon')
        const player = gs.getUserID()
        const own = () => count(NOTE_TABLE, { moon: body.moon, author: player })
        if (own() >= MOST_NOTES) return failure('note_limit')
        // Each note of an author takes one of 3 numbered slots, and the slot has a unique index: two sends at once cannot make a fourth.
        let id = ''
        for (let n = 1; n <= MOST_NOTES && !id; n++) id = insert(NOTE_TABLE, { moon: body.moon, author: player, text: words, slot: `${body.moon}:${player}:${n}` })
        if (!id) return failure(own() >= MOST_NOTES ? 'note_limit' : 'note_failed')
        return { ok: true, status: 201, data: { notes: notesOf(body.moon, player), notes_count: count(NOTE_TABLE, { moon: body.moon }) } }
    })
}
