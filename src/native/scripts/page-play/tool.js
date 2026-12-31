function handler({ api, event, helpers, imports }) {
    // Pocket, Meteor or Rewind: the name stands in front of the id of the card.
    imports['x_906694_smallmoon.moon_control']().moonControl(api, helpers).tool(event.elementId.split('_')[0]);
}
