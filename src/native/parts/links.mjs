// How a page tells its shell to do something: open another page, or open and close a window.
import { SCOPE, id, lit, map, on, payload, row, send } from './core.mjs';

const NAVIGATE = {
    name: 'NAV_ITEM_SELECTED', apiName: 'sn_canvas_core.NAV_ITEM_SELECTED', sysId: '8b82bf18e5276c8e423b6e4e0889b463',
    label: 'Open page or URL', keys: { external: 'json', fields: 'json', multiInstField: 'string', navigationOptions: 'json', params: 'json',
        passiveNavigation: 'boolean', redirect: 'boolean', route: 'string', targetRoute: 'string', title: 'string' },
};
const WINDOW = {
    name: 'MODAL_SELECTED', apiName: 'sn_canvas_core.MODAL_SELECTED', sysId: '882eed4091382d3a41f1bb3f382ae089', label: 'Open or close modal dialog',
    keys: { bare: 'boolean', displayOptions: 'json', headerLabel: 'string', modalId: 'string', preserveState: 'boolean', showModal: 'boolean',
        viewportElementId: 'string', viewportFields: 'json', viewportParams: 'json', viewportRoute: 'string' },
};

/**
 * A relay has three parts: the event row, its id in the dispatched events of the page, and the mapping of the screen.
 * Without all three nothing happens, and no error shows. page({ links: [relay] }) writes them all.
 */
export function relay(pageName, event) {
    const name = `${event.name}_RELAY_${id('sys_ux_macroponent', pageName)}`;
    const apiName = `${SCOPE}.${name}`;
    const props = Object.entries(event.keys).map(([key, fieldType]) => ({ fieldType, interfaceApiName: null, label: key, mandatory: false,
        name: key, readOnly: false, typeMetadata: null }));
    const made = row('sys_ux_event', `${event.name}/${pageName}`, { event_name: name, label: `${event.label} Relay (${pageName})`, props, required_translations: [],
        schema_version: '1.0.0' });
    const passed = map(Object.fromEntries(Object.keys(event.keys).map((k) => [k, payload(k)])));
    return {
        rows: [made], dispatched: made.sys_id,
        mapping: { ...on('screen', apiName, send(event.apiName, event.sysId, passed)), sourceEventSysId: made.sys_id,
            sourceEventDefinition: { apiName, id: made.sys_id, type: 'UXEVENT' } },
        /** The target that uses the relay. A value can be a binding. */
        send: (values = {}, more) => send(apiName, made.sys_id, map(Object.fromEntries(Object.keys(event.keys).map((k) => {
            const value = values[k] ?? null;
            return [k, value?.type && ('binding' in value || 'value' in value || 'container' in value || 'transform' in value) ? value : lit(value)];
        }))), more),
    };
}
/**
 * Opens another page of the game with no reload:
 *   const go = navigation('Small Moon Play');   page(..., { links: [go] });   button('to_sky', 'Night sky', {}, go.send({ route: 'sky', fields: {}, params: {} }))
 * In a script of a page that has this link: api.emit('NAV_ITEM_SELECTED', { route: 'moon', fields: { id }, params: {} }).
 * The page of one moon: go.send({ route: 'moon', fields: map({ id: item('sys_id') }) }).
 */
export const navigation = (pageName) => relay(pageName, NAVIGATE);
/**
 * Opens and closes the windows of a page. A window is node('x', 'Custom modal', { size: lit('md'), defer: lit(true) }, inside([...])) in `overlays`.
 *   const windows = windowsOf('Small Moon Play');   windows.open('x', 'Title')   windows.close('x')
 */
export function windowsOf(pageName) {
    const link = relay(pageName, WINDOW);
    const show = (elementId, showModal, headerLabel = '') => link.send({ modalId: `[component-id$='${elementId}']`, showModal, headerLabel, bare: false, preserveState: false });
    return { ...link, open: (elementId, title) => show(elementId, true, title), close: (elementId) => show(elementId, false) };
}
