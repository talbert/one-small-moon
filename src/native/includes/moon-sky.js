// What the Night sky does. The reads ask again when the tab, the page or `round` in the state changes.
import { skyView, mineView } from '../../view/pages-view.js';

export function nameTab(helpers, title) {
    const say = () => helpers.screen.updateStatus({ title, icon: 'star-outline' });
    say();
    helpers.timing.setTimeout(say, 100); // the shell may write its own name a moment later
}
const go = (api, route, fields = {}) => api.emit('NAV_ITEM_SELECTED', { route, fields, params: {} });
const answer = (api, name) => (api.data[name] && api.data[name].output) || null;
// In the handler of a data resource the function form of setState may not run at once, so api.state is read first.
const now = (api) => { let value = api.state.ask; api.setState('ask', ({ currentValue }) => { value = currentValue; return currentValue; }); return value; };
const ask = (api, more) => api.setState('ask', ({ currentValue }) => ({ ...currentValue, ...more, round: currentValue.round + 1 }));
const today = () => { const d = new Date(); const two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/** The page opens, or the player comes back to it. */
export function ready(api, event, helpers) {
    const { name, value } = event.payload || {};
    if (name && !(name === 'screen' && value && value.isActive)) return;
    nameTab(helpers, 'Night sky');
    // Back on the page: read again. The press that the shell also reports as `screen` is left out.
    if (name) ask(api, {});
}
export function answered(api) {
    const out = answer(api, 'sky');
    if (!out) return;
    const { tab, page } = now(api);
    if (!out.ok) { api.setState('view', () => skyView(tab, 'failed')); return; }
    // An answer for a tab that the player has left already is dropped.
    if (out.data.tab !== tab || out.data.page !== page) return;
    api.setState('view', () => skyView(tab, 'ready', out.data));
}
export function failed(api) {
    api.setState('view', () => skyView(now(api).tab, 'failed'));
}
export function counted(api) {
    const out = answer(api, 'me');
    if (out && out.ok) api.setState('mine', () => mineView(out.data, today()));
}
export function tabbed(api, event) {
    const { selectedTab } = event.payload || {};
    // The part reports a tab as 'id=all'.
    const tab = String(selectedTab && typeof selectedTab === 'object' ? selectedTab.id : selectedTab).replace(/^id=/, '');
    if (!['tonight', 'all', 'mine'].includes(tab) || tab === now(api).tab) return;
    api.setState('view', () => skyView(tab, 'loading'));
    ask(api, { tab, page: 0 });
}
export function turned(api, event) {
    const page = Number(event.payload && event.payload.value);
    if (page >= 0 && page !== now(api).page) ask(api, { page });
}
/** The record watcher heard of a new moon. The sky on the screen stays until the new one is there. */
export function fresh(api) {
    ask(api, {});
}
export function open(api, event) {
    const value = event.context && event.context.item && event.context.item.value;
    if (value && value.sys_id) go(api, 'moon', { id: value.sys_id });
}
export function openBest(api) {
    let id = '';
    api.setState('mine', ({ currentValue }) => { id = currentValue.bestId; return currentValue; });
    if (id) go(api, 'moon', { id });
}
export function play(api) {
    go(api, 'play');
}
export function almanac(api) {
    go(api, 'almanac');
}
/** The one button of an empty sky or a failed read. */
export function act(api, event) {
    let state = '';
    api.setState('view', ({ currentValue }) => { state = currentValue.state; return currentValue; });
    if (state === 'failed') ask(api, {});
    else play(api, event);
}
