function handler({ api, event, helpers, imports }) {
    // See it in the sky.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).sky();
}
