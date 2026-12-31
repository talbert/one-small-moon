function handler({ api, event, helpers, imports }) {
    // End this night now.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).end();
}
