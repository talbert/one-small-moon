function handler({ api, event, helpers, imports }) {
    // A press on one of the 36 places.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).press(event.context.item.value.i);
}
