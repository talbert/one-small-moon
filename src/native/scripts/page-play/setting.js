function handler({ api, event, helpers, imports }) {
    // A switch of Settings.
    const { value } = event.payload || {};
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).setting(event.elementId.split('_')[0], typeof value === 'boolean' ? value : undefined);
}
