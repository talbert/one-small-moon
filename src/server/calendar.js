// Which night it is in Denver. Tonight's moon changes there at midnight. No Glide here, so the tests run it in Node.
// A script in a scope cannot ask the platform for another time zone than the one of the user, so the hours are counted here.

const HOUR = 3600000
const DAY = 24 * HOUR
const mod = (a, b) => ((a % b) + b) % b

/** Local time of Denver, written as if it were UTC. Summer time: 2:00 on the second Sunday of March to 2:00 on the first Sunday of November. */
function denver(ms) {
    const year = new Date(ms).getUTCFullYear()
    const sunday = (month) => 1 + mod(7 - new Date(Date.UTC(year, month, 1)).getUTCDay(), 7)
    const isSummer = ms >= Date.UTC(year, 2, sunday(2) + 7, 9) && ms < Date.UTC(year, 10, sunday(10), 8)
    return new Date(ms - (isSummer ? 6 : 7) * HOUR)
}

/** The night in Denver, such as 2026-12-24. */
export const nightKey = (ms) => denver(ms).toISOString().slice(0, 10)

/** How long it is until the next night begins in Denver. The day of a change of the clock has 23 or 25 hours. */
export function msToMidnight(ms) {
    const next = Date.parse(nightKey(ms) + 'T00:00:00Z') + DAY
    const summer = next + 6 * HOUR // midnight in summer time. In winter time it is still 11 PM then.
    return (Date.parse(nightKey(summer) + 'T00:00:00Z') === next ? summer : summer + HOUR) - ms
}

/** The night in Denver of a date text of the platform, which is in UTC: 2026-12-25 03:10:00 gives 2026-12-24. */
export const nightOfText = (text) => (text ? nightKey(Date.parse(text.replace(' ', 'T') + 'Z')) : '')
