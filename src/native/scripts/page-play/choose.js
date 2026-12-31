function handler({ api, event, helpers, imports }) {
    // A moon of Change moon (moon_full, moon_tonight), or the link Tonight's moon of a result.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).choose(event.elementId.split('moon_').pop());
}
