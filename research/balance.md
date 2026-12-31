# Balance: what was measured, what was changed, and why

All numbers come from `node scripts/bots.mjs score|recipes|five|choice|luck|rabbits [shape] [nights]`. They are bots, not people.
"Points" are the lowest tenth / the middle / the highest tenth. The **beginner** presses what glows, or mostly beside its like. The **learner** thinks in half of the moves. The **thinker** looks one move ahead with all tools. **Two ahead** looks two moves ahead (30 nights only).

## The game now (full moon, 200 nights)

| Player | Points | Sunrise | Finds |
| --- | --- | --- | --- |
| random | 2,300 / 3,900 / 6,100 | 0% | tree 72% |
| beginner | 7,400 / 11,900 / 15,900 | 25% | treehouse 70%, town 15% |
| learner | 12,100 / 21,700 / 31,800 | 45% | windmill 55%, lighthouse 4% |
| thinker | 26,000 / 39,500 / 77,400 | 71% | windmill 95%, lighthouse 41%, sun 3% |
| two ahead | 33,800 / 65,500 / 240,700 | 90% | lighthouse 63%, sun 17%, rocket 17% |

## What was changed

1. **Things come from a bag of 40**, spread evenly (25 sprouts, 6 flowers, 1 bush or tree, 6 rabbits, 2 moonbeams). Before, each draw was free chance. The seed alone made 52% of the spread in points; now 12%. The thinker's range was 12,400 to 240,600 and is now 26,000 to 77,400. A bad night is now mostly the player's own.
2. **Small moons have short nights:** ring 110, crescent 90, twins 90 moves. With 150 moves nobody ever saw a sunrise there (0 or 1 of 100 nights). Now the thinker does in 41 to 51%, a beginner in 13 to 19%. They stay harder than the full moon.
3. **The first night has 110 moves.** A beginner sees the sunrise in about 84% of first nights, not 21%, and still finds a treehouse in 80%.
4. **Wishes ask for less at the start** (1 tree, 1 sleeping rabbit, 1 four at once, 1 treehouse). A beginner got them at moves 11, 61, 85; now at 13, 30, 59, 73. They come in pairs of like weight and the seed says which of a pair is first, so nights differ. A first night has the fixed order.
5. **Rewind goes back up to three moves**, not one, and takes back a put or a meteor. A press on the pocket is not a step of its own.

## Faults that were found and fixed (each has a test)

- A first night on another shape put things where there is no ground.
- Moves such as `Px`, `Mab` or an empty text were played, and the night could then not be played again.
- The story of a put said points that the score did not get (only a sprout pays when it is put down).
- A rabbit shut in by a meteor stayed awake until the next move.
- A full moon could end while a gift had just come that could save it. The gift is now a meteor when a rewind could not help.
- Pocket presses made the text of a night longer without end. Three in a row are now stored as one.
- The hint did not show that a rabbit put in a closed place makes the third burrow.

## Answers

- **One boring best way?** None was found. Filling from a corner, from the edge or as a snake gives 14,000 to 17,000, also with the moonbeam always beside the best thing. The thinker has 39,500.
- **Tools:** without the pocket 33,600, without the meteor 32,400. Both are worth learning, neither is a must.
- **Moonbeams** are the way to the great things: with none that copy, no thinker made a lighthouse (100 nights). With 3 in a bag the sun came in 38% of nights, too common. So 2.
- **Dead stretches:** the longest wait for a growth in a night is 8 to 11 moves in the middle, 16 for an unlucky beginner. More than one good place exists in 72 to 91% of the thinker's moves, in every tenth of the night.
- **150 moves:** right for the full moon. With 120 the thinker's lighthouse falls from 39% to 25%. With 180 the beginner gains nothing and fills the moon in 95% of nights.
- **First five nights** (a beginner who learns a little each night): 7.8 of 13 things on night 1, then 8.5, 9.0, 9.6, 9.9. Night 1 brings all up to the treehouse and carrots, nights 2 to 5 the windmill and the town. The lighthouse, the rocket and the sun stay for later.
- **Bad luck:** 1% of nights end before two thirds of their length.
- **Rabbits:** 1 awake in the middle, 3 in a crowded tenth, 9 at most. A hop took the best place of the next thing in 0.6% of moves. That is what a rewind is for, but the same move gives the same hop: press another place.

## Not settled

- Points on small moons are about a quarter to a third of those on the full moon. A list "All time" over all shapes will show almost only full moons. Compare by shape, or say the shape.
- No person has played these numbers yet. The beginner bot is a guess at a person.
