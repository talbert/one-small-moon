function handler({ api, event, helpers, imports }) {
    // Grow another moon.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).again();
}
