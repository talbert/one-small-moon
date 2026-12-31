// Each client script include must run as the platform runs it: include({ imports }) gives the exports of its module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { includes, MODULES, SCOPE } from '../scripts/build-includes.mjs';

const imports = {};
for (const [name, { code }] of Object.entries(includes())) imports[`${SCOPE}.${name}`] = (made) => new Function(`return ${code}`)()({ imports }, made);

for (const name of Object.keys(includes())) test(`${name} gives what its module gives`, async () => {
    const real = await import(`../${MODULES[name]}`);
    assert.deepEqual(Object.keys(imports[`${SCOPE}.${name}`]()).sort(), Object.keys(real).sort());
});
