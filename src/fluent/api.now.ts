import '@servicenow/sdk/global'
import { RestApi, ScriptInclude } from '@servicenow/sdk/core'
import { animation } from '../server/animation-api'
import { me, saveMoon, tonight } from '../server/moon-api'
import { apiAcl } from './security.now'

// POST /api/x_906694_smallmoon/moon/moons, GET .../moon/tonight, GET .../moon/me, GET .../moon/animations/{name}
// The pages use the data brokers of src/native/pages/brokers.mjs. Both ways end in src/server/moon-core.ts.
RestApi({
    $id: Now.ID['ae8c5494b39fbb921bca9c0ab41e8382'], // sys_ws_definition/moon
    name: 'One Small Moon API',
    serviceId: 'moon',
    shortDescription: 'Saves finished moons and tells what is in the sky.',
    active: true,
    consumes: 'application/json',
    produces: 'application/json',
    enforceAcl: [apiAcl],
    routes: [
        {
            $id: Now.ID['71f0e74a74fbb84fc6c6d3c9204d985d'], // sys_ws_operation/moons
            name: 'Save a moon',
            method: 'POST',
            path: '/moons',
            script: saveMoon,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            consumes: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'Plays the moves of a finished night again and saves the moon, once.',
        },
        {
            $id: Now.ID['91ed3b61dcc763f6ae241ae752b233f5'], // sys_ws_operation/tonight
            name: 'Tonight',
            method: 'GET',
            path: '/tonight',
            script: tonight,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: "Tonight's moon: its key, seed and shape, the best tries and the own best.",
        },
        {
            $id: Now.ID['06998514e42b903968ab39c0843e295e'], // sys_ws_operation/me
            name: 'Me',
            method: 'GET',
            path: '/me',
            script: me,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'The nights, the best moon, the found things and the next goals of the player.',
        },
        {
            $id: Now.ID['29f45c22a6f54a5ca21cdc7eaf11c4c8'], // sys_ws_operation/animations
            name: 'Animation',
            method: 'GET',
            path: '/animations/{name}',
            script: animation,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'One small celebration for the part Animation.',
        },
    ],
})

// The bridge from a broker to the code in src/server. A Transform broker cannot load a module itself.
// The path holds the name and the version of package.json. test/server.test.mjs checks that they agree.
ScriptInclude({
    $id: Now.ID['ec5b595244512c319e2ecee9b2850cf5'], // sys_script_include/MoonServer
    name: 'MoonServer',
    apiName: 'x_906694_smallmoon.MoonServer',
    description: 'Lets the data brokers of One Small Moon call the game code.',
    active: true,
    accessibleFrom: 'package_private',
    clientCallable: false,
    script: `class MoonServer {
    saveMoon(input) {
        const { saveMoonForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return saveMoonForPage(input);
    }

    leaveNote(input) {
        const { leaveNoteForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return leaveNoteForPage(input);
    }

    tonight(input) {
        const { tonightForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return tonightForPage(input);
    }

    me(input) {
        const { meForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return meForPage(input);
    }

    sky(input) {
        const { skyForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return skyForPage(input);
    }

    moon(input) {
        const { moonForPage } = require('x_906694_smallmoon/one-small-moon/1.0.0/src/server/moon-api.ts');
        return moonForPage(input);
    }
}`,
})
