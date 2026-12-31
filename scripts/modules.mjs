// Where the build tools are: the folder node_modules with the SDK, and the tools of the UI Builder prompt.
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT = fileURLToPath(new URL('../', import.meta.url)).replace(/\/$/, '');
const near = dirname(PROJECT);
const beside = (path) => readdirSync(near).map((name) => join(near, name, path)).filter((p) => existsSync(p));

/** The node_modules with the SDK: SMALLMOON_MODULES, the one of the project, or the one of a project beside it. */
export function modules() {
    const all = [process.env.SMALLMOON_MODULES, join(PROJECT, 'node_modules')].filter(Boolean).map((p) => resolve(p));
    const found = [...all, ...beside('node_modules')].find((p) => existsSync(join(p, '@servicenow/sdk/package.json')) && existsSync(join(p, 'typescript/package.json')));
    if (!found) throw new Error('No node_modules with @servicenow/sdk and typescript. Set SMALLMOON_MODULES to such a folder.');
    return found;
}
export const typescript = () => createRequire(join(modules(), 'x.js'))('typescript');

/** The folder with to_fluent.py and check_page.py: UIB_TOOLS, or prompt/tools of a project beside this one. */
export function tools() {
    const found = [process.env.UIB_TOOLS, ...beside('prompt/tools')].filter(Boolean).find((p) => existsSync(join(p, 'to_fluent.py')));
    if (!found) throw new Error('Set UIB_TOOLS to the folder that holds to_fluent.py and check_page.py.');
    return found;
}
