# One Small Moon: the design contract

A calm, funny, one-more-try puzzle game, native in UI Builder, on the developer instance (now-sdk alias `pdi`, always written out as `-a pdi`).

**The game in one line:** grow a garden on a small grey moon before sunrise. Put one thing on the moon with each click. Three alike that touch become something better.

## 0. The promises (each one is a test)

1. **The board is the first screen.** No lobby, no menu, no rules, no start button. The address opens the moon with a sprout in your hand.
2. **One click teaches the game.** On a first night one place glows. A press there starts a chain: sprout, flower, bush, tree. The player sees the whole idea in two seconds.
3. **The board tells you what a click will do.** A place where the thing in your hand would grow glows and shows a small picture of what comes. A pointer over a free place shows your thing there.
4. **One line of words at a time.** A new thing is explained in one short sentence at the moment it first appears, never before.
5. **Every press answers within 50 ms**, with movement and a tone. The next press never waits for an animation.
6. **Nothing is lost.** Leave at any time. The moon is there when you come back, on any computer.
7. **It always ends well.** Sunrise, a count, a name for your moon, a place in the sky, and one loud button: Grow another moon.
8. Nobody gets hurt. Rabbits sleep.

The wish that led here: it should be clear how to start, it should be as fun and as easy to pick up as it can be, and it should use as many native UI Builder features as possible.

## 1. Rules (src/engine/moon.js is the truth; do not change its numbers without the bots)

- The moon has places in a grid of 6 by 6. The shape `full` has 32. A night has 150 moves.
- The hand holds one thing. A press on a free place puts it there. Three or more alike that touch (left, right, up, down) become one of the next thing, on the place that was pressed. This can go on as a chain. Four or more pay double. The second growth of a chain pays 2 times, the third 3 times.
- Plants: sprout, flower, bush, tree, treehouse, windmill, lighthouse, little sun.
- A **rabbit** sits on a place and hops to a free neighbor place after every move. A rabbit with no way out goes to sleep and is a **burrow**. Three burrows become a carrot farm, then a rabbit town, then a rabbit rocket.
- A **moonbeam** becomes whatever grows best where it lands. With nothing to match it copies its best neighbor.
- **Pocket:** keep one thing for later, or change it with the hand. It costs no move.
- **Meteor:** takes one thing off the moon. A rabbit only gets a fright and hides in its burrow. **Rewind:** takes back the last move. A night starts with 1 meteor and 3 rewinds.
- **The moon wishes** for one thing at a time ("Grow 2 bushes"). Each wish gives a meteor or a rewind.
- The night ends at sunrise (150 moves), or when the moon is full and no help is left. Then each thing on the moon pays its points once more.
- Shapes `ring`, `crescent`, `twins` are tighter and harder. **Tonight's moon** is one seed and one shape for everybody, new at midnight in Denver, and may be played as often as one likes; the best try counts.
- The server plays the moves of each finished night again with the same engine and takes its own score. A sent score is ignored.

Bots (200 nights, full): random presses 3,800 points; a beginner 11,200, a treehouse; one move ahead 22,800, top tenth 70,000 with a lighthouse; a little sun in 4 of 100.

Engine use: `const E = moonEngine(); let night = E.begin({ seed, shape, first }); const done = E.play(night, move)` gives `{ night, story }` or `null`. `E.hint(night, place)` gives the name of what would grow, or `''`. `E.again({ seed, shape, first, moves })` gives the finished night or `null`. `night.cells` has 36 entries: `null` no ground, `''` free, or a name. Moves: `'0'..'z'` a place, `'M' + place`, `'P'`, `'U'`, `'F'`. `story` entries: `put {at, what, points}`, `beam {at, what}` (before put), `grow {at, from[], what, next, points, size, chain}`, `hop {at, from}`, `sleep {at, points}`, `meteor {at, what}`, `pocket`, `back`, `wish {gift, wish}`, `over {why, tally}`. `night.wish` = `{ kind: grow|asleep|four|chain, what, need, have, gift }`.

## 2. Look

The dark side of the author's own design style, everywhere: ground `#111111` (the night sky is `#000000` or `#111111`), ink `#EDEDED`, muted `#9A9A9A`, surface `#1E1E1E`, 1 px rules, radius 0, no soft shadows, no gradients, Source Sans 3, sizes 12, 14, 16, 20, 28 only, regular and bold only. Links are underlined. One primary button per screen: light ground, black words.

- **The world is a bitmap picture**, like the Star's screen: pixel art on a grid, sharp edges (`shape-rendering="crispEdges"`). The moon is a big round disc in grays with ordered dither and a few craters. The sky is black with a few still stars.
- **Color is life.** The empty moon has only grays. Plants and houses bring color. The full palette of the pictures: `#000000 #111111 #1E1E1E #4A4A4A #5C5C5C #9A9A9A #B0B0B0 #EDEDED #FFFFFF`, greens `#1F6B3A #5CC98A`, blues `#1D44B8 #7FA0FF`, violets `#7A2FA8 #C9A0F0`, reds `#B3261E #FF6B5E`, and one warm light `#FFD75E` for lit windows, the moonbeam and the little sun. No other color.
- Every thing must be known by its outline alone, at 40 px, on the gray moon. Size tells worth: a sprout is small, a lighthouse fills its place and is a little taller.
- Rabbits are white, with long ears, and clearly funny.
- Motion only follows a press. Everything stands still otherwise. With `prefers-reduced-motion: reduce` things appear with no movement.

## 3. The play page (route `play`, the landing page)

Wide (1456 x 830 with the header of the platform): the moon in the middle left, about 620 px, never scrolled; to the right one column of about 320 px. Phone (390 px): the hand above the moon, the rest below.

Over the moon: **the line** (20 px, one sentence). It coaches, or tells what just happened ("A windmill! It took 243 sprouts.").
In the sky beside the moon: a small **Earth** that climbs with the night, and in words "Sunrise in 112 moves". In the last 20 moves the sky turns from black to dark blue in flat steps.

Right column, top to bottom, nothing else:
1. **In your hand**: the picture, large, its name, and what it wants ("3 bushes grow into a tree"). Beside it, small: **Next**.
2. **Pocket** (a button that shows its thing), **Meteor (1)**, **Rewind (3)**. A tool with no use left is disabled. Meteor waits for a press on a thing; the line says "Press the thing to remove", and a second press on Meteor stops it.
3. **The moon wishes**: one sentence, a progress bar, its gift.
4. **Score**, large. Under it the next goal: the best of the player, or the next name in the sky ("Abel's Quiet Windmill Moon has 12,300").
5. Small links: `Change moon`, `Settings` (popovers).

Things that appear only when they have a use (the first night starts nearly empty): the pocket after move 4, the wish after move 6, meteor and rewind after move 10 or when the moon is almost full, score line after the first growth, `Change moon` after the first finished night. Nothing else moves when they appear: their place is kept.

Coaching lines on a first night, each once: at the start "Press the glowing place."; after the chain "Three alike grow into something better. That was a chain."; then "Put sprouts side by side. Three of them grow."; first pocket, first rabbit ("A rabbit. It hops after every move. Shut it in and it goes to sleep."), first burrow, first moonbeam, first wish, first nearly full moon ("Not much room left. A meteor clears one place."), 20 moves before sunrise.

The order of a move on screen: the thing drops in (0 ms); each growth step 260 ms after the one before: the others slide into the pressed place, the new thing pops, its points rise ("+300", "+900 chain x3"); rabbits hop at the same time as the first step; a burrow shows "z z". A first discovery of a thing ever: the platform part Animation plays a small burst and the hand card says "New: windmill" for one move. A new press during a movement is taken at once; the page shows the end of the old one and starts the new one.

**The end.** The right column becomes the result: "Sunrise." or "The moon is full.", the name of the moon, the points counted up in two steps (what you grew, then what stands), the place ("4th of 31 moons"), a new best, the best thing. Button **Grow another moon** (primary), links `See it in the sky`, `Tonight's moon`. The night saves itself; a failed save says so and has `Save again`.
The name of a moon: an adjective from the seed, the best thing, "Moon": "Quiet Windmill Moon", "Lopsided Treehouse Moon", "Very Loud Rabbit Moon". 40 friendly adjectives.

Keyboard: each place is a button with a spoken name ("Row 2, place 3, free. Would grow into a flower."). Tab reaches all. Sound: on, with a switch; quiet tones that go up with the line of growth, a chain climbs a scale.

## 4. The other pages (small, good, and never in the way)

The header of the platform holds three links: **Play**, **Almanac**, **Night sky**.

- **Almanac** (`almanac`): the things found so far. The family tree of plants and of rabbits; a thing not found yet is a dark outline with "?". A press shows the thing large, what it takes, when you first grew it, how many you have grown, and one funny sentence. "9 of 13 found."
- **Night sky** (`sky`): the finished moons of everybody as small round pictures in a black sky, each with its name, its grower, its points. Tabs: Tonight, All time, Mine. New ones appear by themselves. Numbers and charts of the player under Mine: nights over time, things grown, a calendar of nights.
- **A moon** (`moon/{sys_id}`): the finished moon, large. **Watch it grow** plays the night again move by move, with play, pause, a slider for the place in the night. Notes from visitors (a guest book), with one field to leave a note.

These pages are where many native parts belong: Tabs, Node map or Content tree, Cards, Carousel, Avatar, Badge, Pill, Highlighted value, Progress bar, Dial, Donut, Column and Line charts, Calendar or Heatmap, Timeline, List, Pagination, Filter, Popover, Modal, Alert, Tooltip, Accordion, Stepper, Star rating or Feedback, Empty state, Loader or Skeleton, Contact card, Nested comments. **Use as many native parts as make a page better or more fun. Never add one that makes a page harder to understand.** Everything on every page is a native part of the platform: no custom component, no iframe, no UI Page.

## 5. Build

- Scope `x_906694_smallmoon`, name "One Small Moon", address `/x/906694/small-moon/`. Fluent SDK 4.14.3.
- What UI Builder can do and how: the prompt, the monograph and the tools of [ui-builder-transpiler](https://github.com/talbert/ui-builder-transpiler). When a component property is not known, look it up there, then on the instance with a read (`npx now-sdk query ... -a pdi`).
- Portal App Shell with an own dark theme (`parent_app` empty). No workspace tabs.
- Every sys_id is made from its name: `md5(scope + table + name)`. No id list by hand.
- `src/engine/moon.js` is one function. The build puts it into the client script include `moon_engine` and the server uses the same file.
- Client scripts: always the function form of `api.setState`; `api.state` is old inside a timer.
- The page state: `night` (engine state), `view` (all that the page shows), `settings`, `mode` (`play`, `meteor`, `over`), `save`. One pure function `moonView(night, story, more)` makes the view, so node tests and the local preview can run it.
- Role `x_906694_smallmoon.player` with the route ACL `x.906694.small-moon.*`.

Table `x_906694_smallmoon_moon` (one finished night): number (MOON prefix), name, grower (sys_user), seed, shape, first (true/false), night_key (`2026-12-24` for tonight's moon, or empty), moves (4000), score, turns, best_thing, ended (sunrise, full), cells (36 entries as JSON), grown (JSON), engine_version, claim (unique: seed, hash of the replayed result), once (unique: the claim, or one per player for first nights). Only the server writes it.
Table `x_906694_smallmoon_note`: number, moon (reference), author, text (200), slot (unique). A player adds notes under the own name, at most 3 on one moon.
API `/api/x_906694_smallmoon/moon/`: `POST moons` {seed, shape, first, moves, night_key} gives {sys_id, number, name, score, rank, of, is_best, next}; `GET tonight` gives {key, seed, shape, name, best[], mine}; `GET me` gives {nights, best, found{thing: {count, first}}, goal}; `GET animations/{name}`.
The running night and the settings: user preferences `x_906694_smallmoon.night` and `x_906694_smallmoon.settings`, through the stock preference brokers.

## 6. Words

Plain English, short, warm, dry humor. No exclamation marks in a row, no emoji, no long dashes, no puns on real people. The voice is a calm moon keeper.
