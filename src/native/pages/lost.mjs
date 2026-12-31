// The two error pages of the experience: no access and no such page. Without them the platform shows one red line on a black page.
// `auth_routes` in shell.mjs names their routes. Anybody may read them, also a visitor whose sign-in has ended, so no data stands here.
import { HOME, PAGE, SCREEN, column, heading, id, line, link, page, paragraph, picture, row, scriptsOf } from '../kit.mjs';
import { uri } from '../../art/art.js';

const PUBLIC = '7ec133e677022110df17f120aa5a9940'; // the stock audience "Public"
const plain = (key, name, route, art, title, sentences, links) => {
    const scripts = scriptsOf(name, 'lost', ['name']);
    return [
    ...page(name, { route, props: [SCREEN], scripts: scripts.rows, events: { MACROPONENT_READY: scripts.run('name'), MACROPONENT_PROPERTY_CHANGED: scripts.run('name') }, body: [column(`${key}_page`, [
        picture(`${key}_art`, uri(art), '', 96),
        heading(`${key}_heading`, title, 1),
        ...sentences.map((words, i) => paragraph(`${key}_line_${i + 1}`, words)),
        line(`${key}_links`, links, { gap: '24px' }),
    ], { gap: '16px', css: { ...PAGE, 'max-width': '640px', padding: '48px 16px' } })] }),
    row('sys_ux_applicability_m2m_screen', name, { active: true, order: 100, screen: id('sys_ux_screen', name), applicability: PUBLIC }),
    ];
};
export const records = [
    ...plain('closed', 'Small Moon no access', 'no-access', 'earth', 'The moon does not know you yet',
        ['Your sign-in has probably ended. Sign in, and the moon is where you left it.',
            'If you are signed in, ask an admin for the player role of One Small Moon. The rabbits would like to meet you.'],
        [link('closed_sign_in', 'Sign in', '/login.do'), link('closed_again', 'Try again', `${HOME}/play`)]),
    ...plain('lost', 'Small Moon no such page', 'not-found', 'rabbit', 'There is only sky here',
        ['Very nice sky, but no page. A rabbit looked too.'],
        [link('lost_back', 'Back to the moon', `${HOME}/play`)]),
];
