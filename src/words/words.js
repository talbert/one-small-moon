// Every word that a player reads about the moon. Pure: no page, no clock, no import. Used in the browser and on the server.
// The voice is a calm moon keeper with dry humor: short sentences, plain words, nobody gets hurt.
// {thing} is filled in with a small letter, {Thing} at the start of a sentence with a big one.

/** What each thing is called. All of them take "a". */
export const THINGS = {
    sprout: { label: 'sprout', plural: 'sprouts' },
    flower: { label: 'flower', plural: 'flowers' },
    bush: { label: 'bush', plural: 'bushes' },
    tree: { label: 'tree', plural: 'trees' },
    treehouse: { label: 'treehouse', plural: 'treehouses' },
    windmill: { label: 'windmill', plural: 'windmills' },
    lighthouse: { label: 'lighthouse', plural: 'lighthouses' },
    sun: { label: 'little sun', plural: 'little suns' },
    rabbit: { label: 'rabbit', plural: 'rabbits' },
    burrow: { label: 'burrow', plural: 'burrows' },
    carrots: { label: 'carrot farm', plural: 'carrot farms' },
    town: { label: 'rabbit town', plural: 'rabbit towns' },
    rocket: { label: 'rabbit rocket', plural: 'rabbit rockets' },
    moonbeam: { label: 'moonbeam', plural: 'moonbeams' },
    meteor: { label: 'meteor', plural: 'meteors' },
};

const NEXT = { sprout: 'flower', flower: 'bush', bush: 'tree', tree: 'treehouse', treehouse: 'windmill', windmill: 'lighthouse', lighthouse: 'sun',
    burrow: 'carrots', carrots: 'town', town: 'rocket' };
const WANTS = {
    sun: 'Nothing grows out of a sun. It is enough.',
    rocket: 'It wants nothing more. It has a rocket.',
    rabbit: 'It hops after every move. Shut it in and it goes to sleep.',
    moonbeam: 'It becomes whatever grows best where it lands',
    meteor: 'It takes one thing off the moon',
};

// ---- small helpers for text ----

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
/** The label of a thing, or the plural for any number but 1. */
export const nameOf = (name, count = 1) => (has(THINGS, name) ? THINGS[name][count === 1 ? 'label' : 'plural'] : '');
const big = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** 12300 becomes 12,300. */
export const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n) => COUNTS[n] || num(n);
export const ordinal = (n) => num(n) + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/** Puts values into the {marks} of a text. A mark with a big first letter gives a big first letter. */
export const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, mark) => {
    const key = mark.charAt(0).toLowerCase() + mark.slice(1);
    const value = typeof values[key] === 'number' ? count(values[key]) : String(values[key] === undefined ? '' : values[key]);
    return mark === key ? value : big(value);
});

/** What the thing in the hand is good for: "3 bushes grow into a tree". */
export function wants(name) {
    if (has(NEXT, name)) return `3 ${nameOf(name, 3)} grow into a ${nameOf(NEXT[name])}`;
    return has(WANTS, name) ? WANTS[name] : '';
}

// ---- the coaching lines: each is said once to each player ----

export const COACH = {
    start: 'Press the glowing place.',
    chain: 'Three alike grow into something better. That was a chain.',
    sprouts: 'Put sprouts side by side. Three of them grow.',
    pocket: 'You have a pocket now. It keeps one thing for later, and it is free.',
    wish: 'The moon has a wish. Grant it, and it gives you something useful.',
    tools: 'A meteor clears one place. Rewind takes your last move back.',
    rabbit: 'A rabbit. It hops after every move. Shut it in and it goes to sleep.',
    burrow: 'The rabbit is asleep in its burrow. Three burrows that touch become a carrot farm.',
    moonbeam: 'A moonbeam. It becomes whatever grows best where it lands.',
    nearlyFull: 'Not much room left. A meteor clears one place.',
    late: 'Sunrise in 20 moves. Then all that stands on the moon pays once more.',
};

// ---- the lines for what just happened ----

export const LINES = {
    // The first one of its kind that this player has ever grown.
    first_flower: ['A flower. It took three sprouts, and none of them complained.'],
    first_bush: ['A bush. Nine sprouts went in there. You would not know it.'],
    first_tree: ['A tree. It took 27 sprouts and gives the first shade on the moon.'],
    first_treehouse: ['A treehouse, from 81 sprouts. Somebody has already moved in.'],
    first_windmill: ['A windmill! It took 243 sprouts. There is no wind. We do not mention it.'],
    first_lighthouse: ['A lighthouse, from 729 sprouts. No ship has hit the moon since.'],
    first_sun: ['A little sun, from 2,187 sprouts. Please do not tell the big one.'],
    first_carrots: ['A carrot farm. Three sleeping rabbits had the same dream.'],
    first_town: ['A rabbit town. It has a mayor, a baker and far too many cousins.'],
    first_rocket: ['A rabbit rocket. I asked where they are going. They said "up".'],

    // Every time after that.
    flower: [
        'A flower. Nobody has told it that there is no rain here.',
        'A flower. The bees have been informed.',
        'Another flower. The moon begins to look like somebody lives here.',
        'A flower. It opened slowly, so as not to startle anyone.',
        'Three sprouts for one flower. The sprouts call that a promotion.',
        'A flower. It is looking at the Earth. They all do that.',
        'One more flower. I have stopped giving them names. Except Gerald.',
        'A flower. It smells of nothing, but with great care.',
        'A flower. It was a bud for almost a whole second.',
        'A flower. It asked me for a vase. I have questions.',
        'A flower. It is waiting for the sun. So am I.',
        'A flower. Small, but it has a whole moon to be small on.',
    ],
    bush: [
        'A bush. Something in it rustled. It was the bush.',
        'A bush, round and pleased with itself.',
        'Three flowers went in, one bush came out. I ask no questions.',
        'A bush. It wanted to be a hedge, but there is only one of it.',
        'A bush. I offered to trim it. It declined.',
        'Another bush. It leans a little to the left. So do I.',
        'A bush. An excellent place to hide, if you are a smaller bush.',
        'A bush. It misses being three flowers, but it has more time now.',
    ],
    tree: [
        'A tree. A leaf takes a week to fall here. I have cleared my calendar.',
        'A tree. I counted the rings. It is four minutes old.',
        'A tree. It is taller than me. We do not discuss it.',
        'A tree. Where three of them stand, a carpenter appears.',
        'A tree. Somewhere on Earth a bird feels left out.',
        'Another tree. The dark was getting a bit bright anyway.',
        'A tree. It has never seen a dog, and it is very relaxed.',
    ],
    treehouse: [
        'A treehouse. The light is on. I did not put in a light.',
        'A treehouse. The ladder ends one step too early.',
        'Another treehouse. Now they have neighbors, and opinions.',
        'A treehouse. Somebody in there is learning the trumpet.',
        'A treehouse. The view is mostly night.',
        'A treehouse. The rent is one acorn. There are no acorns.',
    ],
    windmill: [
        'A windmill. It turns when nobody looks. I looked.',
        'Another windmill. They wave at each other all night.',
        'A windmill. It makes flour, and the sound of an old chair.',
        'A windmill. The wind is expected any century now.',
    ],
    lighthouse: [
        'Another lighthouse. They wink at each other. I look away.',
        'A lighthouse. The keeper has asked me about the sea.',
        'A lighthouse. Still no ships. That is how well it works.',
    ],
    sun: [
        'A little sun. I will need a hat.',
        'A little sun. It asked where its switch is. There is no switch.',
        'Another little sun. The night would like a word with you.',
    ],
    carrots: [
        'A carrot farm. Nobody ever sees the rabbits work.',
        'A carrot farm. The carrots know which way is down. Good for them.',
        'Another carrot farm. This is an industry now.',
        'A carrot farm. The rabbits count the carrots each night. It is always fewer.',
        'A carrot farm. It smells of earth. The other Earth is flattered.',
        'A carrot farm. The scarecrow is a rabbit with its arms out.',
    ],
    town: [
        'A rabbit town. All the streets lead to the carrots.',
        'A rabbit town. Population: twelve when I began to count.',
        'Another rabbit town. The two mayors are not speaking.',
    ],
    rocket: [
        'A rabbit rocket. It runs on carrots and belief.',
        'A rabbit rocket. The countdown began at two. Rabbits cannot wait.',
        'Another rabbit rocket. The first one forgot the sandwiches.',
    ],

    // Chains: {n} is the number of steps, {thing} is what came out at the end.
    chain2: [
        'One thing led to another. The second step pays double.',
        'A chain of two. You meant to do that, of course.',
        'It grew, and then it grew again. The second one pays double.',
        'Two steps from one press. The moon raised a crater.',
        'A chain of two. The {thing} says it was all its own idea.',
        'It did not stop where I thought it would. Now it is a {thing}.',
        'Two for the price of one press. I will not tell the accountant.',
    ],
    chain3: [
        'A chain of three. I had to sit down.',
        'Three steps from one press. Somebody has been planning.',
        'A chain of three. I wrote it in the big book.',
        'Three steps, and there stands a {thing}. The last step pays three times.',
        'A chain of three. Even the craters looked up.',
        'Three steps from one press. I only blinked.',
    ],
    chain4: [
        'A chain of {n}. I have never had to count that far before breakfast.',
        '{N} steps from one press. They saw that on Earth.',
        'A chain of {n}. The big book has no line for this. I drew one.',
        'A chain of {n}. Please warn me next time.',
        '{N} steps, and a {thing} at the end. I take my hat off. It floats away.',
        'A chain of {n}. The rabbits have started to clap.',
    ],
    // Four or more in one growth: {n} is how many.
    four: [
        '{N} at once. That pays double.',
        '{N} in one press. You waited, and waiting pays double.',
        '{N} went in, one {thing} came out. It pays double and feels crowded.',
        '{N} at once pays double. The moon admires patience. It has a lot of it.',
        'Three would have done it. You brought {n}. That pays double.',
        '{N} together. Double points, and one {thing} with a big family.',
    ],

    rabbit: [
        'A rabbit. It has somewhere to be. It does not know where.',
        'A rabbit. It sat down, and then thought better of it.',
        'One rabbit. For now.',
        'A rabbit. It is looking for the place you need most.',
        'A rabbit. It asked for a map and ate it.',
        'A rabbit. It says it is just passing through. They all say that.',
        'A rabbit. Close every way out and it calls that a bedroom.',
        'A rabbit. It thumped twice on the moon. The moon did not answer.',
        'A rabbit. It has a favorite place. It is always the next one.',
    ],
    // Three or more of them are awake: {n} is how many.
    rabbits: [
        '{N} rabbits, all of them on their way to somewhere.',
        '{N} rabbits awake. I sleep with one eye open, too.',
        '{N} rabbits. It is a parade without a street.',
        '{N} rabbits and no plan.',
        '{N} rabbits. They have formed a committee.',
        '{N} rabbits. I count the ears and divide by two.',
        '{N} rabbits awake. Each of them says that it is not tired.',
    ],
    sleep: [
        'The rabbit is asleep. It put up a fight of about one second.',
        'A rabbit has gone to bed. No story was needed.',
        'The rabbit is asleep. One ear is still on duty.',
        'The rabbit is asleep. Now we all whisper.',
        'The rabbit had nowhere to go, so it went to sleep. Very sensible.',
        'A rabbit is asleep. It dreams that it is a larger rabbit.',
        'Good night, rabbit. It is always night here, but still.',
        'The rabbit sleeps. Its feet are still hopping.',
    ],
    sleepMany: [
        '{N} rabbits asleep at once. You should run a school.',
        '{N} rabbits in bed. One of them snores. I have a suspect.',
        '{N} rabbits asleep. Counting them made me a little sleepy too.',
    ],

    meteor: [
        'The meteor took the {thing}. It was very punctual.',
        'One {thing} less, one place more.',
        'That was the {thing}. The ground is still warm.',
        'A small meteor for a small problem. The {thing} is gone.',
        'The {thing} is now a nice flat place.',
        'The meteor says sorry about the {thing}. It is not very sorry.',
    ],
    meteorRabbit: [
        'The meteor missed. The rabbit went home and pulled the door shut.',
        'Nobody was hurt. The rabbit has gone to bed to think about it.',
        'The rabbit heard it coming and is now underground. All is well.',
        'The rabbit is fine. It has decided that today is over.',
    ],
    meteorBurrow: ['The burrow is gone. The rabbit had left through the back door.'],
    meteorCarrots: ['The carrot farm is gone. The rabbits ate the evidence.'],
    meteorTown: ['The town had moved out in good time. The mayor went first.'],
    meteorRocket: ['The rocket left one second earlier. Everybody waved.'],

    back: [
        'One move back. I saw nothing.',
        'That never happened. I was here, and it did not.',
        'One step back in time. Everybody is a little dizzy.',
        'As you were. Everybody, as you were.',
        'Undone. The moon is very good at keeping secrets.',
        'Back we go. I have read this page before.',
    ],
    beam: [
        'The moonbeam is a {thing} now. It could have been anything.',
        'The moonbeam looked around and settled for a {thing}.',
        'A moment ago it was light. Now it is a {thing} and has responsibilities.',
        'The moonbeam thought it over and became a {thing}.',
        'A {thing} made of pure moonlight. It will deny that.',
        'The moonbeam turned into a {thing}. It wanted to fit in.',
    ],
    // {gift} is "a meteor" or "a rewind".
    wish: [
        'Wish granted. The moon says thank you with {gift}.',
        'That was the wish. Here is {gift}. Do not drop it.',
        'The moon got its wish. You get {gift}. I get to watch.',
        'Wish granted, and {gift} for you. The moon already has a new wish.',
        '{Gift}, from the moon, with love. It is not good with cards.',
        'The moon is pleased, and it sends {gift}. Its face never changes.',
    ],

    // Little room: {places} is "Two places" or "One place".
    nearlyFull: [
        '{Places} left. The moon is holding its breath.',
        'The moon is nearly full. Not that kind of full moon.',
        '{Places} left. It is getting cozy up here.',
        '{Places} left. Even the rabbits have noticed.',
        '{Places} left. This would be a good time for a good idea.',
        '{Places} left. I have moved my chair to the edge.',
    ],
    noRoomMeteor: ['No place left. Press Meteor, then the thing you like least.'],
    noRoomRewind: ['No place left. Rewind takes your last move back.'],

    left20: ['Sunrise in 20 moves. All that stands then pays once more.', '20 moves to sunrise. The sky is looking for its blue shirt.'],
    left10: ['10 moves to sunrise. The first birds are warming up, far below.', '10 moves left. Finish what you can. Forgive the rest.'],
    left1: ['The last move of the night. No pressure. A little pressure.', 'One move left. Make it a nice one.'],

    sunrise: [
        'Sunrise. Put the tools down and look at what you made.',
        'Sunrise. Nobody has slept except the rabbits.',
        'Sunrise. The flowers act as if they had done it alone.',
        'Here is the sun. The big one. It is not here to compete.',
        'Sunrise. I have kept this moon for ages, and it never looked like this.',
        'Sunrise. That was the night, and this is your moon.',
    ],
    full: [
        'The moon is full. I am standing on one foot.',
        'The moon is full. It could not manage one more sprout.',
        'No place left. That is also a way to be finished.',
        'The moon is full. The astronomers will be confused.',
        'The moon is full. Nobody can say you left gaps.',
        'The moon is full, and I have lost my chair somewhere in there.',
    ],
    stopped: ['You called it a night. The moon agrees.', 'Enough for one night. The moon will keep.'],

    // Before the first move of a night, and when the player comes back to a night that is not finished.
    start: [
        'A new moon, hardly used. Put the {thing} anywhere you like.',
        'Good evening. You have a {thing}, and I have a moon.',
        'A new moon. The last one was lovely. This one does not know that.',
        'Here is a moon. It is a bit bare. That is where you come in.',
        'A new moon. I have swept it. You may begin.',
        'Good evening. The sun is not up, the kettle is on, the moon is yours.',
    ],
    resume: [
        'Welcome back. Nothing has moved. I watched.',
        'There you are. I kept your place on the moon.',
        'Welcome back. The rabbits say they did not touch anything.',
    ],

    // Nothing grew. The thing stands alone, or beside one of its kind. Late in the night the short ones do most of the work.
    aloneShort: ['A {thing}.', 'One {thing}, over there.', 'A {thing}. Noted.', 'Hello, {thing}.', 'One {thing}. Good place.', 'A {thing}. Fine by me.'],
    pairShort: ['Two {things}. One more.', 'Two {things} that touch.', 'One more {thing} there, and they grow.', 'That makes two {things}.', 'Two {things}. You see where this goes.', 'Two {things}. Getting warm.'],
    alone: [
        'A {thing}, by itself. It says it likes the quiet.',
        'A {thing}. It will want company.',
        'One {thing}. It takes three to make a difference.',
        'The {thing} has unpacked.',
        'A {thing}, very alone and very brave about it.',
        'A {thing}. It is keeping the places beside it free for friends.',
        'The {thing} is settling in. It asked where the others are.',
        'A {thing} with a view. All the places here have a view.',
    ],
    pair: [
        'Two {things}, side by side. One more and they grow.',
        'Two {things}. They are looking at the place beside them. Hint.',
        'Two {things} that touch. A third would settle it.',
        'Two {things}, waiting. They are good at it. I am not.',
        'Two {things}. They have an idea, but it takes three.',
        'Two {things} have met. It is going well.',
        'Two {things}. So close to being something else.',
    ],
    pocket: ['In the pocket. It is dark in there, but dry.', 'Into the pocket. That costs nothing. I checked.', 'Kept for later. The pocket has a button, so it is safe.'],
    // The pocket held something already.
    swap: ['Changed over. The pocket does not mind what it holds.', 'One in, one out. The pocket keeps no records.', 'Swapped. They passed each other without a word.', 'The other one, then. It was getting dark in there.'],
    pocketEmpty: ['The pocket is empty. Press it to keep a thing for later.'],
    pickMeteor: ['Press the thing to remove.'],
    taken: ['Something stands there already. It was here first.', 'That place is taken, and it will not move over.', 'No room there. Try a free place.'],
};

/**
 * One line for a key of LINES, chosen by the move number. `said` holds the lines of the last moves, the newest at the end:
 * none of them comes again while there is another one, and never the one that stands there now.
 * `only`: there is just one of the thing on the moon, so no line may begin with "Another". Without it no line says "One rabbit.".
 */
export function say(key, n = 0, values = {}, said = [], only = false) {
    const all = (has(LINES, key) ? LINES[key] : []).filter((text) => !(only ? /^(Another|One more) / : /^One rabbit\./).test(text));
    if (!all.length) return '';
    const at = Math.abs(Math.floor(n)) % all.length;
    const texts = all.map((_, i) => fill(all[(at + i) % all.length], values));
    // The one that was said longest ago, or never. The first word does not count: it is often only a number.
    const rest = (text) => text.slice(text.indexOf(' '));
    const before = said.map(rest);
    const when = (text) => before.lastIndexOf(rest(text));
    return texts.reduce((best, text) => (when(text) < when(best) ? text : best));
}

const placesText = (n) => `${count(n)} ${n === 1 ? 'place' : 'places'}`;
/** Do both of the places touch, on the board of 6 by 6? */
const touch = (a, b) => (Math.abs(a - b) === 6) || (Math.abs(a - b) === 1 && Math.floor(a / 6) === Math.floor(b / 6));

/**
 * The one line over the moon after a move. `night` and `story` come from E.play().
 * more.found: the names that this player has grown before. more.taught: the keys of COACH that were said before (both as lists).
 * more.said: the lines of the last 40 moves or so, the newest at the end, so that no joke comes twice in a short time.
 * Gives { key, text, taught }: `taught` is the key of COACH that was used now, or ''. Keep it, so that it is said only once.
 */
export function lineFor(night, story, { found = [], taught = [], said = [] } = {}) {
    const n = night.moves.length;
    const all = (kind) => story.filter((one) => one.kind === kind);
    const line = (key, values) => ({ key, text: say(key, n, values, said), taught: '' });
    const coach = (key) => ({ key: `coach_${key}`, text: COACH[key], taught: key });
    const fresh = (key) => !taught.includes(key);
    const free = night.cells.filter((what) => what === '').length;
    const left = night.length - night.turn;
    const [over] = all('over');
    if (over) return line(over.why === 'full' && /F$/.test(night.moves) ? 'stopped' : over.why);

    const grown = all('grow');
    if (!n) return night.first ? coach('start') : line('start', { thing: nameOf(night.hand) });
    if (!free && night.meteor) return line('noRoomMeteor');
    if (!free) return line('noRoomRewind');
    // The lessons, each at the moment when it is of use. At most one comes in a move, the next one waits.
    if (night.first && grown.some((one) => one.chain > 1) && fresh('chain')) return coach('chain');
    if (night.first && night.turn > 1 && fresh('sprouts') && !grown.length) return coach('sprouts');
    if (night.hand === 'rabbit' && fresh('rabbit')) return coach('rabbit');
    if (night.hand === 'moonbeam' && fresh('moonbeam')) return coach('moonbeam');
    if (free <= 4 && night.meteor && fresh('nearlyFull')) return coach('nearlyFull');

    // The best news first: a new thing, the sky, a wish, a chain, four at once.
    const news = grown.filter((one) => !found.includes(one.next)).pop();
    if (news) return line(`first_${news.next}`);
    if (all('sleep').length && fresh('burrow')) return coach('burrow');
    const moved = all('put').length > 0;
    if (moved && left === 20) return fresh('late') ? coach('late') : line('left20');
    if (moved && (left === 10 || left === 1)) return line(`left${left}`);
    const [wish] = all('wish');
    if (wish) return line('wish', { gift: `a ${wish.gift}` });
    const deep = grown.reduce((most, one) => (one.chain > most.chain ? one : most), { chain: 0 });
    if (deep.chain > 1) return line(`chain${Math.min(4, deep.chain)}`, { n: deep.chain, thing: nameOf(deep.next) });

    if (moved && !grown.length) {
        if (night.turn >= 4 && fresh('pocket')) return coach('pocket');
        if (night.turn >= 6 && fresh('wish')) return coach('wish');
        if (night.turn >= 10 && fresh('tools')) return coach('tools');
    }
    const large = grown.filter((one) => one.size > 3).pop();
    if (large) return line('four', { n: large.size, thing: nameOf(large.next) });
    if (grown.length) {
        const { next } = grown[grown.length - 1];
        const only = night.cells.filter((what) => what === next).length < 2;
        return { key: next, text: say(next, n, {}, said, only), taught: '' };
    }

    const [meteor] = all('meteor');
    if (meteor) {
        const own = `meteor${big(meteor.what)}`;
        return line(has(LINES, own) ? own : 'meteor', { thing: nameOf(meteor.what) });
    }
    if (all('back').length) return line('back');
    if (all('pocket').length) return line(/P.*P$/.test(night.moves) ? 'swap' : 'pocket');
    const asleep = all('sleep').length;
    if (asleep) return line(asleep > 1 ? 'sleepMany' : 'sleep', { n: asleep });
    if (free <= 2 || (free <= 4 && n % 2)) return line('nearlyFull', { places: placesText(free) });
    const [beam] = all('beam');
    if (beam) return line('beam', { thing: nameOf(beam.what) });
    const [put] = all('put');
    if (!put) return { key: '', text: said[said.length - 1] || '', taught: '' };
    if (put.what === 'rabbit') {
        const awake = night.cells.filter((what) => what === 'rabbit').length;
        return awake > 2 && n % 2 ? line('rabbits', { n: awake }) : { key: 'rabbit', text: say('rabbit', n, {}, said, awake === 1), taught: '' };
    }
    const pair = night.cells.some((what, at) => what === put.what && touch(at, put.at));
    const short = night.turn > 20 && n % 3 ? 'Short' : '';
    return line((pair ? 'pair' : 'alone') + short, { thing: nameOf(put.what), things: nameOf(put.what, 2) });
}

// ---- wishes and gifts ----

/** What a wish gives: `gives` stands in a sentence, `label` on a button, `does` says what it is for. */
export const GIFTS = {
    meteor: { label: 'Meteor', gives: 'a meteor', does: 'A meteor takes one thing off the moon.' },
    rewind: { label: 'Rewind', gives: 'a rewind', does: 'A rewind takes your last move back.' },
};
const TIMES = ['', 'once', 'twice'];
const times = (n) => TIMES[n] || `${count(n)} times`;

/** The wish in one sentence: "Grow 2 bushes." */
export function wishText({ kind, what, need }) {
    if (kind === 'grow') return need === 1 ? `Grow a ${nameOf(what)}.` : `Grow ${need} ${nameOf(what, need)}.`;
    if (kind === 'asleep') return need === 1 ? 'Get a rabbit to sleep.' : `Get ${need} rabbits to sleep.`;
    if (kind === 'four') return need === 1 ? 'Grow four or more at once.' : `Grow four or more at once, ${times(need)}.`;
    if (kind === 'chain') return `Grow ${count(need)} steps with one press.`;
    return '';
}
/** "1 of 2, for a meteor" */
export const wishProgress = ({ have, need, gift }) => `${Math.min(have, need)} of ${need}, for ${GIFTS[gift].gives}`;

// ---- the name of a moon ----

export const ADJECTIVES = ['Quiet', 'Lopsided', 'Very Loud', 'Sleepy', 'Cozy', 'Slightly Crooked', 'Polite', 'Stubborn', 'Patient', 'Wobbly',
    'Proud', 'Shy', 'Cheerful', 'Curious', 'Unhurried', 'Crumpled', 'Hopeful', 'Dusty', 'Gentle', 'Humming',
    'Fairly Tall', 'Modest', 'Borrowed', 'Absent-Minded', 'Surprised', 'Thoughtful', 'Well-Fed', 'Ticklish', 'Homemade', 'Brave',
    'Soft-Spoken', 'Mostly Round', 'Unfinished', 'Dapper', 'Whispering', 'Late', 'Barefoot', 'Tidy', 'Secondhand', 'Almost Famous'];
const MOONS = { sun: 'Sunshine', rabbit: 'Rabbit', burrow: 'Rabbit', carrots: 'Carrot', town: 'Rabbit Town', rocket: 'Rocket' };

/** "Quiet Windmill Moon". The same seed always gives the same adjective, here and on the server. */
export function moonName(seed, best) {
    let h = (Math.floor(Number(seed) || 0) ^ 0x4D4F4F4E) >>> 0; // mixed well, so that seeds side by side get different words
    h = Math.imul(h ^ (h >>> 16), 0x21F0AAAD); h = Math.imul(h ^ (h >>> 15), 0x735A2D97); h = (h ^ (h >>> 15)) >>> 0;
    const thing = has(MOONS, best) ? MOONS[best] : has(THINGS, best) ? big(nameOf(best)) : 'Little';
    return `${ADJECTIVES[h % ADJECTIVES.length]} ${thing} Moon`;
}

// ---- the four shapes ----

export const SHAPES = {
    full: { label: 'Full moon', words: 'Round and roomy. A good moon to begin with.' },
    ring: { label: 'Ring', words: 'A moon with a hole in it. Nobody will say who did that.' },
    crescent: { label: 'Crescent', words: 'Half the moon is out tonight. Things get narrow.' },
    twins: { label: 'Twins', words: 'Two small moons that hold hands. All traffic goes through the middle.' },
};
export const MOON_KINDS = {
    own: { label: 'A moon of your own', words: 'A new one each time. Nobody else has grown it.' },
    tonight: { label: 'Tonight\'s moon', words: 'The same moon for everybody, until midnight in Denver. Your best try counts.' },
};

// ---- the tools, the settings and the sky ----

export const TOOLS = {
    hand: { label: 'In your hand' },
    next: { label: 'Next' },
    pocket: { label: 'Pocket', tip: 'Keep one thing for later. It costs no move.' },
    meteor: { label: 'Meteor', tip: GIFTS.meteor.does },
    rewind: { label: 'Rewind', tip: GIFTS.rewind.does },
    wish: { label: 'The moon wishes' },
};
export const SETTINGS = {
    title: 'Settings',
    sound: { label: 'Sound', tip: 'Quiet tones. A chain climbs a scale.' },
    calm: { label: 'Less movement', tip: 'Things appear without moving. Rabbits too, somehow.' },
    end: { label: 'End this night now', tip: 'What stands on the moon pays once more, and you get your name in the sky.' },
};
export const sunriseText = (left) => (left > 0 ? `Sunrise in ${num(left)} ${left === 1 ? 'move' : 'moves'}` : 'Sunrise');
/** "New: windmill", for one move, on the card of the hand. */
export const newText = (name) => `New: ${nameOf(name)}`;
/** What a screen reader says for a place: "Row 2, place 3, free. Would grow into a flower." */
export function spoken(at, what, hint = '') {
    const place = `Row ${Math.floor(at / 6) + 1}, place ${(at % 6) + 1}`;
    if (what) return `${place}, ${nameOf(what)}.`;
    return `${place}, free.${hint ? ` Would grow into a ${nameOf(hint)}.` : ''}`;
}

// ---- the place in the sky ----

/** "4th of 31 moons" */
export const placeText = (rank, of) => (of === 1 ? 'The first moon in the sky' : `${ordinal(rank)} of ${num(of)} moons`);
/** A few dry words about that place. */
export function placeLine(rank, of) {
    if (of <= 1) return 'The only moon so far. That makes it the best one.';
    if (rank === 1) return 'The highest moon of all. Please mind the airplanes.';
    if (rank <= 3) return 'So high up that it is a bit cold.';
    if (rank <= of / 4) return 'High up, with a very good view of the others.';
    if (rank <= of / 2) return 'A good place. People can see it without a telescope.';
    if (rank < of) return 'A calm corner of the sky. No traffic at all.';
    return 'Somebody has to hold up all the others.';
}
/** The next goal under the score: { mine: true, score } is the best of the player, { name, score } is the next moon in the sky. */
export function goalText(goal) {
    if (!goal) return 'No moon is above this one.';
    return goal.mine ? `Your best is ${num(goal.score)}` : `${goal.name} has ${num(goal.score)}`;
}

// ---- the end of a night ----

export const END = {
    sunrise: 'Sunrise.',
    full: 'The moon is full.',
    stopped: 'You called it a night.',
    grew: 'What you grew',
    stands: 'What still stands',
    total: 'Points',
    best: 'A new best.',
    notBest: 'Your best is {score}.',
    bestThing: 'The best thing on it',
    again: 'Grow another moon',
    sky: 'See it in the sky',
    tonight: 'Tonight\'s moon',
};
/** On the button for a new night, if a night is still running. */
export const LEAVE = { title: 'Leave this moon?', words: 'It is not finished. A new moon takes its place, and this one floats off.', yes: 'Start a new moon', no: 'Keep growing' };

export const SAVE = {
    saving: 'Your moon is on its way up.',
    saved: 'Your moon hangs in the sky.',
    failed: 'The sky did not answer, so your moon is not saved yet. It is safe here.',
    signedOut: 'You are signed out, so your moon is not saved yet. Sign in, then press Save again.',
    refused: 'The sky counted this night again and got another result. It was not saved. That should not happen, and it is not your fault.',
    again: 'Save again',
    taken: 'Somebody else has this very moon in the sky already. Yours was not saved.',
    nightGone: "That night's moon has closed. This one was not saved.",
    firstTaken: 'Your first night is in the sky already, and there is only one. This one was not saved.',
    earlier: 'An earlier moon stayed down.',
};

/** Lists with nothing in them, pages that wait, and pages that failed. */
export const EMPTY = {
    tonight: { title: 'No moons yet tonight', words: 'The sky is all yours.', button: 'Grow tonight\'s moon' },
    all: { title: 'The sky is empty', words: 'Very tidy, but a bit dark. Somebody should do something.', button: 'Grow the first moon' },
    mine: { title: 'None of these are yours yet', words: 'One night is enough to change that.', button: 'Grow a moon' },
    notes: { title: 'Nobody has written anything yet', words: 'The pen is on the table.' },
    charts: { title: 'Nothing to count yet', words: 'One finished night makes a dot. Two make a line.' },
    moon: { title: 'There is no moon at this address', words: 'It may have been a balloon.', button: 'Back to the sky' },
    loading: { title: 'Looking up', words: 'One moment. The sky is large.' },
    failed: { title: 'A cloud got in the way', words: 'The sky could not be read. Your moons are still up there.', button: 'Look again' },
};

export const GUEST_BOOK = {
    title: 'Guest book',
    label: 'Leave a note',
    hint: 'What would you say to the person who grew this?',
    button: 'Leave the note',
    thanks: 'Your note is in the book. The moon has read it twice.',
    failed: 'The note was not saved. It is still in the field, so press the button again.',
    blank: 'The note is empty. Even one word is fine.',
    limit: 'You have left 3 notes on this moon. That is all it takes from one visitor.',
    max: 200,
};
export const lettersLeft = (text) => { const n = GUEST_BOOK.max - String(text || '').length; return n >= 0 ? `${n} letters left` : `${-n} letters too many`; };
export const notesText = (n) => (n === 1 ? '1 note' : `${num(n)} notes`);

// ---- the almanac: 13 things to find ----

/** title, how to get it, and one sentence that is of no use at all. */
export const ALMANAC = {
    sprout: { title: 'Sprout', how: 'It comes to your hand by itself.', funny: 'It thinks the moon was built for it. Nobody has the heart to say anything.' },
    flower: { title: 'Flower', how: '3 sprouts that touch.', funny: 'It opens at night. It has not been given another choice.' },
    bush: { title: 'Bush', how: '3 flowers that touch.', funny: 'Three flowers that agreed to share one coat.' },
    tree: { title: 'Tree', how: '3 bushes that touch.', funny: 'It has excellent posture. There is very little gravity to argue with.' },
    treehouse: { title: 'Treehouse', how: '3 trees that touch.', funny: 'There is a sign on the door. It says: no meteors.' },
    windmill: { title: 'Windmill', how: '3 treehouses that touch.', funny: 'There is no wind on the moon. The windmill has been told, twice.' },
    lighthouse: { title: 'Lighthouse', how: '3 windmills that touch.', funny: 'In all these years it has not lost one ship. It is quite smug about that.' },
    sun: { title: 'Little sun', how: '3 lighthouses that touch.', funny: 'It rises when it likes and goes to bed at eight.' },
    burrow: { title: 'Burrow', how: 'A rabbit with no free place beside it.', funny: 'One bedroom, no window, and a very small sign: do not disturb.' },
    carrots: { title: 'Carrot farm', how: '3 burrows that touch.', funny: 'The rabbits say they grow the carrots for other people. There are no other people.' },
    town: { title: 'Rabbit town', how: '3 carrot farms that touch.', funny: 'It has one shop. It sells carrots. The queue is wonderful.' },
    rocket: { title: 'Rabbit rocket', how: '3 rabbit towns that touch.', funny: 'The safety talk is one word long, and the word is "hop".' },
    moonbeam: { title: 'Moonbeam', how: 'Put a moonbeam on the moon.', funny: 'It can be anything it wants. Mostly it wants to be like its neighbors.' },
};
/** The order on the page: the plants, the rabbits, the moonbeam. */
export const TO_FIND = Object.keys(ALMANAC);
export const ALMANAC_PAGE = {
    title: 'Almanac',
    plants: 'Things that grow',
    rabbits: 'Things that rabbits do',
    hidden: { title: '?', words: 'Not found yet. I could tell you, but then I would have to hide something else.' },
    all: 'You found everything. I have nothing left to hide.',
};
export const foundText = (n) => `${n} of ${TO_FIND.length} found.`;
/** "You have grown 12 of them." A moonbeam is not grown, and a burrow is dug. */
export function grownText(name, n) {
    if (name === 'moonbeam') return n === 1 ? 'You have caught 1.' : `You have caught ${num(n)}.`;
    if (name === 'burrow') return n === 1 ? '1 rabbit has gone to bed on your moons.' : `${num(n)} rabbits have gone to bed on your moons.`;
    return `You have grown ${num(n)}${n === 1 ? '' : ' of them'}.`;
}
