// The client script includes of the game, made from plain modules.
//   node scripts/build-includes.mjs [--root <folder>]     write src/fluent/native/includes.now.ts and src/server/engine-version.js
// A module that is an include itself is not copied into another one: `import { say } from '../words/words.js'` becomes a call of
// the include moon_words. Any other module with a relative path is copied in. It never talks to an instance.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SCOPE = 'x_906694_smallmoon';
/** name of the include -> its module. A file that is not there yet is left out. */
export const MODULES = {
    moon_engine: 'src/engine/moon.js',
    moon_art: 'src/art/art.js',
    moon_words: 'src/words/words.js',
    moon_sound: 'src/sound/sound.js',
    moon_view: 'src/view/moon-view.js',
    moon_control: 'src/native/includes/moon-control.js',
    // Room for the other pages. Their builders write these files when they need one.
    moon_sky: 'src/native/includes/moon-sky.js',
    moon_almanac: 'src/native/includes/moon-almanac.js',
    moon_replay: 'src/native/includes/moon-replay.js',
    moon_pages: 'src/view/pages-view.js',
};
const HERE = fileURLToPath(new URL('../', import.meta.url));

/** Joins a module and its imports. Gives { code, uses }: the code of `exports`, and the includes that it calls. */
export function bundle(entry, root = HERE) {
    const owners = new Map(Object.entries(MODULES).map(([name, path]) => [resolve(root, path), name]));
    const names = new Map();
    const parts = [];
    const uses = new Set();
    const first = resolve(root, entry);
    function add(file) {
        const include = owners.get(file);
        if (include && file !== first) { uses.add(include); return `use('${include}')`; }
        if (names.has(file)) return names.get(file);
        const name = `module${names.size}`;
        names.set(file, name);
        const exported = [];
        const from = (path) => {
            if (!path.startsWith('.')) throw new Error(`${file}: only relative imports, not "${path}".`);
            return add(resolve(dirname(file), path));
        };
        const listOf = (text) => text.split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s+as\s+/));
        const code = readFileSync(file, 'utf8')
            .replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm, (_, local, path) => `const ${local} = ${from(path)};`)
            .replace(/^import\s+\{([^}]*)\}\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm, (_, all, path) => `const { ${listOf(all).map(([a, b]) => (b ? `${a}: ${b}` : a)).join(', ')} } = ${from(path)};`)
            .replace(/^export\s+\{([^}]*)\}\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm, (_, all, path) => {
                const made = `again${exported.length}`;
                listOf(all).forEach(([a, b]) => exported.push(`${b ?? a}: ${made}.${a}`));
                return `const ${made} = ${from(path)};`;
            })
            .replace(/^export\s+\*\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm, (_, path) => { exported.push(`...${from(path)}`); return ''; })
            .replace(/^export\s+((?:async\s+)?function\*?|const|let|class)\s+(\w+)/gm, (_, kind, local) => { exported.push(local); return `${kind} ${local}`; })
            .replace(/^export\s+\{([^}]*)\};?[ \t]*$/gm, (_, all) => { listOf(all).forEach(([a, b]) => exported.push(b ? `${b}: ${a}` : a)); return ''; });
        const left = /^(import|export)\b.*$/m.exec(code);
        if (left) throw new Error(`${file}: the build does not know this line: ${left[0]}\nUse: import { a } from './x.js', export function, export const, export { a }.`);
        parts.push(`const ${name} = (() => {\n${code}\nreturn { ${exported.join(', ')} };\n})();`);
        return name;
    }
    const last = add(first);
    return { code: `${parts.join('\n')}\nreturn ${last};`, uses: [...uses] };
}

const kept = new Map();
/**
 * All includes whose file is there: name -> { code, uses }. An include gives the exports of its module:
 *   const { press } = imports['x_906694_smallmoon.moon_control']();
 * `made` is only for the includes among themselves: in one call each of them is made once.
 */
export function includes(root = HERE) {
    if (kept.has(root)) return kept.get(root);
    const all = {};
    for (const [name, path] of Object.entries(MODULES)) {
        if (!existsSync(join(root, path))) continue;
        const { code, uses } = bundle(path, root);
        const use = uses.length ? `const use = (name) => made[name] || (made[name] = imports['${SCOPE}.' + name](made));\n` : '';
        all[name] = { uses, code: `function include({ imports }, made = {}) {\n// Made from ${path} by scripts/build-includes.mjs. Do not edit.\n${use}${code}\n}\n` };
    }
    for (const [name, { uses }] of Object.entries(all)) for (const other of uses) if (!all[other]) throw new Error(`${name} uses ${other}, and its file is not there.`);
    // A browser on the platform does not name a syntax error in an include, so find it here. ('use strict' is one: not allowed with these parameters.)
    for (const [name, { code }] of Object.entries(all)) {
        try { new Function(code); } catch (e) { throw new Error(`The include ${name} does not parse: ${e.message}`); }
    }
    kept.set(root, all);
    return all;
}
/** These includes and all that they use. A row must name every one of them. */
export function closure(names, root = HERE) {
    const all = includes(root);
    const found = [];
    const add = (name) => {
        if (!MODULES[name]) throw new Error(`There is no include "${name}". See MODULES in scripts/build-includes.mjs.`);
        if (!all[name]) throw new Error(`The include ${name} has no file yet: ${MODULES[name]}.`);
        if (!found.includes(name)) { found.push(name); all[name].uses.forEach(add); }
    };
    names.forEach(add);
    return found;
}

export const includeId = (name) => createHash('md5').update(`${SCOPE}/sys_ux_client_script_include/${name}`).digest('hex');
/** The rows of the includes, in the form that the pages use too. */
export const includeRecords = (root = HERE) => Object.entries(includes(root)).map(([name, { code, uses }]) => ({
    table: 'sys_ux_client_script_include', sys_id: includeId(name), fields: { access: 'package_private', api_name: `${SCOPE}.${name}`,
        includes: (uses.length ? closure(uses, root) : []).map(includeId).join(','), name, required_translations: '[]', script: code, script_api_version: '2.0.0' },
}));
function fluent(root) {
    const literal = (text) => `\`${text.replace(/[\\`]|\$\{/g, '\\$&')}\``;
    const rows = includeRecords(root).map(({ sys_id, fields }) => `Record({
    $id: Now.ID['${sys_id}'],
    table: 'sys_ux_client_script_include',
    data: {
${Object.entries(fields).map(([name, value]) => `        ${name}: ${name === 'script' ? literal(value) : `'${value}'`},`).join('\n')}
    },
})
`);
    return `import '@servicenow/sdk/global'
import { Record } from '@servicenow/sdk/core'

// Made by scripts/build-includes.mjs. Do not edit this file.

${rows.join('\n')}`;
}
/** Writes the Fluent file of the includes. */
export function writeIncludes(root = HERE) {
    mkdirSync(join(root, 'src/fluent/native'), { recursive: true });
    writeFileSync(join(root, 'src/fluent/native/includes.now.ts'), fluent(root));
    return Object.entries(includes(root)).map(([name, { code, uses }]) => `${name}: ${code.length} characters${uses.length ? `, uses ${uses.join(', ')}` : ''}`);
}

/**
 * The version of the engine is made from its code, so nobody has to count it up. Comments and spaces at the line ends do not count.
 * The server keeps it with each moon, so a page can see that a moon was grown with other rules.
 */
export function engineVersion(root = HERE) {
    const code = readFileSync(join(root, MODULES.moon_engine), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !/^(\/\/|\/\*|\*)/.test(l)).join('\n');
    return createHash('md5').update(code).digest('hex').slice(0, 8);
}
export function writeEngineVersion(root = HERE) {
    const version = engineVersion(root);
    writeFileSync(join(root, 'src/server/engine-version.js'), `// Made by scripts/build-includes.mjs from src/engine/moon.js. Do not edit.\nexport const ENGINE_VERSION = '${version}'\n`);
    return `engine version ${version}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const at = process.argv.indexOf('--root');
    const root = at > 0 ? resolve(process.argv[at + 1]) : HERE;
    console.log([...writeIncludes(root), writeEngineVersion(root)].join('\n'));
}
