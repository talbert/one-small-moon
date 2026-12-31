// What the server checks and counts before it writes. Plain code with no Glide, so the tests run it in Node.

export const MOST_MOVES = 4000
export const MOST_NOTE = 200
export const MOST_NOTES = 3 // notes of one author on one moon
const MOST_SEED = 2147483646 // the largest value that fits the Integer column
const MOVES = /^(?:M[0-9a-z]|[PUF0-9a-z])*$/
const DAY = /^20\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/
const ROW = /^[0-9a-f]{32}$/

const isWhole = (n, least, most) => typeof n === 'number' && Math.floor(n) === n && n >= least && n <= most
export const isRowId = (value) => typeof value === 'string' && ROW.test(value)

/** Checks what the page sent for a finished night. `shapes` are the names of the engine. */
export function isMoonBody(body, shapes) {
    return Boolean(body) && isWhole(body.seed, 1, MOST_SEED)
        && typeof body.shape === 'string' && shapes.indexOf(body.shape) >= 0
        && typeof body.first === 'boolean'
        && typeof body.moves === 'string' && body.moves.length > 0 && body.moves.length <= MOST_MOVES && MOVES.test(body.moves)
        && (body.night_key === '' || (typeof body.night_key === 'string' && DAY.test(body.night_key)))
        // The first night has its things on fixed places of the full moon, and tonight's moon is the same for everybody.
        && !(body.first && (body.shape !== 'full' || body.night_key))
}

/** One line of text with no control letters and no space at the ends. */
export const noteText = (value) => String(value === undefined || value === null ? '' : value).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim()

/**
 * The text whose hash is in the claim, beside the seed: what the replay gave. The moves are not in it, because many texts of moves
 * give the same moon (two pocket presses change nothing).
 */
export const resultText = ({ shape, first }, night) => `${shape}/${first ? 'first' : 'later'}/${night.score}/${JSON.stringify(night.cells)}`

/**
 * Plays the night again. Gives { night, grown }, or null when a move is not allowed. `grown` counts the 13 things of the almanac:
 * what the engine counts, and the sprouts and moonbeams that the player put down. A move that was taken back does not count.
 */
export function playAgain(E, { seed, shape, first, moves }) {
    const all = E.split(moves)
    if (all.join('') !== moves) return null
    let night = E.begin({ seed, shape, first })
    let now = { sprout: 0, moonbeam: 0 }
    let before = now
    for (const move of all) {
        const done = E.play(night, move)
        if (!done) return null
        night = done.night
        if (move === 'U') {
            now = before
            continue
        }
        before = now
        if (done.story.some((s) => s.kind === 'beam')) now = { ...now, moonbeam: now.moonbeam + 1 }
        else if (done.story.some((s) => s.kind === 'put' && s.what === 'sprout')) now = { ...now, sprout: now.sprout + 1 }
    }
    const grown = {}
    for (const [name, n] of Object.entries({ ...now, ...night.grown })) if (n) grown[name] = n
    return { night, grown }
}

/** Reads JSON of our own columns. A broken text gives `empty`. */
export function readJson(text, empty) {
    try {
        return JSON.parse(text) || empty
    } catch (e) {
        return empty
    }
}

/** "Abel's Quiet Windmill Moon", for the next goal. */
export function moonOf(person, name) {
    const first = String(person || '').trim().split(/\s+/)[0]
    return first ? `${first}'s ${name}` : name
}
