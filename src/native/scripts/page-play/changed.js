function handler({ api, event, helpers, imports }) {
    // The player leaves the page or comes back.
    const { name, value } = event.payload || {};
    if (name === 'screen' && value) imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).screen(value.isActive);
}
