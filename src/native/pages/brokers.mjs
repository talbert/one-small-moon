// The rows of our own data brokers. What they are stands in BROKERS (parts/data.mjs). Their code is src/server/moon-api.ts,
// and the script include MoonServer in src/fluent/api.now.ts is the bridge. The execute rules stand in src/fluent/security.now.ts.
import { BROKERS, SCOPE, brokerOf, row } from '../kit.mjs';

const EMPTY = { number: 0, string: '', boolean: false };
export const records = Object.entries(BROKERS).map(([key, { name, does, writes = false, method, inputs }]) => {
    const made = row('sys_ux_data_broker_transform', key, {
        name: `One Small Moon ${name}`, api_name: `${SCOPE}.One Small Moon ${name}`, description: does, schema_version: '1.0.0', private: false,
        mutates_server_data: writes, required_translations: [],
        props: Object.entries(inputs).map(([input, fieldType]) => ({ name: input, label: input, description: input === 'round' ? 'Comes back in the answer' : '',
            readOnly: false, fieldType, mandatory: false, defaultValue: EMPTY[fieldType] })),
        script: `function transform(input) {\n    return new MoonServer().${method}(input);\n}`,
    });
    if (made.sys_id !== brokerOf(key)) throw new Error(`The broker ${key} has two ids.`);
    return made;
});
