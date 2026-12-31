import '@servicenow/sdk/global'
import { Acl, Role } from '@servicenow/sdk/core'

// The comment behind each id says how it is made: md5 of '<scope>/<table>/<name>'. test/base-ids.test.mjs checks them.

// A player may open the pages, play, save own moons and leave notes. canvas_user goes in by its fixed platform sys_id.
export const player = Role({
    name: 'x_906694_smallmoon.player',
    description: 'May open One Small Moon, play, save own moons and leave notes.',
    containsRoles: ['8536f54bc713330072b211d4d8c26080'],
})

// The pages. The name form for this scope is x.<company code>.<path>.*
Acl({
    $id: Now.ID['bfa29d6370f839ed2cf7663d5e778e02'], // sys_security_acl/route
    localOrExisting: 'Existing',
    type: 'ux_route',
    operation: 'read',
    name: 'x.906694.small-moon.*',
    roles: [player],
})

// The two error pages have no data. Everybody may read them, also a visitor who is not signed in.
Acl({
    $id: Now.ID['38eec9a081fa0ad0c27f18db9036b304'], // sys_security_acl/route/no-access
    localOrExisting: 'Existing',
    type: 'ux_route',
    operation: 'read',
    name: 'x.906694.small-moon.no-access',
    roles: ['public'],
})

Acl({
    $id: Now.ID['ba75b149f41d2a9c8692017b05879588'], // sys_security_acl/route/not-found
    localOrExisting: 'Existing',
    type: 'ux_route',
    operation: 'read',
    name: 'x.906694.small-moon.not-found',
    roles: ['public'],
})

// The REST routes. api.now.ts names it on the API and on each route.
export const apiAcl = Acl({
    $id: Now.ID['0dfd7a4f1c88df173185415ded6ba630'], // sys_security_acl/api
    localOrExisting: 'Existing',
    type: 'rest_endpoint',
    operation: 'execute',
    name: 'x_906694_smallmoon_api',
    roles: [player],
})

// A Transform broker runs for nobody without an execute rule that names it.
Acl({
    $id: Now.ID['ddcfed6f7dc1c44aa93e25a8f7f9f339'], // sys_security_acl/broker/save_moon
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: '823fd280dc9b6185d0186ce6adeb0171',
    roles: [player],
})

Acl({
    $id: Now.ID['2c9615f880d4fb6ec4506872af803ebd'], // sys_security_acl/broker/leave_note
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: 'eaf75e26471039238afb29cdbbf51805',
    roles: [player],
})

Acl({
    $id: Now.ID['bf02e792727308426cd04c3ba1c9e522'], // sys_security_acl/broker/tonight
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: '887e96e0a2904fb41e950551c8a21bc0',
    roles: [player],
})

Acl({
    $id: Now.ID['a80a06edbbc235a88ac797f280598dd0'], // sys_security_acl/broker/me
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: 'fa085f0694e90f812034501650fbd1da',
    roles: [player],
})

Acl({
    $id: Now.ID['37746abce26aaa03e3833ad7d2a8b3a3'], // sys_security_acl/broker/sky
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: 'c05ddadcf2874569e7aea75fd269f1cd',
    roles: [player],
})

Acl({
    $id: Now.ID['4322f6d3eb04c79294d1e47213aba508'], // sys_security_acl/broker/moon
    localOrExisting: 'Existing',
    type: 'ux_data_broker',
    operation: 'execute',
    dataBroker: 'df02bbe9ef4e8519a62b64d4bcac50fa',
    roles: [player],
})

// Moons: every player sees all of them, that is the night sky. The moves come from the server code only: tonight's moon is the same
// for everybody, so the moves of others stay hidden until midnight. Nobody but an admin changes a row by hand.
Acl({
    $id: Now.ID['42947835a698b916a633e8cbe558fa15'], // sys_security_acl/moon/read/row/player
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_moon',
    roles: [player],
})

Acl({
    $id: Now.ID['485f516cf3783ea0e232f7738e49a0de'], // sys_security_acl/moon/read/*/player
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_moon',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['2671b5b70c5b0ad7942b7a3ab759f298'], // sys_security_acl/moon/read/moves/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_moon',
    field: 'moves',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['5b0c9e4db996d441a41cd30ba1ab48be'], // sys_security_acl/moon/read/claim/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_moon',
    field: 'claim',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['7830c6f10e53032a1be0e0b7d212c009'], // sys_security_acl/moon/read/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_moon',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['f9ef9e7ed762dd5375fb6385747268c1'], // sys_security_acl/moon/create/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'create',
    table: 'x_906694_smallmoon_moon',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['3ef32600c63f999442fde1e62b3c39c1'], // sys_security_acl/moon/write/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'write',
    table: 'x_906694_smallmoon_moon',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['be3b12d50dc0d571da56f158bda541a6'], // sys_security_acl/moon/delete/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'delete',
    table: 'x_906694_smallmoon_moon',
    roles: ['admin'],
})

// Notes: every player reads the guest books. The server code writes them, under the name of the player.
Acl({
    $id: Now.ID['45de87fe0d52f04bc76befb9abadf0c0'], // sys_security_acl/note/read/row/player
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_note',
    roles: [player],
})

Acl({
    $id: Now.ID['d9487d085e52271b8504260c1f8b60f4'], // sys_security_acl/note/read/*/player
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_note',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['77802a54e386e9f2e4b94148720986c2'], // sys_security_acl/note/read/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_note',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['1ac1c7604603b36743029aa4ead27e00'], // sys_security_acl/note/create/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'create',
    table: 'x_906694_smallmoon_note',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['a679ab8310d9ad7736a84a27a4c5d1bc'], // sys_security_acl/note/write/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'write',
    table: 'x_906694_smallmoon_note',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['e485b7ca5645d59b0e5083e6242098d8'], // sys_security_acl/note/delete/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'delete',
    table: 'x_906694_smallmoon_note',
    roles: ['admin'],
})

// The secret of each night is for the server code only.
Acl({
    $id: Now.ID['75030d4cc7d1fc07a5a36c1ba5a991e6'], // sys_security_acl/night/read/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'read',
    table: 'x_906694_smallmoon_night',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['e9dd1d6d0c32b169ffbc985e0d9d336c'], // sys_security_acl/night/create/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'create',
    table: 'x_906694_smallmoon_night',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['8ca38bc290393ba504f8d84855b2cf05'], // sys_security_acl/night/write/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'write',
    table: 'x_906694_smallmoon_night',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['67f5928c0b4ff52fc4fefced5df8f49b'], // sys_security_acl/night/delete/row/admin
    localOrExisting: 'Existing',
    type: 'record',
    operation: 'delete',
    table: 'x_906694_smallmoon_night',
    roles: ['admin'],
})
