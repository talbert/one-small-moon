// Writes the logo and the tab icon from the picture "logo" of the art: node src/native/assets/make-images.mjs
// The header keeps 280 px for itself, also on a phone, so the logo is only the small moon.
import { writeFileSync } from 'node:fs';
import { svg } from '../../art/art.js';

const named = (text, name) => text.replace('<svg ', `<svg role="img" aria-label="${name}" `).replace('>', `><title>${name}</title>`);
const save = (file, text) => writeFileSync(new URL(file, import.meta.url), `${text}\n`);
save('logo.svg', named(svg('logo', { size: 32 }), 'One Small Moon'));
save('favicon.svg', svg('logo', { size: 32 }));
