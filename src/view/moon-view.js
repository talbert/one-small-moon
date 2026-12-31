// All that the play page shows, made from the engine state and the story of the last move. Pure: no page, no clock, no chance.
// The page binds native parts to the value of moonView() and nothing else. The same function makes docs/preview.html.
//
// moonView(night, story, more) -> view
//
// night  from E.begin() or E.play().   story  the story of the move that made it, [] when there was none.
// more   (all may be left out)
//   before    night.cells from before the move. Without it nothing moves.
//   beat      a number that goes up with each press. It makes animation names new. Default: night.moves.length
//   mode      'play' or 'meteor' (the meteor waits for a press on a thing)
//   note      'taken' | 'pickMeteor' | 'pocketEmpty': a line from the page itself. It replaces the line of the story
//   nope      a place that was pressed and cannot take anything: it shakes
//   line      { key, text } to show again, when the view is made a second time for the same move
//   found     names grown before this move     taught  keys of COACH said before     said  the last lines
//   goal      { mine: true, score } or { name, score } or null
//   settings  { sound, calm, hints }           finished  number of nights this player has finished
//   save      '' | 'saving' | 'saved' | 'failed' | 'signedOut' | 'refused'
//   saved     { rank, of, is_best, my_best } from the server
//
// view
//   mode      'play' | 'meteor' | 'over'
//   cells     36 x { i, isGround, disabled, css, text, name }. css and text go to a Stylized text in a pressable card;
//             name is what a screen reader says. Set --u (the side of a place) on a container around the grid.
//             The moon is 7 x 7 places: the grid of 6 x 6 lies half a place in from each side.
//   disc      { css }  the empty moon, a Stylized text of 7 x 7 places behind the grid
//   sky       { step, css }  fills its parent
//   earth     { css }  the Earth in the sky: it climbs from the bottom to the top of its parent
//   sunrise   { shown, text, left, progress }  progress 0..100; not shown when the night is over
//   line      { text, key, taught }  keep `taught` in the list for the next call
//   hand      { name, label, title, css, wants, isNew, newText }   next { name, label, title, css }
//             name is the engine name, label is in small letters, title starts with a big one
//   pocket    { shown, name, title, label (the word Pocket), tip, css, empty, disabled }
//   meteor    { shown, count, label, tip, css, disabled, pressed }     rewind  the same without pressed
//   wish      { shown, title, text, value, max, gift, progress }
//   score     { shown, value, text, css, goal }
//   links     { change, settings }  true when the link is there
//   burst     null or { at, name, key }  a thing grown for the first time ever: play the burst over place `at`
//   result    null or { title, name, grew, stands, total, grewLabel, standsLabel, totalLabel, place, placeLine, best,
//             bestLabel, bestName, bestCss, saveText, canSaveAgain, saveAgain, again, sky, tonight, css: { grew, stands, total } }
//   tones     the story to give to tones() of the sound include
import { moonEngine } from '../engine/moon.js';
import { uri, moonDisc, sky, skyStep, glow, dataUri } from '../art/art.js';
import { timesOf, STEP } from '../sound/sound.js';
import {
    lineFor, say, wants, wishText, wishProgress, nameOf, num, moonName, spoken, sunriseText, newText, goalText, placeText, placeLine,
    TOOLS, END, SAVE,
} from '../words/words.js';

const E = moonEngine();
const INK = '#EDEDED';
const DARK = '#111111';
const GOLD = '#FFD75E';
const RED = '#FF6B5E';

// ---- pictures as css values, each made once ----

const made = {};
const once = (key, make) => made[key] || (made[key] = make());
const pic = (name) => once(name, () => `url("${uri(name)}")`);
const glowPic = () => once('.glow', () => `url("${dataUri(glow)}")`);
/** A picture in a box of its own, for the hand, the next thing and the buttons. Its side is var(--pic). */
export const pictureCss = (name, px = 96) => `p{margin:0;width:var(--pic,${px}px);height:var(--pic,${px}px);font-size:0;`
    + `${name ? `background:${pic(name)} center/contain no-repeat;` : 'box-sizing:border-box;border:1px dashed #4A4A4A;'}}`;

// ---- small css helpers ----

const short = (n) => Math.round(n * 100) / 100;
const pc = (t, all) => `${short(Math.min(100, Math.max(0, (t / all) * 100)))}%`;
const framesOf = (name, stops) => `@keyframes ${name}{${stops.join('')}}`;
const moved = (x, y, sx = 1, sy = sx) => `translate(${short(x)}em,${short(y)}em) scale(${short(sx)},${short(sy)})`;
const rowOf = (i) => Math.floor(i / E.WIDE);
const fromTo = (from, to) => [(from % E.WIDE) - (to % E.WIDE), rowOf(from) - rowOf(to)];
const STILL = '@media (prefers-reduced-motion:reduce){div p,div p::before,div p::after{animation:none!important}}';

// ---- what each place does in this move ----

const DROP = 200;
const SLIDE = 170;
const HOP = 260;

/**
 * Reads the story into a plan for each place:
 *   show   [time, name] for the picture of the place      move  [time, x, y, scale x, scale y]
 *   slide  { what, to, at, since }: the thing that goes into a growth     labels  [time, text]     strike  what the meteor hits
 */
function planOf(night, story, before) {
    const plans = {};
    const times = timesOf(story);
    const was = before.slice();
    const born = {}; // when a thing first stood on its place in this move
    const plan = (i) => plans[i] || (plans[i] = { show: [[0, was[i] || '']], move: [], labels: [], slide: null, strike: '' });
    const show = (i, t, name) => {
        const p = plan(i);
        p.show = p.show.filter(([at]) => at < t);
        p.show.push([t, name]);
    };
    story.forEach((one, k) => {
        const t = times[k];
        const { at } = one;
        if (one.kind === 'put') {
            const p = plan(at);
            const beam = story[0].kind === 'beam';
            show(at, 0, beam ? 'moonbeam' : one.what);
            if (beam) show(at, DROP, one.what);
            p.move.push([0, 0, -0.55, 0.9, 1.15], [DROP * 0.7, 0, 0, 1, 1], [DROP * 0.85, 0, 0.07, 1.18, 0.82], [DROP + 40, 0, 0, 1, 1]);
            if (one.points) p.labels.push([0, `+${num(one.points)}`]);
        } else if (one.kind === 'grow') {
            const p = plan(at);
            one.from.forEach((j) => {
                plan(j).slide = { what: one.what, to: at, at: t, since: born[j] || 0 };
                show(j, 0, '');
            });
            show(at, t, one.next);
            p.move.push([t - 1, 0, 0, 1, 1], [t, 0, 0, 0.35, 0.35], [t + 120, 0, -0.08, 1.3, 1.3], [t + 230, 0, 0, 1, 1]);
            p.labels.push([t, `+${num(one.points)}${one.chain > 1 ? ` chain x${one.chain}` : ''}`]);
        } else if (one.kind === 'hop') {
            // The place that the rabbit leaves is empty at once: the new place draws it on its way.
            const [x, y] = fromTo(one.from, at);
            const fresh = story[0].kind === 'put' && story[0].at === one.from;
            const left = plan(one.from);
            if (!left.arrived) { show(one.from, 0, ''); left.move = []; left.labels = []; }
            const p = plan(at);
            p.arrived = true;
            show(at, 0, 'rabbit');
            show(at, t + 1, 'rabbit_hop');
            show(at, t + HOP, 'rabbit');
            p.move = [[0, x, fresh ? y - 0.55 : y, 1, 1], [DROP * 0.7, x, y, 1, 1], [t, x, y, 1.12, 0.85],
                [t + HOP / 2, x / 2, y / 2 - 0.7, 0.92, 1.12], [t + HOP, 0, 0, 1.14, 0.84], [t + HOP + 80, 0, 0, 1, 1]];
        } else if (one.kind === 'sleep') {
            const p = plan(at);
            const start = Math.max(t, p.arrived ? STEP + HOP : 0);
            born[at] = start;
            if (!p.arrived) show(at, 0, 'rabbit');
            show(at, start, 'rabbit_sleep');
            show(at, start + 240, 'burrow');
            p.labels.push([start, 'z z']);
        } else if (one.kind === 'meteor') {
            const p = plan(at);
            p.strike = one.what;
            show(at, 0, one.what);
            show(at, DROP, '');
        }
    });
    if (story.some((one) => one.kind === 'back')) night.cells.forEach((what, i) => {
        if (what === was[i]) return;
        show(i, 0, what || '');
        plan(i).move.push([0, 0, 0, 0.5, 0.5], [200, 0, 0, 1.1, 1.1], [280, 0, 0, 1, 1]);
    });
    return plans;
}

/** The css of one plan. `name` is new for each move, so the movement starts again. */
function movement(plan, name, at) {
    const rules = [];
    const frames = [];
    const { show, move, slide, labels, strike } = plan;
    const last = (all) => (all.length ? all[all.length - 1][0] : 0);

    // The picture and the movement of the thing on this place.
    const anims = [];
    if (show.length > 1) {
        // The last picture is the one the place has anyway, so it needs no frame of its own.
        const all = last(show) || 1;
        anims.push(`${name}i ${all}ms step-end both`);
        frames.push(framesOf(`${name}i`, show.slice(0, -1).map(([t, what]) => `${pc(t, all)}{background-image:${what ? pic(what) : 'none'}}`)));
    }
    if (move.length) {
        const all = last(move) || 1;
        const sorted = move.slice().sort((a, b) => a[0] - b[0]);
        anims.push(`${name}m ${all}ms ease-in-out both`);
        frames.push(framesOf(`${name}m`, [[0, sorted[0][1], sorted[0][2], sorted[0][3], sorted[0][4]], ...sorted.filter((s) => s[0] > 0)]
            .map(([t, x, y, sx, sy]) => `${pc(t, all)}{transform:${moved(x, y, sx, sy)}}`)));
    }
    if (anims.length) rules.push(`div p::before{animation:${anims.join(',')}}`);

    // One thing more on top of the place: the one that slides away, the meteor, or the rising words.
    if (slide) {
        const [x, y] = fromTo(slide.to, at);
        const all = slide.at + 1;
        const start = Math.max(slide.since, slide.at - SLIDE);
        rules.push(`p::after{content:'';position:absolute;left:0;top:0;width:1em;height:1em;opacity:0;pointer-events:none;z-index:2;`
            + `background:${pic(slide.what)} center/contain no-repeat;animation:${name}s ${all}ms ease-in both}`);
        frames.push(framesOf(`${name}s`, [
            `0%{opacity:${slide.since ? 0 : 1};transform:none}`,
            ...(slide.since ? [`${pc(slide.since - 1, all)}{opacity:0;transform:none}`] : []),
            `${pc(start, all)}{opacity:1;transform:none}`,
            `${pc(slide.at - 2, all)}{opacity:.9;transform:${moved(x, y, 0.6)}}`,
            `100%{opacity:0;transform:${moved(x, y, 0.4)}}`,
        ]));
    } else if (strike) {
        const all = 520;
        rules.push(`p::after{content:'';position:absolute;left:0;top:0;width:1em;height:1em;opacity:0;pointer-events:none;z-index:3;`
            + `background:${pic('meteor')} center/contain no-repeat;animation:${name}x ${all}ms linear both}`);
        frames.push(framesOf(`${name}x`, ['0%{opacity:1;transform:translate(1.6em,-2em) scale(1)}', `${pc(DROP, all)}{opacity:1;transform:none}`,
            `${pc(DROP + 80, all)}{opacity:1;transform:scale(1.7)}`, '100%{opacity:0;transform:scale(2.2)}']));
    } else if (labels.length) {
        const all = last(labels) + 900;
        // The words stand over the middle of the place. At the left and right edge of the board they grow inward.
        const col = at % E.WIDE;
        const [left, shift] = col === 0 ? [0, '0%'] : col === E.WIDE - 1 ? ['100%', '-100%'] : ['50%', '-50%'];
        rules.push(`p::after{content:'';position:absolute;left:${left};top:0;opacity:0;pointer-events:none;z-index:3;white-space:nowrap;`
            + `font:700 ${labels.some(([, text]) => text.includes('chain')) ? 20 : 16}px/1.2 "Source Sans 3",sans-serif;color:${INK};`
            + `text-shadow:2px 0 ${DARK},-2px 0 ${DARK},0 2px ${DARK},0 -2px ${DARK};animation:${name}t ${all}ms ease-out both}`);
        const stops = labels[0][0] ? ['0%{opacity:0;content:""}'] : [];
        labels.forEach(([t, text], k) => {
            const end = k + 1 < labels.length ? labels[k + 1][0] - 2 : all;
            const say = `content:"${text}";`;
            if (t) stops.push(`${pc(t - 1, all)}{opacity:0;${say}transform:translate(${shift},8px)}`);
            stops.push(`${pc(t, all)}{opacity:1;${say}transform:translate(${shift},4px)}`);
            stops.push(`${pc(Math.min(end, t + STEP), all)}{opacity:1;${say}transform:translate(${shift},-14px)}`);
            if (end === all) stops.push(`${pc(t + 650, all)}{opacity:1;${say}transform:translate(${shift},-18px)}`);
        });
        stops.push(`100%{opacity:0;content:"${labels[labels.length - 1][1]}";transform:translate(${shift},-24px)}`);
        frames.push(framesOf(`${name}t`, stops));
    }
    return { rules, frames };
}

// ---- one place of the board ----

const SIDE = 'var(--u,72px)';
const base = `position:absolute;left:0;top:0;display:block;margin:0;padding:0;width:${SIDE};height:${SIDE};font-size:${SIDE};line-height:1;overflow:visible;color:transparent;user-select:none;cursor:pointer;`;

/** Over a glowing place floats the small picture of what would grow there. No box: a full moon has many of them. */
const badge = (next) => `${pic(next)} center top/.42em .42em no-repeat,`;

function cellCss({ what, ground, hint, ghost, lead, mode, over, plan, name, quake, nope, calm }, at) {
    if (!ground) return `p{margin:0;width:${SIDE};height:${SIDE};font-size:0;visibility:hidden}`;
    const free = what === '';
    const paint = hint ? `background:${badge(hint)}${glowPic()} 0 0/1em 1em no-repeat;` : '';
    const animate = !calm && quake ? `animation:${quake} 360ms linear 200ms;` : '';
    // On the first move the one place to press has a gold frame and shows the thing that goes there.
    const frame = lead ? `outline:3px solid ${GOLD};outline-offset:-3px;` : '';
    const rules = [`p{${base}${paint}${frame}${animate}${over || (mode === 'meteor' && free) ? 'cursor:default;' : ''}}`,
        `p::before{content:'';position:absolute;left:0;top:0;width:1em;height:1em;transform-origin:50% 90%;pointer-events:none;`
            + `background:${what ? pic(what) : lead ? pic(ghost) : 'none'} center/contain no-repeat;${lead && !what ? 'opacity:.6;' : ''}}`];
    if (!over && mode === 'play' && free && ghost) rules.push(`@media (hover:hover){div:hover p::before{background-image:${pic(ghost)};opacity:.6}div:hover p{outline:1px solid ${INK};outline-offset:-1px}}`);
    if (!over && mode === 'meteor' && !free) rules.push(`div p{outline:1px solid ${RED};outline-offset:-3px}@media (hover:hover){div:hover p{outline:3px solid ${RED};outline-offset:-3px}}`);
    const frames = [];
    if (quake) frames.push(framesOf(quake, ['0%,100%{transform:none}', '20%{transform:translate(-4px,3px)}', '40%{transform:translate(4px,-2px)}',
        '60%{transform:translate(-3px,-1px)}', '80%{transform:translate(2px,1px)}']));
    if (!calm && plan) {
        const more = movement(plan, name, at);
        rules.push(...more.rules);
        frames.push(...more.frames);
    }
    if (nope) {
        rules.push(`div p{animation:${name}n 260ms ease-in-out}`);
        frames.push(framesOf(`${name}n`, ['0%,100%{transform:none}', '20%,60%{transform:translateX(-5px)}', '40%,80%{transform:translateX(5px)}']));
    }
    return [...rules, ...frames, frames.length ? STILL : ''].join('');
}

// ---- the parts around the board ----

const thing = (name) => ({ name, label: name ? nameOf(name) : '', title: name ? nameOf(name).replace(/^./, (c) => c.toUpperCase()) : '' });

const textCss = (size, weight = 400, color = INK, more = '') => `p{margin:0;font:${weight} ${size}px/1.25 "Source Sans 3",sans-serif;color:${color};font-variant-numeric:tabular-nums;${more}}`;
/** A number that arrives: it comes up from below after `wait` ms. */
const arrive = (name, size, wait, calm) => textCss(size, 700, INK, calm ? '' : `animation:${name} 420ms ease-out ${wait}ms both;`)
    + (calm ? '' : `@keyframes ${name}{0%{opacity:0;transform:translateY(14px)}70%{opacity:1;transform:translateY(-3px)}100%{opacity:1;transform:none}}${STILL}`);

function resultOf(night, story, more, calm) {
    const [over] = story.filter((one) => one.kind === 'over');
    const left = night.cells.filter((what) => what && what !== 'rabbit');
    const stands = over ? over.tally : left.reduce((sum, what) => sum + E.WORTH[what], 0);
    const saved = more.saved;
    const save = more.save || '';
    const best = night.best || 'sprout';
    const stopped = night.over === 'full' && /F$/.test(night.moves);
    return {
        title: stopped ? END.stopped : END[night.over],
        name: moonName(night.seed, night.best),
        grew: num(night.score - stands), stands: num(stands), total: num(night.score),
        grewLabel: END.grew, standsLabel: END.stands, totalLabel: END.total,
        place: saved ? placeText(saved.rank, saved.of) : '',
        placeLine: saved ? placeLine(saved.rank, saved.of) : '',
        best: saved ? (saved.is_best ? END.best : END.notBest.replace('{score}', num(saved.my_best))) : '',
        bestLabel: END.bestThing, bestName: thing(best).title, bestCss: pictureCss(best, 64),
        saveText: more.saveText || (save ? SAVE[save] : ''),
        canSaveAgain: save === 'failed' || save === 'signedOut',
        saveAgain: SAVE.again,
        again: END.again, sky: END.sky, tonight: END.tonight,
        css: { grew: arrive('moon_grew', 20, 300, calm), stands: arrive('moon_stands', 20, 800, calm), total: arrive('moon_total', 28, 1350, calm) },
    };
}

export function moonView(night, story = [], more = {}) {
    const { before = null, found = [], taught = [], said = [], settings = {}, finished = 0, goal = null, note = '', nope = null } = more;
    const calm = Boolean(settings.calm);
    const beat = more.beat ?? night.moves.length;
    const mode = night.over ? 'over' : more.mode === 'meteor' ? 'meteor' : 'play';
    const over = mode === 'over';
    const plans = before && !calm ? planOf(night, story, before) : {};
    const struck = before && !calm && story.some((one) => one.kind === 'meteor');
    const free = night.cells.filter((what) => what === '').length;
    const first = night.first && night.turn === 0;

    const cells = night.cells.map((what, i) => {
        const ground = what !== null;
        const lead = first && i === E.FIRST.press && mode === 'play' && what === '';
        // With hints off no place glows, except the one that teaches the first move.
        const hint = ground && mode === 'play' && (lead || (!first && settings.hints !== false)) ? E.hint(night, i) : '';
        const css = cellCss({
            what, ground, hint, lead, mode, over, calm, ghost: night.hand, plan: plans[i], name: `b${beat}c${i}`,
            quake: struck ? `q${beat}` : '', nope: nope === i && !calm,
        }, i);
        const name = !ground ? '' : mode === 'meteor' ? (what ? `${spoken(i, what)} Press to remove.` : spoken(i, what)) : spoken(i, what, hint);
        return { i, isGround: ground, disabled: !ground || over, css, text: '\u200b', name };
    });

    const step = skyStep(night.turn / night.length, night.length);
    const disc = once(`.disc${night.cells.map((c) => (c === null ? 0 : 1)).join('')}`, () => {
        const shape = Object.keys(E.SHAPES).find((s) => E.SHAPES[s].join('').split('').every((c, i) => (c === '#') === (night.cells[i] !== null)));
        return `url("${dataUri(moonDisc(shape))}")`;
    });
    const left = night.length - night.turn;

    const line = note ? { key: note, text: say(note, night.moves.length, {}, said), taught: '' }
        : more.line ? { taught: '', ...more.line }
            : lineFor(night, story, { found, taught, said });

    const news = story.filter((one) => one.kind === 'grow' && !found.includes(one.next)).pop();
    const grew = Object.keys(night.grown).length > 0;
    const quiet = night.first; // a first night starts nearly empty, and the parts come when they have a use
    const tools = !quiet || night.turn >= 10 || free <= 4;
    const popped = story.some((one) => one.kind === 'grow' || one.kind === 'over');

    return {
        mode,
        cells,
        disc: { css: `p{margin:0;width:calc(${SIDE} * 7);height:calc(${SIDE} * 7);font-size:0;background:${disc} 0 0/100% 100% no-repeat;${struck ? `animation:q${beat} 360ms linear 200ms;` : ''}}`
            + (struck ? `@keyframes q${beat}{0%,100%{transform:none}20%{transform:translate(-4px,3px)}40%{transform:translate(4px,-2px)}60%{transform:translate(-3px,-1px)}80%{transform:translate(2px,1px)}}${STILL}` : '') },
        sky: { step, css: once(`.sky${step}${night.length}`, () => `p{position:absolute;left:0;top:0;right:0;bottom:0;margin:0;font-size:0;background:url("${dataUri(sky(night.turn / night.length, night.length))}") center/cover;}`) },
        earth: { css: `p{position:absolute;left:0;bottom:calc((100% - var(--earth,64px)) * ${short(night.turn / night.length)});margin:0;width:var(--earth,64px);height:var(--earth,64px);font-size:0;background:${pic('earth')} center/contain no-repeat;${calm ? '' : 'transition:bottom .4s;'}}` },
        sunrise: { shown: !over, text: sunriseText(left), left, progress: Math.round((night.turn / night.length) * 100) },
        line,
        hand: {
            ...thing(night.hand), css: pictureCss(night.hand, 96),
            wants: mode === 'meteor' ? '' : wants(night.hand), isNew: Boolean(news), newText: news ? newText(news.next) : '',
        },
        next: { ...thing(night.next), css: pictureCss(night.next, 40) },
        pocket: {
            shown: !quiet || night.turn >= 4, ...thing(night.pocket), label: TOOLS.pocket.label, tip: TOOLS.pocket.tip,
            css: pictureCss(night.pocket, 40), empty: !night.pocket, disabled: over || mode === 'meteor',
        },
        meteor: {
            shown: tools, count: night.meteor, label: `${TOOLS.meteor.label} (${night.meteor})`, tip: TOOLS.meteor.tip,
            css: pictureCss('meteor', 32), disabled: over || !night.meteor, pressed: mode === 'meteor',
        },
        rewind: {
            shown: tools, count: night.rewind, label: `${TOOLS.rewind.label} (${night.rewind})`, tip: TOOLS.rewind.tip,
            css: pictureCss('rewind', 32), disabled: !E.canRewind(night) || mode === 'meteor',
        },
        wish: {
            shown: (!quiet || night.turn >= 6) && !over, title: TOOLS.wish.label, text: wishText(night.wish),
            value: Math.min(night.wish.have, night.wish.need), max: night.wish.need, gift: night.wish.gift, progress: wishProgress(night.wish),
        },
        score: {
            shown: !quiet || grew, value: night.score, text: num(night.score),
            css: textCss(28, 700, INK, popped && before && !calm ? `animation:s${beat} 500ms ease-out ${Math.max(0, ...timesOf(story))}ms;transform-origin:0 50%;` : '')
                + (popped && before && !calm ? `@keyframes s${beat}{0%{transform:scale(1)}40%{transform:scale(1.25);color:${GOLD}}100%{transform:scale(1)}}${STILL}` : ''),
            goal: goalText(goal),
        },
        links: { change: finished > 0, settings: true },
        burst: news && before && !calm ? { at: news.at, name: news.next, key: `n${beat}` } : null,
        result: over ? resultOf(night, story, more, calm) : null,
        tones: story,
    };
}
