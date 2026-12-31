function handler({ api, event, helpers, imports }) {
    // The page has opened. An answer of the server can be here already.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).ready({
        prefs: api.data.mine?.result?.preferences, me: api.data.me?.output, tonight: api.data.tonight?.output,
    });
}
