import '@servicenow/sdk/global'
import { BooleanColumn, ChoiceColumn, IntegerColumn, List, ReferenceColumn, StringColumn, Table, default_view } from '@servicenow/sdk/core'

// The tables of One Small Moon. Only the server code in src/server writes them.
// A choice column needs `dropdown`. Without it the platform shows the value, such as treehouse, and not its label.

// One row for each finished night. `claim` is the seed and a hash of the result, `once` is the same, or `first:<player>` for a first
// night. Both have a unique index, so also two saves at the same moment give one row for a moon and one first night for a player.
export const x_906694_smallmoon_moon = Table({
    name: 'x_906694_smallmoon_moon',
    label: 'Small Moon',
    display: 'name',
    accessibleFrom: 'public',
    actions: { read: true, create: false, update: false, delete: false },
    allowWebServiceAccess: true,
    createAccessControls: false,
    autoNumber: { prefix: 'MOON', number: 1000, numberOfDigits: 7 },
    index: [{ name: 'sky', unique: false, element: ['score'] }, { name: 'tonight', unique: false, element: ['night_key', 'score'] }],
    schema: {
        number: StringColumn({ label: 'Number', maxLength: 40, readOnly: true, default: 'javascript:global.getNextObjNumberPadded();' }),
        name: StringColumn({ label: 'Name', maxLength: 80, readOnly: true }),
        grower: ReferenceColumn({ label: 'Grown by', referenceTable: 'sys_user', readOnly: true }),
        score: IntegerColumn({ label: 'Points', readOnly: true }),
        turns: IntegerColumn({ label: 'Moves until the end', readOnly: true }),
        best_thing: ChoiceColumn({
            label: 'Best thing',
            dropdown: 'dropdown_with_none',
            readOnly: true,
            choices: {
                sprout: { label: 'Sprout', sequence: 0 },
                flower: { label: 'Flower', sequence: 1 },
                burrow: { label: 'Burrow', sequence: 2 },
                bush: { label: 'Bush', sequence: 3 },
                carrots: { label: 'Carrot farm', sequence: 4 },
                tree: { label: 'Tree', sequence: 5 },
                treehouse: { label: 'Treehouse', sequence: 6 },
                town: { label: 'Rabbit town', sequence: 7 },
                windmill: { label: 'Windmill', sequence: 8 },
                rocket: { label: 'Rabbit rocket', sequence: 9 },
                lighthouse: { label: 'Lighthouse', sequence: 10 },
                sun: { label: 'Little sun', sequence: 11 },
            },
        }),
        ended: ChoiceColumn({
            label: 'Ended',
            dropdown: 'dropdown_with_none',
            readOnly: true,
            choices: {
                sunrise: { label: 'Sunrise', sequence: 0 },
                full: { label: 'The moon was full, or the player stopped', sequence: 1 },
            },
        }),
        shape: ChoiceColumn({
            label: 'Shape',
            dropdown: 'dropdown_with_none',
            readOnly: true,
            choices: {
                full: { label: 'Full moon', sequence: 0 },
                ring: { label: 'Ring', sequence: 1 },
                crescent: { label: 'Crescent', sequence: 2 },
                twins: { label: 'Twins', sequence: 3 },
            },
        }),
        night_key: StringColumn({ label: "Night of tonight's moon", maxLength: 10, readOnly: true }),
        first: BooleanColumn({ label: 'First night of the player', readOnly: true }),
        seed: IntegerColumn({ label: 'Seed', readOnly: true }),
        moves: StringColumn({ label: 'Moves', maxLength: 4000, readOnly: true }),
        cells: StringColumn({ label: 'What stands on it', maxLength: 1000, readOnly: true }),
        grown: StringColumn({ label: 'What was grown', maxLength: 1000, readOnly: true }),
        engine_version: StringColumn({ label: 'Engine version', maxLength: 8, readOnly: true }),
        claim: StringColumn({ label: 'Seed and result', maxLength: 120, mandatory: true, readOnly: true, unique: true }),
        once: StringColumn({ label: 'One of its kind', maxLength: 120, readOnly: true, unique: true }),
    },
})

// The guest book of a moon.
export const x_906694_smallmoon_note = Table({
    name: 'x_906694_smallmoon_note',
    label: 'Small Moon Note',
    display: 'number',
    accessibleFrom: 'public',
    actions: { read: true, create: false, update: false, delete: false },
    allowWebServiceAccess: true,
    createAccessControls: false,
    autoNumber: { prefix: 'MNOTE', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({ label: 'Number', maxLength: 40, readOnly: true, default: 'javascript:global.getNextObjNumberPadded();' }),
        moon: ReferenceColumn({ label: 'Moon', referenceTable: 'x_906694_smallmoon_moon', readOnly: true, mandatory: true, cascadeRule: 'delete' }),
        author: ReferenceColumn({ label: 'Written by', referenceTable: 'sys_user', readOnly: true }),
        text: StringColumn({ label: 'Note', maxLength: 200, readOnly: true, mandatory: true }),
        slot: StringColumn({ label: 'Moon, author and number', maxLength: 80, readOnly: true, unique: true }),
    },
})

// The secret of each night: the seed and the shape of tonight's moon. A row is made when somebody first asks in that night.
// The unique index on night_key keeps one row for each night. Only an admin can read it.
export const x_906694_smallmoon_night = Table({
    name: 'x_906694_smallmoon_night',
    label: 'Small Moon Night',
    display: 'night_key',
    accessibleFrom: 'package_private',
    actions: { read: false, create: false, update: false, delete: false },
    allowWebServiceAccess: false,
    createAccessControls: false,
    schema: {
        night_key: StringColumn({ label: 'Night', maxLength: 10, mandatory: true, readOnly: true, unique: true }),
        seed: IntegerColumn({ label: 'Seed', readOnly: true }),
        shape: StringColumn({ label: 'Shape', maxLength: 20, readOnly: true }),
    },
})

List({ table: 'x_906694_smallmoon_moon', view: default_view, columns: ['number', 'name', 'grower', 'score', 'best_thing', 'turns', 'ended', 'shape', 'night_key', 'sys_created_on'] })
List({ table: 'x_906694_smallmoon_note', view: default_view, columns: ['number', 'moon', 'author', 'text', 'sys_created_on'] })
