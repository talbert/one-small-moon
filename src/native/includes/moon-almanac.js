// What the Almanac does: it shows the found things, and the one that the player presses.
import { almanacView } from '../../view/pages-view.js';

const now = (api) => { let value = api.state.book; api.setState('book', ({ currentValue }) => { value = currentValue; return currentValue; }); return value; };
const draw = (api, more) => {
    const book = { ...now(api), ...more };
    api.setState('book', () => book);
    api.setState('view', () => almanacView(book.status, book.found, book.chosen));
};

export function ready(api, event, helpers) {
    const { name, value } = event.payload || {};
    if (name && !(name === 'screen' && value && value.isActive)) return;
    const say = () => helpers.screen.updateStatus({ title: 'Almanac', icon: 'document-outline' });
    say();
    helpers.timing.setTimeout(say, 100);
    if (name) api.setState('round', ({ currentValue }) => currentValue + 1);
}
export function answered(api) {
    const out = api.data.me && api.data.me.output;
    if (!out) return;
    draw(api, out.ok ? { status: 'ready', found: out.data.found } : { status: 'failed' });
}
export function failed(api) {
    draw(api, { status: 'failed' });
}
export function choose(api, event) {
    const value = event.context && event.context.item && event.context.item.value;
    if (value && value.name) draw(api, { chosen: value.name });
}
export function again(api) {
    draw(api, { status: 'loading' });
    api.setState('round', ({ currentValue }) => currentValue + 1);
}
export function go(api, route) {
    api.emit('NAV_ITEM_SELECTED', { route, fields: {}, params: {} });
}
