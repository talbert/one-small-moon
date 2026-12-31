function handler({ api, event, helpers, imports }) {
    // Yes, leave this moon.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).leave();
}
