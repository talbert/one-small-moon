# One Small Moon

A calm, funny puzzle game about a small grey moon where things grow, built as native ServiceNow UI Builder pages.

[![A little sun in a nightcap, asleep between bushes, flowers and carrots on a pixel moon](docs/play.png)](docs/attract.mp4)

The picture opens the attract video (20 seconds, with sound).

Put one thing on the moon with each press. Three alike that touch become something better: sprouts, a flower, a bush, a tree, and on up to a little sun. Rabbits hop about until they have nowhere to go, and then they sleep. At sunrise your moon gets a name and a place in the sky.

## Play

- Press the glowing place. The game teaches itself from there.
- **Pocket** keeps one thing for later. **Meteor** takes one thing away. **Rewind** takes back a move.
- **Tonight's moon** is the same for everybody, and new at midnight in Denver.
- Nothing is on a clock, and nobody gets hurt.

**Try it with no instance:** download the project and open `docs/preview.html` in a browser. It is the play page in one file, with the same rules, pictures and sounds. The other pages and the saves need an instance.

## How it is built

Four UI Builder pages (Play, Almanac, Night sky and one moon) on the Portal App Shell, made only from the platform's own parts. There are no custom components, no iframe and no UI Page. The rules are plain JavaScript. The server plays the moves of each finished night again with the same rules and takes its own score.

| Part | Where |
|---|---|
| Rules of the game | `src/engine` |
| What the screen shows, words, pictures, sounds | `src/view`, `src/words`, `src/art`, `src/sound` |
| Pages, as sources | `src/native` |
| Server code, tables and access rules | `src/server`, `src/fluent` |
| Design contract, build notes | `DESIGN.md`, `docs/BUILD.md` |
| How the numbers were balanced | `research/balance.md` |
| The attract video, made again by one command | `scripts/film.mjs` |

## Test

Node 22 or newer.

```sh
npm install
npm test
```

## Install on your own instance

Use a developer instance, not production. This takes some work, because the scope `x_906694_smallmoon` holds the company code of the author's instance. Your instance has another code (the system property `glide.appcreator.company.code`), so you must first replace `906694` in the whole project. There is no script for that, and nobody has tried it yet.

After that, [docs/BUILD.md](docs/BUILD.md) has the commands. The build also needs Python 3 and the tools of [ui-builder-transpiler](https://github.com/talbert/ui-builder-transpiler), cloned beside this project. Players need the role `x_<your code>_smallmoon.player`.

## Not tested, and known faults

- Not tested: a player without admin rights, a screen reader, browsers other than Chrome, and an install on any instance but the author's.
- On a phone the header is too wide, so the page slides sideways.

## License

- **Code:** [MIT License](LICENSE).
- **Everything else:** [Creative Commons Attribution-ShareAlike 4.0 International](LICENSE-CC-BY-SA-4.0.txt) (CC BY-SA 4.0). That is the pictures, the words and the sounds of the game, the video and the documents, also where they are kept inside code files such as `src/art` and `src/words`. Credit: "One Small Moon by Craig Talbert".
- **Fonts:** Source Sans 3 by Adobe, under the [SIL Open Font License](src/native/assets/fonts/LICENSE.md). This also covers the copies inside `docs/preview.html` and the theme files.
- The platform and its parts are ServiceNow's and are not in this repository.

Read [Use at your own risk](DISCLAIMER.md) before you install anything. This is a personal project. It is not affiliated with ServiceNow. An AI model wrote much of it with the author.
