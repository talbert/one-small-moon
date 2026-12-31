function handler({ api, event, helpers, imports }) {
    // save_moon has answered, or it failed.
    const failed = String(event.name).endsWith('DATA_OP_FAILED');
    const answer = event.payload?.data?.output || api.data.save_moon?.output;
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).saved(failed ? null : answer);
}
