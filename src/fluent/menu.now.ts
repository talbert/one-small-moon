import '@servicenow/sdk/global'
import { ApplicationMenu, Record } from '@servicenow/sdk/core'
import { player } from './security.now'

// The entry in the All menu of the platform.
// The comment behind each id says how it is made: md5 of '<scope>/<table>/<name>'. test/base-ids.test.mjs checks them.
const menu = ApplicationMenu({
    $id: Now.ID['31de5e4ec509de66323906e080bf3d05'], // sys_app_application/One Small Moon
    title: 'One Small Moon',
    name: 'small-moon',
    hint: 'A small and friendly puzzle about a moon where things grow',
    description: 'Grow a small moon.',
    order: 9020,
    active: true,
    roles: [player],
})

Record({
    $id: Now.ID['5976afcb6b2ffc087fba40cd35b36d8d'], // sys_app_module/play
    table: 'sys_app_module',
    data: { title: 'Play', hint: 'Grow a moon', application: menu, order: 100, active: true, device_type: 'browser', link_type: 'DIRECT', query: '/x/906694/small-moon/play' },
})

Record({
    $id: Now.ID['e13e85000952ece7b3757d80260f2d22'], // sys_app_module/almanac
    table: 'sys_app_module',
    data: { title: 'Almanac', hint: 'The things that you have found', application: menu, order: 200, active: true, device_type: 'browser', link_type: 'DIRECT', query: '/x/906694/small-moon/almanac' },
})

Record({
    $id: Now.ID['090aa8a7d1f22c0b588bae9872c8f32a'], // sys_app_module/sky
    table: 'sys_app_module',
    data: { title: 'Night sky', hint: 'The finished moons of everybody', application: menu, order: 300, active: true, device_type: 'browser', link_type: 'DIRECT', query: '/x/906694/small-moon/sky' },
})
