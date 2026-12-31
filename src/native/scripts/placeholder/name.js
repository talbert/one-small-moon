// Names the tab, when the page opens and again when the person comes back to it. The page holds no data and no timer of its own.
function handler({ api, event, helpers }) {
    const { name, value } = event.payload || {};
    if (name && !(name === 'screen' && value && value.isActive)) return;
    const say = () => helpers.screen.updateStatus({ title: 'One Small Moon', icon: 'circle-question-outline' });
    say();
    helpers.timing.setTimeout(say, 100);
}
