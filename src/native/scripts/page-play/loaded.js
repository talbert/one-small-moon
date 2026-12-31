function handler({ api, event, helpers, imports }) {
    // The preferences, the player or tonight's moon have arrived, or one of them has failed.
    const failed = String(event.name).endsWith('DATA_FETCH_FAILED');
    const got = {};
    if (event.elementId === 'mine') Object.assign(got, failed || !api.data.mine?.result ? { failed: true } : { prefs: api.data.mine.result.preferences || [] });
    else got[event.elementId] = failed ? { ok: false } : api.data[event.elementId]?.output;
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).loaded(got);
}
