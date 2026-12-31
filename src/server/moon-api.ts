import { leaveNoteCore, meCore, moonCore, saveMoonCore, skyCore, tonightCore } from './moon-core.ts'
import type { Answer } from './moon-core.ts'

// The two doors to the game core: the REST routes, and the functions for the Transform brokers of the pages (through the
// script include MoonServer).

const MOST_LETTERS = 6000
const plain = (value: any): string => (value === undefined || value === null ? '' : String(value))

// ---- REST ----

/** POST /moons */
export function saveMoon(request: any, response: any): void {
    let body: any = null
    try {
        const text = String(request.body.dataString)
        body = text.length > MOST_LETTERS ? null : JSON.parse(text)
        if (body) body = { ...body, first: body.first === undefined ? false : body.first, night_key: body.night_key === undefined ? '' : body.night_key }
    } catch (e) {
        // Not JSON. The core refuses it.
    }
    send(response, saveMoonCore(body))
}
/** GET /tonight */
export function tonight(_request: any, response: any): void {
    send(response, tonightCore())
}
/** GET /me */
export function me(_request: any, response: any): void {
    send(response, meCore())
}
function send(response: any, answer: Answer): void {
    response.setStatus(answer.status)
    response.setBody(answer.ok === true ? answer.data : { error: { code: answer.code, message: answer.message } })
}

// ---- data brokers. An input can come as a Java value or as a text, so each one is made plain first. ----

export function saveMoonForPage(input: any): object {
    const { seed, shape, first, moves, night_key } = input
    return forPage(input, saveMoonCore({ seed: Number(seed), shape: plain(shape), first: plain(first) === 'true', moves: plain(moves), night_key: plain(night_key) }))
}
export function leaveNoteForPage(input: any): object {
    return forPage(input, leaveNoteCore({ moon: plain(input.moon), text: plain(input.text) }))
}
export function tonightForPage(input: any): object {
    return forPage(input, tonightCore())
}
export function meForPage(input: any): object {
    return forPage(input, meCore())
}
export function skyForPage(input: any): object {
    return forPage(input, skyCore({ tab: plain(input.tab), page: Number(input.page), limit: Number(input.limit) }))
}
export function moonForPage(input: any): object {
    return forPage(input, moonCore(plain(input.id)))
}
/** The page drops an answer of another round, so the round goes back as it came. */
function forPage(input: any, answer: Answer): object {
    const round = Number(input.round) || 0
    return answer.ok === true ? { ok: true, round, data: answer.data } : { ok: false, round, code: answer.code, message: answer.message }
}
