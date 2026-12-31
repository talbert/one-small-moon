// docs/preview.html: the play page in one local file, with the same engine, pictures, words, sounds and view as the native
// page, laid out as the native page will be.   node scripts/preview.mjs
//   ?seed=7&shape=ring            a moon of your own        ?first            a first night
//   &moves=ab3Mc                  play these moves first    ?film=7,full,ab3,700   seed, shape or "first", moves, ms per move
//   &bare                         no made-up stand-ins: no other player's moon, no goal line, no place in the sky, no "saved" (for scripts/film.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle } from './build-includes.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const INCLUDES = { moon_engine: 'src/engine/moon.js', moon_art: 'src/art/art.js', moon_words: 'src/words/words.js', moon_sound: 'src/sound/sound.js', moon_view: 'src/view/moon-view.js' };
const code = Object.entries(INCLUDES).map(([name, path]) => `INCLUDES.${name} = function (use) {\n${bundle(path, ROOT).code}\n};`).join('\n');
const font = (file, weight) => `@font-face{font-family:"Source Sans 3";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`${ROOT}src/native/assets/fonts/${file}`).toString('base64')}) format("woff2")}`;

/** The part of the page that runs in the browser. It stands for the page scripts and the native parts. */
function page(INCLUDES) {
    const made = {};
    const use = (name) => made[name] || (made[name] = INCLUDES[name](use));
    const E = use('moon_engine').moonEngine();
    const art = use('moon_art');
    const words = use('moon_words');
    const { tones } = use('moon_sound');
    const { moonView, pictureCss } = use('moon_view');
    const $ = (id) => document.getElementById(id);
    const query = new URLSearchParams(location.search);
    const film = query.has('film') ? query.get('film').split(',') : null;
    const bare = query.has('bare'); // hide what only stands for the server
    const store = (key, value) => { try { if (value === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(value)); } catch { /* a private window keeps nothing */ } return null; };

    const settings = { sound: true, calm: false, ...(store('moon.settings') || {}) };
    const memory = { found: [], taught: [], best: 0, finished: 0, ...(film || query.size ? {} : store('moon.memory') || {}) };
    let night; let said = []; let beat = 0; let mode = 'play'; let shown; let result = null;

    /** A part that draws one css string in a shadow root, as Stylized text does: it puts "div " before the first rule. */
    const part = (host, css, text = '\u00a0') => {
        if (!host.shadowRoot) host.attachShadow({ mode: 'open' }).innerHTML = '<style></style><div><p></p></div>';
        const [style, div] = host.shadowRoot.children;
        const next = css ? `div ${css}` : '';
        if (style.textContent !== next) style.textContent = next;
        if (div.firstChild.textContent !== text) div.firstChild.textContent = text;
    };
    const show = (id, is) => { $(id).style.visibility = is ? '' : 'hidden'; };
    const put = (id, text) => { if ($(id).textContent !== String(text)) $(id).textContent = text; };

    const cells = Array.from({ length: 36 }, (_, i) => {
        const button = document.createElement('button');
        button.className = 'cell';
        button.appendChild(document.createElement('span'));
        button.addEventListener('click', () => press(i));
        $('grid').appendChild(button);
        return button;
    });

    function draw(story, more = {}) {
        const v = moonView(night, story, {
            beat, mode, said, found: memory.found, taught: memory.taught, finished: memory.finished, settings,
            goal: bare ? null : memory.best && night.score < memory.best ? { mine: true, score: memory.best } : { name: 'Quiet Windmill Moon', score: 12300 },
            save: night.over && !bare ? 'saved' : '', saved: bare ? null : result, ...more,
        });
        shown = v;
        v.cells.forEach((c, i) => {
            part(cells[i].firstChild, c.css, c.text);
            cells[i].disabled = c.disabled;
            cells[i].setAttribute('aria-label', c.name);
            cells[i].style.visibility = c.isGround ? '' : 'hidden';
        });
        part($('disc'), v.disc.css);
        part($('sky'), v.sky.css);
        part($('earth'), v.earth.css);
        put('sunrise', v.sunrise.text);
        show('sunrise', v.sunrise.shown);
        put('line', v.line.text);
        part($('handpic'), v.hand.css);
        put('handname', v.hand.title);
        put('handnew', v.hand.newText);
        put('wants', v.hand.wants);
        part($('nextpic'), v.next.css);
        $('nextpic').title = v.next.title;
        show('pocket', v.pocket.shown);
        part($('pocketpic'), v.pocket.css);
        $('pocket').disabled = v.pocket.disabled;
        $('pocket').title = v.pocket.tip;
        $('pocket').setAttribute('aria-label', `${v.pocket.label}${v.pocket.name ? `, ${v.pocket.title}` : ', empty'}`);
        for (const tool of ['meteor', 'rewind']) {
            show(tool, v[tool].shown);
            part($(`${tool}pic`), v[tool].css);
            put(`${tool}label`, v[tool].label);
            $(tool).disabled = v[tool].disabled;
            $(tool).title = v[tool].tip;
        }
        $('meteor').setAttribute('aria-pressed', String(v.meteor.pressed));
        show('wish', v.wish.shown);
        put('wishtitle', v.wish.title);
        put('wishtext', v.wish.text);
        $('wishbar').max = v.wish.max;
        $('wishbar').value = v.wish.value;
        put('wishprogress', v.wish.progress);
        show('score', v.score.shown);
        part($('scorenum'), v.score.css, v.score.text);
        put('goal', bare ? '' : v.score.goal);
        show('change', v.links.change);
        document.body.classList.toggle('over', Boolean(v.result));
        if (v.result) {
            const r = v.result;
            for (const [id, key] of [['rtitle', 'title'], ['rname', 'name'], ['rgrewlabel', 'grewLabel'], ['rstandslabel', 'standsLabel'], ['rtotallabel', 'totalLabel'],
                ['rplace', 'place'], ['rplaceline', 'placeLine'], ['rbest', 'best'], ['rbestlabel', 'bestLabel'], ['rbestname', 'bestName'], ['rsave', 'saveText'], ['again', 'again'], ['rsky', 'sky'], ['rtonight', 'tonight']]) put(id, r[key]);
            for (const key of ['grew', 'stands', 'total']) part($(`r${key}`), r.css[key], r[key]);
            part($('rbestpic'), r.bestCss);
        }
        if (v.burst) burst(v.burst.at);
        return v;
    }

    /** Stands for the Animation part of the platform. */
    function burst(at) {
        const box = document.createElement('div');
        box.className = 'burst';
        box.style.left = `calc(var(--u) * ${(at % 6) + 1})`;
        box.style.top = `calc(var(--u) * ${Math.floor(at / 6) + 1})`;
        for (let k = 0; k < 12; k += 1) {
            const dot = document.createElement('i');
            dot.style.setProperty('--x', Math.cos((k * Math.PI) / 6).toFixed(2));
            dot.style.setProperty('--y', Math.sin((k * Math.PI) / 6).toFixed(2));
            box.appendChild(dot);
        }
        $('stage').appendChild(box);
        setTimeout(() => box.remove(), 1200);
    }

    function sound(story) {
        const address = tones(story, { ...settings, found: memory.found }, beat);
        if (address && !film) new Audio(address).play().catch(() => { /* the browser waits for a first press */ });
    }

    function move(text, silent) {
        const done = E.play(night, text);
        if (!done) return false;
        const before = night.cells;
        night = done.night;
        beat += 1;
        mode = 'play';
        const [over] = done.story.filter((one) => one.kind === 'over');
        if (over) {
            const best = Math.max(memory.best, night.score);
            result = { rank: night.score > 12300 ? 3 : 14, of: 31, is_best: night.score > memory.best, my_best: best };
            memory.best = best;
            memory.finished += 1;
        }
        if (!silent) sound(done.story);
        const v = draw(done.story, silent ? {} : { before });
        said = [...said, v.line.text].slice(-40);
        done.story.forEach((one) => { if (one.kind === 'grow' && !memory.found.includes(one.next)) memory.found.push(one.next); });
        if (v.line.taught) memory.taught.push(v.line.taught);
        if (!film) store('moon.memory', memory);
        return true;
    }

    /** The view once more, for the same moment: a mode or a line of the page. */
    function again(more, story = []) {
        beat += 1;
        sound(story);
        draw([], { line: shown.line, ...more });
    }

    function press(i) {
        if (night.over) return;
        if (mode === 'meteor') {
            if (!move(`M${E.PLACES[i]}`)) again({ note: 'pickMeteor' });
        } else if (!move(E.PLACES[i])) again({ note: 'taken', nope: i }, [{ kind: 'no' }]);
    }

    function start(seed, shape, first) {
        night = E.begin({ seed, shape, first });
        mode = 'play'; result = null; beat += 1;
        const v = draw([]);
        said = [...said, v.line.text];
        if (v.line.taught) memory.taught.push(v.line.taught);
    }
    const chance = () => 1 + Math.floor(Math.random() * 1e9);

    $('pocket').addEventListener('click', () => move('P'));
    $('rewind').addEventListener('click', () => move('U'));
    $('meteor').addEventListener('click', () => {
        mode = mode === 'meteor' ? 'play' : 'meteor';
        if (mode === 'meteor') again({ mode, note: 'pickMeteor', line: undefined }, [{ kind: 'pick' }]);
        else again({ mode, line: undefined, note: '' });
    });
    $('again').addEventListener('click', () => { start(chance(), 'full', false); sound([{ kind: 'begin' }]); });
    for (const shape of Object.keys(words.SHAPES)) {
        const button = document.createElement('button');
        button.textContent = words.SHAPES[shape].label;
        button.title = words.SHAPES[shape].words;
        button.addEventListener('click', () => { $('change').open = false; start(chance(), shape, false); });
        $('shapes').appendChild(button);
    }
    for (const key of ['sound', 'calm']) {
        $(key).checked = settings[key];
        $(key).addEventListener('change', () => { settings[key] = $(key).checked; store('moon.settings', settings); again({}); });
    }
    $('end').addEventListener('click', () => { $('settings').open = false; move('F'); });

    const moves = E.split(film ? film[2] || '' : query.get('moves') || '');
    if (film) {
        start(Number(film[0]) || 1, film[1], film[1] === 'first');
        const pace = Number(film[3]) || 700;
        let k = 0;
        const next = () => {
            if (k < moves.length && !night.over) { move(moves[k]); k += 1; setTimeout(next, pace); } else if (!night.over) move('F');
        };
        setTimeout(next, pace);
    } else {
        const first = query.has('first') || (!query.has('seed') && !memory.finished);
        start(Number(query.get('seed')) || chance(), query.get('shape') || 'full', first);
        moves.forEach((one, k) => move(one, k < moves.length - 1 || query.has('quiet')));
    }
    window.moon = { move, press, get night() { return night; }, get view() { return shown; } };
}

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>One Small Moon</title>
<style>
${font('SourceSans3-Regular.woff2', 400)}${font('SourceSans3-Bold.woff2', 700)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#111111;color:#EDEDED;font:14px/1.3 "Source Sans 3",sans-serif;overflow-x:hidden}
header{height:52px;display:flex;align-items:center;gap:24px;padding:0 16px;border-bottom:1px solid #4A4A4A;font-size:16px}
header b{font-size:20px;margin-right:8px;white-space:nowrap}
header span{text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
header span.here{font-weight:700}
main{--u:calc(min(620px, 100vh - 52px - 68px, 100vw - 320px - 32px) / 7);display:grid;grid-template-columns:minmax(0,1fr) 320px;height:calc(100vh - 52px);min-height:520px}
#left{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;min-width:0}
#sky{position:absolute;inset:0}
#line{position:relative;height:56px;max-width:720px;padding:0 16px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:20px;line-height:1.25;text-shadow:0 0 0 #000,1px 1px #000,-1px -1px #000,1px -1px #000,-1px 1px #000}
#stage{position:relative;width:calc(var(--u) * 7);height:calc(var(--u) * 7);flex:none}
#disc{position:absolute;left:0;top:0;display:block}
#grid{position:absolute;left:calc(var(--u) / 2);top:calc(var(--u) / 2);display:grid;grid-template-columns:repeat(6,var(--u));grid-auto-rows:var(--u)}
.cell{position:relative;width:var(--u);height:var(--u);border:0;background:none;color:inherit;font:inherit;display:block}
.cell>span{display:block}
.cell:focus-visible{outline:2px solid #EDEDED;outline-offset:-2px}
#skyside{position:absolute;left:24px;top:64px;bottom:64px;width:64px;--earth:64px}
#earth{display:block;width:100%;height:100%;position:relative}
#sunrise{position:absolute;left:16px;bottom:16px;font-size:16px;background:#111111;padding:4px 8px;border:1px solid #4A4A4A;white-space:nowrap}
aside{border-left:1px solid #EDEDED;padding:16px;display:flex;flex-direction:column;gap:16px;background:#111111;position:relative;min-width:0}
h2{font-size:14px;font-weight:400;color:#9A9A9A}
#hand{display:grid;grid-template-columns:96px minmax(0,1fr) auto;gap:4px 12px;align-items:start}
#hand h2{grid-column:1/3}
#hand h2.n{grid-column:3;grid-row:1;justify-self:center}
#handpic{grid-row:2;grid-column:1;display:block;background:#1E1E1E;border:1px solid #EDEDED;width:98px;height:98px}
#handtext{grid-row:2;grid-column:2;min-height:98px}
#handname{font-size:20px;font-weight:700}
#handnew{color:#FFD75E;font-weight:700}
#wants{font-size:14px;color:#EDEDED;margin-top:4px}
#nextpic{grid-row:2;grid-column:3;display:block;border:1px solid #4A4A4A;width:42px;height:42px}
#tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
button.tool{border:1px solid #EDEDED;background:#111111;color:#EDEDED;font:14px "Source Sans 3",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:68px;cursor:pointer}
button.tool span.p{display:block;--pic:36px;width:36px;height:36px}
button.tool:hover:enabled{background:#1E1E1E}
button.tool:disabled{border-color:#4A4A4A;color:#9A9A9A;cursor:default}
button.tool:disabled span.p{opacity:.3}
button.tool[aria-pressed=true]{background:#EDEDED;color:#111111}
#wish{border-top:1px solid #4A4A4A;padding-top:12px;display:flex;flex-direction:column;gap:6px}
#wishtext{font-size:16px}
progress{appearance:none;width:100%;height:10px;border:1px solid #EDEDED;background:#111111}
progress::-webkit-progress-bar{background:#111111}
progress::-webkit-progress-value{background:#EDEDED}
#wishprogress{color:#9A9A9A;font-size:14px}
#score{border-top:1px solid #4A4A4A;padding-top:12px}
#scorenum{display:block}
#goal{color:#9A9A9A}
#links{margin-top:auto;display:flex;gap:16px;align-items:flex-end}
details summary{list-style:none;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
details .pop{position:absolute;left:16px;right:16px;bottom:44px;background:#1E1E1E;border:1px solid #EDEDED;box-shadow:2px 2px 0 #EDEDED;padding:12px;display:flex;flex-direction:column;gap:8px;z-index:9}
details .pop button{background:#111111;color:#EDEDED;border:1px solid #EDEDED;font:14px "Source Sans 3",sans-serif;padding:6px 8px;cursor:pointer}
#result{display:none;flex-direction:column;gap:12px}
body.over #result{display:flex}
body.over #hand,body.over #tools,body.over #wish,body.over #score{display:none}
#rtitle{font-size:16px;color:#9A9A9A}
#rname{font-size:28px;line-height:1.15;font-weight:700}
dl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:baseline;border-top:1px solid #4A4A4A;border-bottom:1px solid #4A4A4A;padding:12px 0;font-size:16px}
dd{display:block;text-align:right}
#rbestrow{display:flex;gap:12px;align-items:center}
#rbestpic{display:block;--pic:56px}
#again{background:#EDEDED;color:#111111;border:1px solid #EDEDED;font:700 20px "Source Sans 3",sans-serif;padding:12px;cursor:pointer}
.muted{color:#9A9A9A}
.u{text-decoration:underline;text-underline-offset:3px}
.burst{position:absolute;width:0;height:0;z-index:5;pointer-events:none}
.burst i{position:absolute;width:8px;height:8px;margin:-4px;background:#FFD75E;opacity:0;animation:burst 700ms ease-out 780ms}
.burst i:nth-child(odd){background:#FFFFFF;width:6px;height:6px}
@keyframes burst{0%{opacity:1;transform:none}100%{opacity:0;transform:translate(calc(var(--x) * var(--u)),calc(var(--y) * var(--u)))}}
@media (max-width:640px){
  main{--u:calc((100vw - 4px) / 7);display:flex;flex-direction:column;height:auto;position:relative}
  #left,aside{display:contents}
  #sky{position:absolute;inset:0;z-index:0}
  #line{order:1;height:56px;font-size:16px;z-index:1}
  #hand,#result{order:2;position:relative;margin:0 12px;padding:8px;background:#111111;border:1px solid #4A4A4A}
  #hand{grid-template-columns:64px minmax(0,1fr) auto}
  #handpic{width:66px;height:66px;--pic:64px}
  #handtext{min-height:66px}
  #stage{order:3;align-self:center;z-index:1}
  #skyside{display:none}
  #sunrise{order:4;position:relative;left:auto;bottom:auto;align-self:center;margin:4px 0}
  #tools,#wish,#score,#links{order:5;position:relative;margin:8px 12px 0}
  #links{margin-bottom:12px}
  details .pop{left:0;right:auto;width:280px}
  header{gap:14px;padding:0 10px}
  header b{font-size:16px;margin:0}
}
</style></head><body>
<header><b>One Small Moon</b><span class="here">Play</span><span>Almanac</span><span>Night sky</span></header>
<main>
<section id="left">
  <span id="sky"></span>
  <div id="skyside"><span id="earth"></span></div>
  <p id="line" aria-live="polite"></p>
  <div id="stage"><span id="disc"></span><div id="grid"></div></div>
  <p id="sunrise"></p>
</section>
<aside>
  <div id="hand"><h2>In your hand</h2><h2 class="n">Next</h2><span id="handpic"></span><div id="handtext"><p id="handnew"></p><p id="handname"></p><p id="wants"></p></div><span id="nextpic"></span></div>
  <div id="tools">
    <button class="tool" id="pocket"><span class="p" id="pocketpic"></span>Pocket</button>
    <button class="tool" id="meteor"><span class="p" id="meteorpic"></span><span id="meteorlabel"></span></button>
    <button class="tool" id="rewind"><span class="p" id="rewindpic"></span><span id="rewindlabel"></span></button>
  </div>
  <div id="wish"><h2 id="wishtitle"></h2><p id="wishtext"></p><progress id="wishbar"></progress><p id="wishprogress"></p></div>
  <div id="score"><h2>Score</h2><span id="scorenum"></span><p id="goal"></p></div>
  <div id="result">
    <p id="rtitle"></p><p id="rname"></p>
    <dl><dt id="rgrewlabel"></dt><dd><span id="rgrew"></span></dd><dt id="rstandslabel"></dt><dd><span id="rstands"></span></dd><dt id="rtotallabel"></dt><dd><span id="rtotal"></span></dd></dl>
    <div><p id="rplace"></p><p id="rplaceline" class="muted"></p><p id="rbest" class="muted"></p></div>
    <div id="rbestrow"><span id="rbestpic"></span><div><p id="rbestlabel" class="muted"></p><p id="rbestname"></p></div></div>
    <button id="again"></button>
    <p><span class="u" id="rsky"></span> &nbsp; <span class="u" id="rtonight"></span></p>
    <p id="rsave" class="muted"></p>
  </div>
  <div id="links">
    <details id="change"><summary>Change moon</summary><div class="pop" id="shapes"></div></details>
    <details id="settings"><summary>Settings</summary><div class="pop"><label><input type="checkbox" id="sound"> Sound</label><label><input type="checkbox" id="calm"> Less movement</label><button id="end">End this night now</button></div></details>
  </div>
</aside>
</main>
<script>
const INCLUDES = {};
${code}
(${page.toString()})(INCLUDES);
</script></body></html>
`;
writeFileSync(`${ROOT}docs/preview.html`, html);
console.log(`docs/preview.html: ${html.length} characters`);
