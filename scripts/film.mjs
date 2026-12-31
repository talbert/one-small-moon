// docs/attract.mp4: the 20 second "attract mode" film, made again with one command:  node scripts/film.mjs
// Every move is a real move of the engine, played in docs/preview.html in a headless Chrome. The picture is taken frame by
// frame: the film has its own clock, and every animation is set by hand to the time of the frame, so nothing stutters.
// The sound is tones() of src/sound/sound.js, one WAV for each move, put at the time of its press by ffmpeg.
// Needs Google Chrome and ffmpeg, nothing from the net. FILM_TMP=<folder> keeps the frames and sounds there.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { moonEngine } from '../src/engine/moon.js';
import { tones } from '../src/sound/sound.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg';
// The page is 1456 x 819 and the picture 1920 x 1080.
const [W, H, FPS, LENGTH] = [1456, 819, 30, 20000];
const SHARP = 1920 / W;
const OUT = join(ROOT, 'docs/attract.mp4');
const E = moonEngine();

// ---- the story ----

// One real night that ends at sunrise with a little sun, found by letting the thinking player of scripts/bots.mjs play many.
const SEED = 993;
const NIGHT = E.split('Pr7ga21vPpq2x782e6hPbnmlPrfsPy8P76cd83P2P4era4Pd3P9Pd349a3P4a7g4Pa6Pic6mfjpqPlPvnPhp8lav9imdjdiekbaql43a9fboedgjkjP3mrlnmvvPwPylstnsmn9Padse8dP7Pd8tmyjMaxM3kM2ejk237flgabgMana8m329n');
const GOOD = 84; // the good stretch: 18 moves with many growths and rabbits that are shut in
const LIGHT = 134; // the move that grows the lighthouse
const SUN = 170; // the move that grows the little sun

/** Spreads moves over a stretch of time. A move with more to see gets more time. */
function spread(prefix, moves, from, to) {
    let night = E.begin({ seed: SEED, shape: 'full' });
    for (const move of prefix) night = E.play(night, move).night;
    const weights = moves.map((move) => {
        const done = E.play(night, move);
        night = done.night;
        if (move === 'P') return 0.1; // the pocket is not in the picture
        return done.story.some((one) => one.kind === 'grow' || one.kind === 'sleep') ? 1.8 : 0.85;
    });
    const unit = (to - from) / weights.reduce((a, b) => a + b, 0);
    let at = from;
    return moves.map((move, k) => { const one = { at: Math.round(at), move }; at += weights[k] * unit; return one; });
}

const last = NIGHT.length - 1;
const upTo = (k) => NIGHT.slice(0, k);
/** `view` is the camera: [time, zoom, place of the board that it looks at, or null for the middle]. Between two of them it glides. */
const PARTS = [
    // 1. The first screen of a first night, and one press: sprout, flower, bush, tree.
    { from: 0, to: 3200, first: true, seed: 5, prefix: [], events: [{ at: 1100, move: E.PLACES[E.FIRST.press] }], view: [[0, 1, null], [900, 1.12, 15], [3200, 1.7, 15]] },
    // 2. A fast, good night: a windmill, rabbits, burrows, carrot farms.
    { from: 3200, to: 9700, seed: SEED, prefix: upTo(GOOD), quietLine: true, events: spread(upTo(GOOD), NIGHT.slice(GOOD, GOOD + 18), 3450, 9300), view: [[3200, 1.3, null], [9700, 1.12, null]] },
    // 3. The lighthouse.
    { from: 9700, to: 11700, seed: SEED, prefix: upTo(LIGHT - 1), quietLine: true, events: [{ at: 9900, move: NIGHT[LIGHT - 1] }, { at: 10350, move: NIGHT[LIGHT] }], view: [[9700, 1.3, 9], [10350, 1.4, 9], [11700, 1.9, 9]] },
    // 4. The little sun.
    { from: 11700, to: 15100, seed: SEED, prefix: upTo(SUN - 1), quietLine: true, events: [{ at: 12000, move: NIGHT[SUN - 1] }, { at: 12600, move: NIGHT[SUN] }], view: [[11700, 1.2, 10], [12600, 1.35, 10], [13900, 2.5, 10], [15100, 2.6, 10]] },
    // 5. Sunrise: the last move of the same night.
    { from: 15100, to: 17300, seed: SEED, prefix: upTo(last), end: true, events: [{ at: 15400, move: NIGHT[last] }], view: [[15100, 1.4, null], [17300, 1, null]] },
    // 6. The title, over the moon that this night has grown.
    { from: 17300, to: LENGTH, card: true, events: [], view: [[17300, 1, null], [LENGTH, 1, null]] },
];

// ---- the sound: the same notes that the page would play ----

function sounds(tmp) {
    const all = [];
    const keep = (at, address) => {
        if (!address) return;
        const file = join(tmp, `s${String(all.length).padStart(2, '0')}.wav`);
        writeFileSync(file, Buffer.from(address[0].split(',')[1], 'base64'));
        all.push({ at, file });
    };
    let beat = 0;
    for (const part of PARTS) {
        if (part.card) { keep(part.from + 120, tones([{ kind: 'begin' }], {}, beat += 1)); continue; }
        let night = E.begin({ seed: part.seed, shape: 'full', first: Boolean(part.first) });
        const found = [];
        const play = (move) => {
            const done = E.play(night, move);
            if (!done) throw new Error(`the engine refuses the move ${move}: the rules have changed, find a new night`);
            night = done.night;
            return done.story;
        };
        const learn = (story) => story.forEach((one) => { if (one.kind === 'grow' && !found.includes(one.next)) found.push(one.next); });
        part.prefix.forEach((move) => learn(play(move)));
        for (const { at, move } of part.events) {
            const story = play(move);
            if (move !== 'P') keep(at, tones(story, { found }, beat += 1));
            learn(story);
        }
        if (part.end && night.over !== 'sunrise') throw new Error('the night does not end at sunrise');
    }
    return all;
}

// ---- the page side: the film's own clock, the pointer, the title card ----

/** Runs in the browser before the page does. */
function clock() {
    const born = new WeakMap();
    const timers = [];
    let now = 0;
    window.setTimeout = (run, ms = 0) => timers.push({ run, at: now + ms });
    const animations = () => [document, ...[...document.querySelectorAll('*')].map((el) => el.shadowRoot).filter(Boolean)]
        .flatMap((root) => root.getAnimations());
    window.filmClock = (t) => {
        now = t;
        for (let i = timers.length - 1; i >= 0; i -= 1) if (timers[i].at <= t) timers.splice(i, 1)[0].run();
        for (const one of new Set(animations())) {
            if (!born.has(one)) { born.set(one, t); one.pause(); }
            one.currentTime = t - born.get(one);
        }
    };
}

/** A pixel arrow, so that a viewer sees the presses. */
function pointer() {
    const rows = ['X', 'XX', 'XoX', 'XooX', 'XoooX', 'XooooX', 'XoooooX', 'XooooooX', 'XoooXXXX', 'XoXoX', 'XX XoX', 'X  XoX', '    XoX', '    XX'];
    let dots = '';
    rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== ' ') dots += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === 'X' ? '#000000' : '#FFFFFF'}"/>`; }));
    const box = document.createElement('div');
    box.id = 'pointer';
    box.style.cssText = 'position:absolute;left:0;top:0;width:27px;height:42px;z-index:99;pointer-events:none;display:none';
    box.innerHTML = `<svg width="27" height="42" viewBox="0 0 9 14" shape-rendering="crispEdges">${dots}</svg>`;
    document.getElementById('stage').appendChild(box);
}

/** Only the moon and its sky: the bar and the column at the side are not in the film. */
function moonOnly(quiet) {
    document.head.insertAdjacentHTML('beforeend', `<style>header,aside{display:none!important}body{background:#000000;overflow:hidden}
        main{--u:calc(672px / 7);display:block;height:100vh;transform-origin:0 0}#left{height:100vh}
        #skyside,#sunrise{display:none}
        #line{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);height:auto;max-width:none;white-space:nowrap;padding:6px 16px;font-size:30px;background:#000000;border:1px solid #4A4A4A;z-index:9;${quiet ? 'visibility:hidden' : ''}}</style>`);
    document.body.appendChild(document.getElementById('line')); // the camera does not move the words
}

/** Where the pointer goes for a move, in the stage. The pocket is not in the picture. */
const target = (move) => {
    const i = '0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(move.at(-1));
    return move === 'P' ? null : [(1.12 + (i % 6)) * 96, (1.12 + Math.floor(i / 6)) * 96];
};

/** The camera at a time, as a css transform. It never looks past the edge of the sky. */
function camera(view, t) {
    const k = Math.max(0, view.findLastIndex(([at]) => at <= t));
    const [a, b] = [view[k], view[Math.min(k + 1, view.length - 1)]];
    const part = b === a ? 0 : (t - a[0]) / (b[0] - a[0]);
    const e = part * part * (3 - 2 * part);
    const [left, top] = [(W - 672) / 2, (H - 672) / 2];
    const place = (i) => (i === null ? [W / 2, top + 336] : [left + 96 * (1 + (i % 6)), top + 96 * (1 + Math.floor(i / 6))]);
    const mix = (x, y) => x + (y - x) * e;
    const [from, to] = [place(a[2]), place(b[2])];
    const zoom = mix(a[1], b[1]);
    const keep = (x, size) => Math.min(size - size / 2 / zoom, Math.max(size / 2 / zoom, x));
    const [x, y] = [keep(mix(from[0], to[0]), W), keep(mix(from[1], to[1]), H)];
    return `translate(${(W / 2 - x * zoom).toFixed(3)}px,${(H / 2 - y * zoom).toFixed(3)}px) scale(${zoom.toFixed(5)})`;
}

/** The title: the moon of this night on black, and two lines, in the design of the game. */
function card() {
    document.head.insertAdjacentHTML('beforeend', `<style>#sky,#skyside,#line,#sunrise,#pointer{display:none!important}main{--u:calc(500px / 7)}#left{background:#000000}
        #title{text-align:center;margin-top:20px}#title b{display:block;font-size:64px;line-height:1.15}#title span{font-size:32px}</style>`);
    document.getElementById('stage').insertAdjacentHTML('afterend', '<div id="title"><b>ONE SMALL MOON</b><span>Just one more night.</span></div>');
}

// ---- Chrome over the DevTools protocol ----

const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

async function browser(tmp, name) {
    const profile = join(tmp, `profile-${name}`);
    rmSync(join(profile, 'DevToolsActivePort'), { force: true });
    const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
        '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disable-background-networking', 'about:blank'], { stdio: 'ignore' });
    let port = '';
    for (let i = 0; i < 200 && !port; i += 1) {
        await sleep(100);
        const file = join(profile, 'DevToolsActivePort');
        if (existsSync(file)) [port] = readFileSync(file, 'utf8').split('\n');
    }
    if (!port) { chrome.kill(); throw new Error('Chrome did not start'); }
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const socket = new WebSocket(pages.find((one) => one.type === 'page').webSocketDebuggerUrl);
    await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
    const waiting = new Map();
    const problems = [];
    let id = 0;
    socket.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.exception?.description);
        const one = waiting.get(message.id);
        if (!one) return;
        waiting.delete(message.id);
        if (message.error) one.fail(new Error(message.error.message)); else one.done(message.result);
    };
    const send = (method, params = {}) => new Promise((done, fail) => { id += 1; waiting.set(id, { done, fail }); socket.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => {
        const answer = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
        return answer.result.value;
    };
    // Waits for Chrome to be gone, so that its profile can be removed.
    const close = () => new Promise((done) => { socket.close(); if (chrome.exitCode !== null) done(); else { chrome.once('exit', done); chrome.kill(); } });
    return { send, run, problems, close };
}

/** Takes the frames of some parts, one after the other, in a Chrome of its own. */
async function frames(tmp, name, parts) {
    const page = await browser(tmp, name);
    try {
        await page.send('Page.enable');
        await page.send('Runtime.enable');
        await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SHARP, mobile: false });
        await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
        await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${clock})()` });
        const url = pathToFileURL(join(ROOT, 'docs/preview.html')).href;
        for (const part of parts) {
            let n = Math.round((part.from * FPS) / 1000);
            let mouse = [470, 560];
            if (!part.card) {
                const query = new URLSearchParams({ bare: '', seed: part.seed });
                if (part.first) query.set('first', '');
                if (part.prefix.length) { query.set('moves', part.prefix.join('')); query.set('quiet', ''); }
                await page.send('Page.navigate', { url: `${url}?${query}` });
                for (let i = 0; ; i += 1) {
                    await sleep(100);
                    if (await page.run(`location.search === ${JSON.stringify(`?${query}`)} && document.readyState === 'complete' && Boolean(window.moon)`).catch(() => false)) break;
                    if (i > 100) throw new Error(`the preview did not load: ${page.problems.join(' ')}`);
                }
                await page.run(`document.fonts.ready.then(() => { (${moonOnly})(${Boolean(part.quietLine)}); (${pointer})(); })`);
            } else await page.run(`(${card})(); document.fonts.ready.then(() => 0)`);
            await sleep(300);
            const todo = part.events.slice();
            let goal = null; // the pointer's way to the next press: { from, to, start, end }
            const count = Math.round((part.to * FPS) / 1000);
            for (; n < count; n += 1) {
                const t = (n * 1000) / FPS;
                while (todo.length && todo[0].at <= t) {
                    const { at, move } = todo.shift();
                    mouse = target(move) || mouse;
                    if (!await page.run(`window.moon.move('${move}')`)) throw new Error(`the page refuses the move ${move}`);
                    await page.run(`window.filmClock(${at})`);
                    if (target(move)) goal = null;
                }
                await page.run(`window.filmClock(${t})`);
                if (!part.card) {
                    // The pointer glides to the next press, and gets out of the way when there is none.
                    const next = goal ? null : todo.find((one) => target(one.move));
                    if (next) goal = { from: mouse, to: target(next.move), start: t, end: Math.max(t + 1, next.at - 60) };
                    let [x, y] = mouse;
                    if (goal) {
                        const k = Math.min(1, Math.max(0, (t - goal.start) / (goal.end - goal.start)));
                        const e = k * k * (3 - 2 * k);
                        [x, y] = [0, 1].map((i) => goal.from[i] + (goal.to[i] - goal.from[i]) * e);
                    }
                    const pressed = part.events.some((one) => t >= one.at && t < one.at + 100);
                    const gone = !todo.length && t > (part.events.at(-1)?.at ?? 0) + 250;
                    await page.run(`Object.assign(document.getElementById('pointer').style, { display: '${gone ? 'none' : 'block'}', transform: 'translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${pressed ? 0.8 : 1})', transformOrigin: '0 0' }); 0`);
                }
                await page.run(`document.querySelector('main').style.transform = '${camera(part.view, t)}'; 0`);
                const shot = await page.send('Page.captureScreenshot', { format: 'png' });
                writeFileSync(join(tmp, 'frames', `f${String(n).padStart(4, '0')}.png`), Buffer.from(shot.data, 'base64'));
            }
            console.log(`frames up to ${n}`);
        }
        if (page.problems.length) throw new Error(`errors on the page: ${page.problems.join(' ')}`);
    } finally {
        await page.close();
    }
}

// ---- together ----

const tmp = process.env.FILM_TMP || mkdtempSync(join(tmpdir(), 'moon-film-'));
mkdirSync(join(tmp, 'frames'), { recursive: true });
execFileSync(process.execPath, [join(ROOT, 'scripts/preview.mjs')], { stdio: 'inherit' });
const all = sounds(tmp);
// Three at a time. The title needs the page that the sunrise leaves behind.
await Promise.all([[0, 2, 3], [1], [4, 5]].map((some, k) => frames(tmp, k, some.map((i) => PARTS[i]))));
const seconds = LENGTH / 1000;
const mix = `${all.map(({ at }, k) => `[${k + 1}:a]adelay=${at}:all=1[a${k}]`).join(';')};${all.map((_, k) => `[a${k}]`).join('')}`
    + `amix=inputs=${all.length}:normalize=0:duration=longest,volume=6dB,apad,atrim=0:${seconds},alimiter=limit=0.89:level=0,aresample=48000,aformat=channel_layouts=stereo[sound];`
    + '[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[picture]';
execFileSync(FFMPEG, ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'frames', 'f%04d.png'), ...all.flatMap(({ file }) => ['-i', file]),
    '-filter_complex', mix, '-map', '[picture]', '-map', '[sound]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-t', String(seconds), '-movflags', '+faststart', OUT], { stdio: 'inherit' });
writeFileSync(join(tmp, 'sounds.json'), JSON.stringify(all));
if (!process.env.FILM_TMP) rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
console.log(`${OUT}: ${seconds} s, ${all.length} sounds`);
