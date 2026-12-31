// Writes docs/sound-check.html: every sound of the game with a button, and its picture. Open the file in a browser and listen.
//   node scripts/sound-check.mjs            write the page
//   node scripts/sound-check.mjs --measure  print length, letters, peak and time of each sound
import { writeFileSync } from 'node:fs';
import { bundle } from './build-includes.mjs';
import { notesOf, tones, waveOf } from '../src/sound/sound.js';

const put = (what = 'sprout') => ({ kind: 'put', at: 0, what });
const grow = (next, chain = 1, size = 3) => ({ kind: 'grow', next, chain, size });
const FIRST = ['flower', 'bush', 'tree', 'treehouse', 'windmill'];
/** [title, what to listen for, story, names grown before] */
export const SOUNDS = [
    ['A sprout', 'a soft knock on wood', [put()]],
    ['A tree from the hand', 'the same knock, higher', [put('tree')]],
    ['A flower grows', 'a knock, then one bell', [put(), grow('flower')]],
    ['A windmill grows', 'the same bell, higher', [put('treehouse'), grow('windmill')]],
    ['A chain of three', 'the bells climb', [put(), grow('flower'), grow('bush', 2), grow('tree', 3)]],
    ['A chain of five', 'they climb higher', [put(), ...['flower', 'bush', 'tree', 'treehouse', 'windmill'].map((next, i) => grow(next, i + 1))]],
    ['Four at once', 'a second bell on top', [put(), grow('flower', 1, 4)]],
    ['A moonbeam', 'light comes down, then a bell', [{ kind: 'beam', what: 'flower' }, put('flower'), grow('bush')]],
    ['A rabbit', 'a small spring', [put('rabbit')]],
    ['Three rabbits hop', 'three springs, very quiet', [put(), { kind: 'hop' }, { kind: 'hop' }, { kind: 'hop' }]],
    ['A rabbit goes to sleep', 'a yawn that falls', [put(), { kind: 'sleep' }]],
    ['A carrot farm grows', 'a yawn, then wood', [put(), { kind: 'sleep' }, grow('carrots')]],
    ['A meteor', 'a thud, and the ground sizzles', [{ kind: 'meteor' }]],
    ['A meteor frightens a rabbit', 'a thud, then a yawn', [{ kind: 'meteor' }, { kind: 'sleep' }]],
    ['Rewind', 'notes played backwards', [{ kind: 'back' }]],
    ['Pocket', 'two knocks', [{ kind: 'pocket' }]],
    ['Wish granted', 'three high bells after the flower', [put(), grow('flower'), { kind: 'wish' }]],
    ['The first lighthouse', 'a tune', [put('windmill'), grow('lighthouse')]],
    ['The first little sun', 'the longest tune', [put('lighthouse'), grow('sun')]],
    ['The first rabbit town', 'a tune on wood', [put(), { kind: 'sleep' }, grow('carrots'), grow('town', 2)]],
    ['The first rabbit rocket', 'it runs up and away', [put(), grow('rocket')]],
    ['Another lighthouse', 'no tune, one bell', [put('windmill'), grow('lighthouse')], [...FIRST, 'lighthouse']],
    ['Sunrise', 'a warm chord that opens', [put(), { kind: 'over', why: 'sunrise' }]],
    ['The moon is full', 'two soft chords', [put(), { kind: 'over', why: 'full' }]],
    ['That place is taken', 'two low knocks', [{ kind: 'no' }]],
    ['The meteor waits', 'a breath', [{ kind: 'pick' }]],
    ['A new moon', 'three bells', [{ kind: 'begin' }]],
];

/** Seconds, letters, peak and largest jump between two samples. */
export function measure(story, found) {
    const wave = waveOf(notesOf(story, found));
    let [peak, jump] = [0, 0];
    wave.forEach((value, i) => { peak = Math.max(peak, Math.abs(value)); if (i) jump = Math.max(jump, Math.abs(value - wave[i - 1])); });
    return { seconds: wave.length / 22050, letters: tones(story, { found }, 1)[0].length, peak, jump };
}

const page = () => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>One Small Moon: sound check</title>
<style>
* { box-sizing: border-box; border-radius: 0 }
body { margin: 0; padding: 32px 24px; background: #111; color: #EDEDED; font: 16px/24px 'Source Sans 3', 'Source Sans Pro', Helvetica, Arial, sans-serif }
main { max-width: 960px; margin: 0 auto }
h1 { font-size: 28px; line-height: 36px; margin: 0 0 8px }
p { margin: 0 0 16px; color: #9A9A9A }
button { font: inherit; padding: 4px 12px; min-width: 72px; background: #111; color: #EDEDED; border: 1px solid #EDEDED; cursor: pointer }
button.main { background: #EDEDED; color: #000; font-weight: 700; padding: 8px 16px }
button:focus-visible { outline: 3px solid #7FA0FF; outline-offset: 2px }
#said { color: #EDEDED; min-height: 24px; margin: 16px 0 }
ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid #EDEDED }
li { display: grid; grid-template-columns: 88px 1fr 360px; gap: 16px; align-items: center; padding: 8px 0; border-bottom: 1px solid #4A4A4A }
small { display: block; font-size: 14px; line-height: 20px; color: #9A9A9A }
canvas { width: 360px; height: 40px; image-rendering: pixelated }
@media (max-width: 760px) { li { grid-template-columns: 88px 1fr } canvas { grid-column: 1 / -1; width: 100% } }
</style>
</head>
<body>
<main>
<h1>Sound check</h1>
<p>Every sound of the game, made by the same code as in the game. Each picture shows how loud it is over time.</p>
<button class="main" id="night">Play a night</button>
<p id="said" aria-live="polite"></p>
<ul id="list"></ul>
</main>
<script>
const sound = (() => { ${bundle('src/sound/sound.js').code} })();
const { moonEngine } = (() => { ${bundle('src/engine/moon.js').code} })();
const words = (() => { ${bundle('src/words/words.js').code} })();
const SOUNDS = ${JSON.stringify(SOUNDS)};
const player = new Audio();
let n = 0;
const play = (story, found) => { const made = sound.tones(story, { sound: true, found }, n += 1); if (made) { player.src = made[0]; player.play(); } };
const list = document.getElementById('list');
const longest = 3.2; // seconds in the width of a picture
for (const [title, hear, story, found] of SOUNDS) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.textContent = 'Play'; button.setAttribute('aria-label', 'Play: ' + title);
    button.onclick = () => play(story, found);
    const text = document.createElement('div');
    const wave = sound.waveOf(sound.notesOf(story, found));
    text.textContent = title;
    text.appendChild(document.createElement('small')).textContent = hear + ', ' + (wave.length / 22050).toFixed(1) + ' s';
    const picture = document.createElement('canvas');
    [picture.width, picture.height] = [180, 20];
    const pen = picture.getContext('2d');
    pen.fillStyle = '#5CC98A';
    const wide = longest * 22050 / 180;
    for (let x = 0; x * wide < wave.length; x += 1) {
        let top = 0;
        for (let i = Math.floor(x * wide); i < Math.min(wave.length, (x + 1) * wide); i += 1) top = Math.max(top, Math.abs(wave[i]));
        const high = Math.max(1, Math.round(top * 2 * 10));
        pen.fillRect(x, 10 - high, 1, 2 * high - 1);
    }
    row.append(button, text, picture);
    list.append(row);
}
// A night by a player who takes the best place that glows, one press each second.
const night = document.getElementById('night');
const said = document.getElementById('said');
let timer = 0;
night.onclick = () => {
    if (timer) { clearInterval(timer); timer = 0; night.textContent = 'Play a night'; return; }
    night.textContent = 'Stop';
    const E = moonEngine();
    let now = E.begin({ seed: Date.now() % 100000, first: true });
    const [found, taught, lines] = [['sprout'], [], []];
    const step = () => {
        const free = now.cells.map((what, i) => (what === '' ? i : -1)).filter((i) => i >= 0);
        const good = free.filter((i) => E.hint(now, i)).sort((a, b) => E.WORTH[E.hint(now, b)] - E.WORTH[E.hint(now, a)]);
        const beside = free.filter((i) => E.near(now.cells, i).some((j) => now.cells[j] === now.hand));
        const place = [...good, ...beside, ...free][0];
        const { night: next, story } = E.play(now, place === undefined ? 'F' : E.PLACES[place]);
        now = next;
        play(story, found);
        const line = words.lineFor(now, story, { found, taught, said: lines });
        if (line.taught) taught.push(line.taught);
        lines.push(line.text); said.textContent = line.text;
        story.forEach((one) => { if (one.kind === 'grow' && !found.includes(one.next)) found.push(one.next); });
        if (now.over) night.onclick();
    };
    timer = setInterval(step, 1000);
    step();
};
</script>
</body>
</html>
`;

if (process.argv[1] && process.argv[1].endsWith('sound-check.mjs')) {
    if (process.argv.includes('--measure')) for (const [title, , story, found] of SOUNDS) {
        const { seconds, letters, peak, jump } = measure(story, found);
        console.log(`${title.padEnd(30)}${seconds.toFixed(2)} s${String(letters).padStart(8)} letters  peak ${peak.toFixed(2)}  jump ${jump.toFixed(2)}`);
    } else {
        const file = new URL('../docs/sound-check.html', import.meta.url);
        writeFileSync(file, page());
        console.log('docs/sound-check.html');
    }
}
