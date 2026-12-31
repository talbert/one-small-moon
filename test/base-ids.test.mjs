// Ids, includes and made files of the base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { engineVersion, includeRecords, includes } from '../scripts/build-includes.mjs';
import { BROKERS, made } from '../src/native/kit.mjs';
import { playNight } from './stand-in/player.mjs';
import '../src/native/pages/shell.mjs';
import '../src/native/pages/brokers.mjs';

const SCOPE = 'x_906694_smallmoon';
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const md5 = (text) => createHash('md5').update(text).digest('hex');
const hand = readdirSync(new URL('../src/fluent', import.meta.url)).filter((f) => f.endsWith('.now.ts'));

test('each id in the Fluent files written by hand is the md5 that its comment names, once', () => {
    const seen = new Set();
    for (const f of hand) {
        const text = read(`src/fluent/${f}`);
        assert.equal((text.match(/Now\.ID\[/g) ?? []).length, [...text.matchAll(/Now\.ID\['(\w+)'\], \/\/ (\S.*)$/gm)].length, `${f}: an id has no comment`);
        for (const [, key, name] of text.matchAll(/Now\.ID\['(\w+)'\], \/\/ (\S.*)$/gm)) {
            assert.equal(key, md5(`${SCOPE}/${name}`), `${f}: ${name}`);
            assert.equal(seen.has(key), false, `${name} stands there twice`);
            seen.add(key);
        }
    }
});
test('the kit makes its ids the same way', () => {
    assert.ok(made.size > 5);
    for (const [key, { table, name }] of made) assert.equal(key, md5(`${SCOPE}/${table}/${name}`));
});
test('each broker of the pages has an execute rule', () => {
    const rules = [...read('src/fluent/security.now.ts').matchAll(/dataBroker: '(\w+)'/g)].map((m) => m[1]);
    for (const name of Object.keys(BROKERS)) assert.ok(rules.includes(md5(`${SCOPE}/sys_ux_data_broker_transform/${name}`)), name);
});
test('the engine version of the server belongs to the engine', () => {
    assert.ok(read('src/server/engine-version.js').includes(`'${engineVersion()}'`), 'Run: npm run includes');
});
test('each include runs alone and gives the exports of its module', async () => {
    const all = includes(), rows = {};
    for (const [name, { code }] of Object.entries(all)) rows[`${SCOPE}.${name}`] = (made_) => new Function(`return (${code})`)()({ imports: rows }, made_);
    const { moonEngine } = await import('../src/engine/moon.js');
    const made_ = rows[`${SCOPE}.moon_engine`]().moonEngine(), real = moonEngine();
    const { moves } = playNight({ seed: 5 });
    assert.deepEqual(made_.again({ seed: 5, shape: 'full', moves }), real.again({ seed: 5, shape: 'full', moves }));
    for (const name of Object.keys(rows)) assert.ok(Object.keys(rows[name]()).length, name);
    // The dictionary says 8000, but an install stores 151,663 letters whole in one test. Longer is not proved.
    for (const { fields } of includeRecords()) assert.ok(fields.script.length < 160000, `${fields.name} is long: ${fields.script.length}`);
});
test('no file of the project names a person, an instance or a local folder', () => {
    const files = [...hand.map((f) => `src/fluent/${f}`), ...readdirSync(new URL('../scripts', import.meta.url)).map((f) => `scripts/${f}`), 'src/server/moon-core.ts', 'src/server/moon-api.ts', 'src/server/night-rules.js', 'src/server/calendar.js', 'src/server/animation-api.ts', 'docs/BUILD.md',
        'package.json', 'now.config.json', ...['pages', 'parts'].flatMap((d) => readdirSync(new URL(`../src/native/${d}`, import.meta.url)).map((f) => `src/native/${d}/${f}`))];
    for (const f of files) assert.doesNotMatch(read(f), /\/Users\/|\/private\/tmp|service-now\.com|\bdev\d{6}\b/, f);
});
test('every call of the SDK names the developer instance', () => {
    const text = read('scripts/native.mjs') + read('scripts/prove.mjs');
    assert.ok(text.includes("const ALIAS = ['-a', 'pdi']"));
    assert.deepEqual([...text.matchAll(/'-a', '(\w+)'/g)].map((m) => m[1]), ['pdi', 'pdi']);
    assert.equal((text.match(/\.bin\/now-sdk/g) ?? []).length, 2);
    assert.doesNotMatch(read('package.json'), /now-sdk (build|install|exec|query)/);
});
test('every module that the server code imports is shipped to the server', () => {
    const { serverModulesIncludePatterns } = JSON.parse(read('now.config.json'));
    const folders = serverModulesIncludePatterns.map((p) => `src/${p.split('/')[0]}/`), seen = new Set();
    const visit = (path) => {
        if (seen.has(path)) return;
        seen.add(path);
        assert.ok(folders.some((f) => path.startsWith(f)), `${path} is not in serverModulesIncludePatterns of now.config.json`);
        for (const [, next] of read(path).matchAll(/^(?:import|export)[^'"\n]*from ['"](\.[^'"]+)['"]/gm)) visit(new URL(next, `file:///${path}`).pathname.slice(1));
    };
    ['moon-api.ts', 'moon-core.ts', 'animation-api.ts'].forEach((f) => { if (f !== 'animation-api.ts' || existsSync(new URL('../src/server/animations.js', import.meta.url))) visit(`src/server/${f}`); });
    assert.ok(seen.size > 5);
});
