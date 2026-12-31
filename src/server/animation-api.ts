import { animationFile } from './animations.js'

/**
 * GET /animations/{name}: one celebration picture for the part "Animation" of the pages.
 * The part wants the JSON as the whole body, so it goes out through the stream. setBody() would put it inside "result".
 */
export function animation(request: any, response: any): void {
    const file: any = (animationFile as any)(String(request.pathParams.name))
    if (!file) {
        response.setStatus(404)
        response.setBody({ error: { code: 'no_animation', message: 'There is no animation with this name.' } })
        return
    }
    response.setStatus(200)
    response.setContentType('application/json')
    // Only the browser of the player keeps it, for a day. The address holds the version of the drawings.
    response.setHeader('Cache-Control', 'private, max-age=86400')
    response.getStreamWriter().writeString(JSON.stringify(file))
}
