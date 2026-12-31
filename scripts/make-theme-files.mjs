// Writes the logo, the tab icon and the font as XML into metadataDir: node scripts/make-theme-files.mjs [--root <folder>]
// Rows of sys_attachment that Record() makes are dropped by the build with no message, so they ship like this.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('../', import.meta.url));
const safe = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** One file: an asset with its attachment and the parts, as the platform exports them. */
export function xmlOf(rows, { scope, scopeId }) {
    const [{ table, sys_id }] = rows;
    const element = (r) => {
        const own = r === rows[0] ? { sys_update_name: `${table}_${sys_id}` } : {};
        return [`  <${r.table} action="INSERT_OR_UPDATE">`, `    <sys_id>${r.sys_id}</sys_id>`,
            ...(r === rows[0] ? [`    <sys_scope display_value="${scope}">${scopeId}</sys_scope>`] : []),
            ...Object.entries({ ...own, ...r.fields }).map(([name, value]) => `    <${name}>${safe(value)}</${name}>`), `  </${r.table}>`];
    };
    return ['<?xml version="1.0" encoding="UTF-8"?>', `<record_update table="${table}">`, ...rows.flatMap(element), '</record_update>', ''].join('\n');
}
export async function writeThemeFiles(root = HERE) {
    const { themeFiles } = await import(pathToFileURL(join(root, 'src/native/pages/shell.mjs')));
    const config = JSON.parse(readFileSync(join(root, 'now.config.json'), 'utf8'));
    const folder = join(root, config.metadataDir, 'update');
    mkdirSync(folder, { recursive: true });
    // A picture that is not used any more has another id, so its file goes.
    for (const name of readdirSync(folder)) if (name.startsWith('sys_ux_theme_asset_')) rmSync(join(folder, name));
    return themeFiles().map((rows) => {
        const name = `${rows[0].table}_${rows[0].sys_id}.xml`;
        writeFileSync(join(folder, name), xmlOf(rows, config));
        return name;
    });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const at = process.argv.indexOf('--root');
    console.log((await writeThemeFiles(at > 0 ? resolve(process.argv[at + 1]) : HERE)).join('\n'));
}
