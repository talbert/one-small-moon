// The pictures of the things, 32 x 32 pixels each. All stand with their feet on row 28, the light comes from the upper left,
// and one dark line goes around. Letters are colors, see COLORS in pixels.js.
import { canvas } from './pixels.js';

export const GRID = 32;
const pic = () => canvas(GRID);

/** Leafy balls: dark below, light on the side of the sun. */
const leaves = (p, balls) => {
    balls.forEach(([x, y, r]) => p.oval(x, y, r, r, 'g'));
    balls.forEach(([x, y, r]) => p.oval(x - r * 0.18, y - r * 0.22, r * 0.72, r * 0.68, 'G', 'g'));
    return p;
};
/** Small marks of one color, each two or three pixels. */
const marks = (p, c, list) => { list.forEach(([x, y, w = 2]) => p.rect(x, y, w, 1, c)); return p; };
/** Rabbit ears, the sign of everything that rabbits build. The right one hangs. */
const EARS = `
..77...........
.7777...777....
.7R77..777777..
.7R77..7RR777..
.7R77..7R7.77..
.7R76..7R7.7...`;
const SMALL_EARS = `
.7...7.
77..77.
7R..R7.
7R..R7.`;
/** The two leaves of a sprout. */
const LEAF_PAIR = `
..GGG.........
.GGGGG...GGG..
.GGGGgg.GGGGG.
.GGGggg.GGGGgg
..Gggg.GGGggg.
...ggg.GGggg..`;
const Z = `
77777
...7.
..7..
.7...
77777`;
const SMALL_Z = `
7777
..7.
.7..
7777`;

export const DRAW = {
    sprout: () => pic()
        .text(10, 27, '...333333...').text(10, 28, '.3333333333.')
        .text(9, 15, `
..GGG.........
.GGGGG...GGG..
.GGGGgg.GGGGG.
.GGGggg.GGGGgg
..Gggg.GGGggg.
...ggg.GGggg..
......Ggg.....
......Gg......
......Gg......
......Gg......
......Gg......
......Gg......`).outline(),

    flower: () => {
        const p = pic().text(9, 20, `
......Gg......
......Gg......
GGG...Gg..GGg.
GGGGg.Gg.GGGgg
.GGGggGgGGGgg.
..gggGGgggg...
......Gg......
......Gg......
......Gg......`);
        [[16, 9.6], [20.6, 12.8], [18.9, 17.6], [13.1, 17.6], [11.4, 12.8]].forEach(([x, y]) => p.oval(x, y, 3.3, 3.3, 'r').oval(x - 0.6, y - 0.6, 2.5, 2.5, 'R'));
        return p.oval(16, 14, 2.6, 2.6, '6').oval(15.7, 13.7, 2, 2, '8').outline();
    },

    bush: () => {
        const p = leaves(pic(), [[9, 23.5, 5.7], [23, 23.5, 5.7], [16, 19, 7], [16, 25, 5]]).rect(0, 29, 32, 3, '.');
        marks(p, 'g', [[11, 20, 3], [16, 22, 3], [26, 24]]);
        [[8, 21], [14, 16], [19, 18], [13, 22], [18, 24], [24, 21], [22, 26], [8, 26]].forEach(([x, y]) => p.rect(x, y, 2, 2, 'V').set(x + 1, y + 1, 'v'));
        return p.outline();
    },

    tree: () => {
        const p = pic().text(11, 21, `
..777766..
..773766..
..777766..
..777736..
..773766..
.77777766.
7777677766
7776..7766`);
        leaves(p, [[9, 15, 5.6], [23, 15, 5.6], [16, 9.5, 6.9], [16, 17.5, 5]]);
        marks(p, 'g', [[6, 13], [13, 12, 3], [9, 18, 3], [21, 14], [15, 6], [17, 19], [25, 18, 1]]);
        [[9, 14], [17, 9], [23, 16], [15, 16]].forEach(([x, y]) => p.rect(x, y, 2, 2, 'R').set(x + 1, y + 1, 'r'));
        return p.outline();
    },

    treehouse: () => {
        const p = pic().text(10, 21, `
..777766....
..773766....
..777766....
..777766....
..773766....
..777766....
.77777766...
7777677766..`);
        leaves(p, [[6.5, 13, 5.6], [25.5, 13, 5.6], [16, 7, 6.6]]);
        marks(p, 'g', [[4, 12], [25, 10], [13, 3]]);
        p.outline();
        const house = pic().text(6, 5, `
.........RR.........
........RRrr........
.......RRRRrr.......
......RRRRRRrr......
.....RRRRRRRRrr.....
....RRRRRRRRRRrr....
...RRRRRRRRRRRRrr...
...11111111111111...
....777777777766....
....7yy1yy77bb66....
....7yy1yy7bbbb6....
....711111 7bbbb6...
....7yy1yy7bb8b6....
....7yy1yy7bbbb6....
11111111111111111111
55555555555555555555`.replace(' ', '')).outline();
        p.stamp(house, 0, 0);
        const ladder = canvas(5, 8);
        ladder.each((x, y) => ladder.set(x, y, x === 0 || y % 3 === 1 ? '7' : x === 4 ? '6' : '1'));
        return p.stamp(pic().stamp(ladder, 21, 21).outline(), 0, 0);
    },

    windmill: () => {
        const p = pic().text(8, 14, `
..777777777766..
..777777777766..
..777777777766..
..777777777766..
..777777777766..
..777777777766..
.77777777777666.
.777bbbbbb77666.
.777bbbbbb77666.
.777bbbbbb77666.
7777bbbbbb777666
7777bbbbyb777666
7777bbbbbb777666
7777bbbbbb777666
7777bbbbbb777666`).outline();
        p.stamp(pic().oval(16, 12, 7, 7, 'b').rect(0, 15, 32, 17, '.').outline(), 0, 0);
        // Four sails, each a cloth on one side of a dark bar.
        const sails = pic();
        const [hx, hy] = [16, 13];
        const turns = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
        sails.each((x, y) => turns.forEach(([i, j]) => {
            const [dx, dy] = [x + 0.5 - hx, y + 0.5 - hy];
            const along = (dx * i + dy * j) / Math.SQRT2;
            const side = (dy * i - dx * j) / Math.SQRT2;
            if (along >= 5 && along <= 15.4 && side >= 0 && side <= 4.2) sails.set(x, y, '8');
        }));
        sails.outline();
        for (let t = 1; t < 5; t += 1) turns.forEach(([i, j]) => sails.rect(i > 0 ? hx + t - 1 : hx - t - 1, j > 0 ? hy + t - 1 : hy - t, 2, 1, '8'));
        return p.stamp(sails, 0, 0).rect(15, 12, 2, 2, 'y');
    },

    lighthouse: () => {
        const p = pic().text(9, 1, `
......RR......
.....RRrr.....
...RRRRrrrr...
..RRRRRRrrrr..
..1111111111..
...18yyyyy1...
...18yyyyy1...
...18yyyyy1...
...11111111...
.777777777766.
.717171717161.
.111111111111.
...77777666...
...77777666...
...RRRRRrrr...
..RRRRRRrrrr..
..RRRRRRrrrr..
..7771177666..
..7771177666..
..7777777666..
..RRRRRRrrrr..
.RRRRRRRrrrrr.
.RRRRRRRrrrrr.
.777773377666.
.777733337666.
77777333376666
77777333376666
77777333376666`).outline();
        // The light goes to both sides. It has no dark line: light has no edge.
        const beam = (x, from) => { for (let i = 0; i < 8; i += 1) { const far = Math.floor(i / 3); p.rect(from ? x + i : x - i, 6 - far, 1, 3 + far * 2, 'y'); } };
        beam(9, false); beam(22, true);
        return p;
    },

    sun: () => {
        const p = pic().text(2, 5, `
.............yy.............
.............yy.............
....yy......yyyy......yy....
....yyy.....yyyy.....yyy....
....yyyy............yyyy....
.....yyyy..........yyyy.....
......yy............yy......
............................
............................
............................
..yy....................yy..
yyyyy..................yyyyy
yyyyy..................yyyyy
..yy....................yy..
............................
............................
............................
......yy............yy......
.....yyyy..........yyyy.....
....yyyy............yyyy....
....yyy.....yyyy.....yyy....
....yy......yyyy......yy....
.............yy.............
.............yy.............`).outline();
        const face = pic().oval(16, 17, 9, 9, 'y').outline();
        p.stamp(face, 0, 0).text(8, 15, `
.1...1....1...1.
.1...1....1...1.
..111......111..
................
.RR..........RR.
.RR..1....1..RR.
......1111......`);
        // A nightcap. It is always nearly bedtime.
        const cap = pic().text(9, 2, `
......BBBBb.........
....BBBBBBBbb.......
...BBBBBBBBBbbb.....
..BBBBBBBBBBbbbbb...
..BBBBBBBBBB.bbbbb..
.BBBBBBBBBBB...bbb88
.BBBBBBBBBBB...88888
88888888888886.88886
888888888888666.886.`).outline();
        return p.stamp(cap, 0, 0);
    },

    rabbit: () => pic().text(7, 3, `
..77..............
.7777...77777.....
.7RR7..77777777...
.7RR7..777777777..
.7RR7..7RR7.7777..
.7RR7..7RR7..777..
.7RR7..7RR7...7...
.7RR77777RR6......
..77777777777776..
.7777777777777776.
777117777777117766
777187777777187766
777117777777117766
7RR7777RRR7777RR66
7RR77771117777RR66
.7777177177177766.
..77771111177766..
...7771818177766..
...7771818177766..
....77711177766...
..77777777777766..
..77767777776776..
..77776777767776..
.7777777777777766.
.7777767777677766.
..777777..7777766.`).outline(),

    rabbit_hop: () => {
        const p = pic();
        p.oval(8, 18, 2.6, 2.6, '8');
        p.oval(14, 17, 7.5, 4.6, '7').oval(11, 19, 5, 4.6, '7');
        p.text(1, 20, `
.....777777
...7777777.
.7777777...
77777......
.777.......`);
        p.text(18, 18, `
777777....
.7777777..
...777777.
.....77777
......777.`);
        p.oval(23, 12.5, 4.8, 4.3, '7');
        p.text(8, 3, `
.77777.......
777777777....
.77RRRR7777..
...777RRR777.
.....77777777
..777777.7777
.77RRRRR77777
..77777777777`);
        p.set(24, 11, '1'); p.set(25, 11, '1'); p.set(24, 12, '1'); p.set(25, 12, '1');
        p.rect(25, 15, 2, 1, '1').rect(25, 16, 2, 2, '8'); p.set(27, 13, 'R'); p.set(22, 14, 'R'); p.set(21, 14, 'R');
        marks(p, '6', [[9, 23, 4], [13, 21, 5], [19, 19, 1]]);
        p.outline();
        return p.rect(9, 28, 14, 1, '4');
    },

    rabbit_sleep: () => {
        const p = pic();
        // The round back, then the head on its paws with both ears flat on the ground.
        p.oval(26, 22, 3, 3, '8').oval(18, 21, 9.5, 8, '7').rect(0, 29, 32, 3, '.');
        marks(p, '6', [[25, 17, 1], [26, 18, 1], [24, 27, 3], [22, 28, 4]]);
        p.outline();
        p.stamp(pic().text(11, 13, `
.....777777777..
..77777RRRRR777.
777RRRRRR777777.
77777777777777..
7777777777......`).outline(), 0, 0);
        const head = pic().text(1, 18, `
......77777777......
....777777777777....
...77777777777777...
..7777777777777776..
.77711777777711777..
.77177177777177177..
.77777777RR7777777..
.7RR777777777777RR6.
.7RR777771177777RR6.
.77777777777777766..
..7777777777777666..`).outline();
        p.stamp(head, 0, 0);
        return p.stamp(pic().text(25, 7, Z).text(20, 2, SMALL_Z).outline(), 0, 0);
    },

    burrow: () => {
        const p = pic().text(5, 5, EARS).text(6, 11, '777777777').outline();
        const hill = pic();
        hill.oval(16, 27, 14.4, 15.5, 'g').oval(13, 25, 11, 12.6, 'G', 'g').rect(0, 29, 32, 3, '.');
        marks(hill, 'g', [[6, 20], [9, 15], [5, 25]]);
        marks(hill, 'G', [[24, 18], [26, 23]]);
        hill.oval(16, 23, 7.6, 7.6, '1').oval(16, 23, 6.7, 6.7, '7').oval(16, 23, 5.6, 5.6, '1').oval(16, 23, 4.9, 4.9, 'R').rect(13, 17, 1, 12, 'r').rect(16, 17, 1, 12, 'r').rect(19, 20, 2, 7, 'r').rect(17, 23, 2, 2, 'y').oval(16, 23, 5.6, 5.6, '1', 'g').rect(0, 29, 32, 3, '.');
        hill.outline();
        p.stamp(hill, 0, 0);
        return p.stamp(pic().text(25, 7, Z).text(20, 2, SMALL_Z).outline(), 0, 0);
    },

    carrots: () => {
        const p = pic();
        const one = `
..G..G..
G.GG.Gg.
GGgG.Ggg
.GGgGGg.
..GGGg..
.RRRRrr.
RRRRRRrr
R8RRRRrr
R8RRrrrr
RRRRRRrr
.rrRRRr.
.RRRRrr.
.RRRrrr.
..RRRr..
..RRRr..
..RRRr..`;
        p.stamp(pic().text(12, 6, one).text(14, 21, 'RRRr').text(14, 22, 'RRRr').text(14, 23, 'RRRr').outline(), 0, 0);
        p.stamp(pic().text(2, 11, one).outline(), 0, 0);
        p.stamp(pic().text(22, 11, one).outline(), 0, 0);
        const bed = pic().text(1, 24, `
...4444....44444444....4444...
.4444444444444444444444444444.
444444444444444444444444444443
433333333333333333333333333333
.3333333333333333333333333333.`);
        marks(bed, '5', [[4, 25, 3], [14, 25, 4], [25, 25, 2]]);
        return p.stamp(bed.outline(), 0, 0);
    },

    town: () => {
        const house = (w, h, roof, wall, light) => {
            const c = canvas(32);
            const top = Math.ceil(w / 2);
            for (let i = 0; i < top; i += 1) c.rect(top - 1 - i, i, 2 + 2 * i - (w % 2), 1, roof[0]).rect(top, i, i + 1 - (w % 2), 1, roof[1]);
            c.rect(0, top, w, 1, '1').rect(1, top + 1, w - 2, h, wall[0]).rect(w - 3, top + 1, 2, h, wall[1]);
            light.forEach(([x, y, a, b, col]) => c.rect(x, top + 1 + y, a, b, col));
            return c;
        };
        const p = pic();
        const put = (c, x, y, ears, ex, ey) => p.stamp(pic().text(ex, ey, ears).stamp(c, x, y).outline(), 0, 0);
        put(house(12, 9, 'Vv', '76', [[2, 2, 2, 2, 'y'], [5, 4, 3, 5, 'b']]), 1, 13, SMALL_EARS, 4, 10);
        put(house(12, 7, 'Bb', '76', [[7, 1, 2, 2, 'y'], [3, 3, 3, 4, 'v']]), 19, 15, SMALL_EARS, 22, 12);
        put(house(14, 14, 'Rr', '76', [[3, 2, 3, 3, 'y'], [8, 2, 3, 3, 'y'], [3, 7, 3, 3, 'y'], [8, 8, 3, 6, 'g']]), 9, 7, SMALL_EARS, 13, 3);
        return p;
    },

    rocket: () => pic().text(9, 0, EARS).text(5, 6, `
......7777777777......
.....777777777776.....
....77777777777766....
....77117777711766....
....77117777711766....
....7777777RR77766....
....RR7177177176RR....
....77771111177766....
....VVVV18181vvvvv....
...7777771117777666...
...7777788887777666...
...777788BBbb777666...
...77778BBbbb777666...
..R77778Bbbbb777666r..
.RR777777bbb7777666rr.
RRR7777777777777666rrr
RRR.77777777777766.rrr
RRR..777777777766..rrr
RR....4444444444....rr
RR....yyy88yyyyy....rr
R.....RyyyyyyyyR.....r
.......RyyyyyyR.......
........RRyyRR........`).outline(),

    moonbeam: () => {
        const p = pic();
        const star = (cx, cy, r) => p.each((x, y) => {
            const [a, b] = [Math.abs(x + 0.5 - cx), Math.abs(y + 0.5 - cy)];
            if (Math.sqrt(a) + Math.sqrt(b) <= Math.sqrt(r) + 0.25) p.set(x, y, a + b < r * 0.36 ? '8' : 'y');
        });
        star(14, 17, 14); star(26, 6, 4.4); star(26, 26, 3.4);
        return p.outline();
    },

    meteor: () => {
        const p = pic();
        // The tail, then the stone.
        p.text(8, 2, `
.................r....
..............r.rr....
............rrrRr..r..
...........rrRRr..rr..
..........rrRRRrrrrr..
.........rrRRyRRRrr...
........rrRRyyRRRr....
.......rrRRyyyyRRrrr..
......rrRRyyyyyRRRrr..
.....rrRRyyyyyRRRrr...
....rrRRyyyyyyRRrr....
....rRRyyyyyyRRrr.....
....rRRyyyyyyRRr......
....rrRRyyyyRRrr......
.....rrRRRRRRrr.......`).outline();
        const stone = pic().oval(11.5, 20.5, 8.4, 8.4, '4').oval(10.5, 19.5, 7.2, 7.2, '5').oval(8.5, 17, 3.6, 3, '6');
        [[8, 20, 2, 1.6], [14.5, 17.5, 1.7, 1.4], [13, 24, 2.3, 1.6]].forEach(([x, y, a, b]) => stone.oval(x, y + 0.7, a, b, '6').oval(x, y, a, b, '3'));
        return p.stamp(stone.outline(), 0, 0);
    },

    rewind: () => {
        const p = pic();
        p.each((x, y) => {
            const [a, b] = [x + 0.5 - 17, y + 0.5 - 18];
            const r = Math.hypot(a, b);
            const turn = Math.atan2(b, a) * 180 / Math.PI; // -90 is up, 180 is left
            if (r < 11 && r > 6.6 && turn > -110 && turn < 155) p.set(x, y, r > 9.4 && turn > -50 && turn < 130 ? 'b' : 'B');
            // The head points to the left.
            const half = (x - 1) * 0.72;
            if (x > 1 && x < 13 && Math.abs(y + 0.5 - 9.5) < half) p.set(x, y, y + 0.5 - 9.5 > half - 2 ? 'b' : 'B');
        });
        return p.outline();
    },

    pocket: () => {
        const p = pic().text(5, 8, `
BBBBBBBBBBBBBBBBBBBBBb
B8B8B8B8B8B8B8B8B8B8Bb
BBBBBBBBBBBBBBBBBBBBBb
1111111111111111111111
BBBBBBBBBBBBBBBBBBBBbb
B7BBBBBBBBBBBBBBBBB7bb
BBBBBBBBBBBBBBBBBBBBbb
B7BBBBBBBBBBBBBBBBB7bb
BBBBBBBBBBBBBBBBBBBBbb
B7BBBBBBBBBBBBBBBBB7bb
BBBBBBBBBBBBBBBBBBBBbb
B7BBBBBBBBBBBBBBBBB7bb
BBBBBBBBBBBBBBBBBBBBbb
BB7BBBBBBBBBBBBBBB7Bbb
.BBB7BBBBBBBBBBB7BBbb.
..BBBB7B7B7B7B7BBBbb..
...BBBBBBBBBBBBBBbb...
....bbbbbbbbbbbbbb....`);
        return p.outline();
    },

    earth: () => {
        const p = pic().oval(16, 16, 13.4, 13.4, 'b').oval(14.4, 14.4, 11.6, 11.6, 'B', 'b');
        const land = pic().text(4, 4, `
......GGGGG.............
....GGGGGG....GG........
...GGGGGGGG..GGGG.......
..GGGGGGG....GGGGGG.....
..GGGGG.G.....GGGGGG....
..GGGG.........GGGGGg...
...GGG........GGGGGGgg..
....GG.......GGGGGGGgg..
.....GG......GGGGGGGgg..
......GG.....GGGGGGgg...
.....GGGGG....GG.GGgg...
.....GGGGGG......GGg....
.....GGGGGGG.....GGg....
......GGGGGG.....Gg.....
......GGGGG......g......
.......GGGG.............
.......GGG..............
.......GG...............
.......GG...............
........G...............`);
        land.each((x, y, c) => { if (c !== '.' && 'bB'.includes(p.at(x, y)) && Math.hypot(x - 15.5, y - 15.5) < 12.8) p.set(x, y, c); });
        p.text(5, 9, '.8888888').text(4, 10, '88888').text(17, 6, '88888').text(19, 7, '8888').text(16, 21, '8888888').text(18, 22, '888888').text(12, 26, '8888888').text(13, 27, '88888');
        return p.outline();
    },

    gift: () => {
        const p = pic().text(6, 14, `
VVVVVVVVV888VVVVVVVv
VVVVVVVVV888VVVVVVVv
VVVVVVVVV886VVVVVVVv
vvvvvvvvv666vvvvvvvv
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV888VVVVVvv.
.VVVVVVVV886VVVVVvv.
.VVVVVVVV886VVVVVvv.
.vvvvvvvv666vvvvvvv.`).outline();
        const bow = pic().text(7, 6, `
..888.......888...
.88888.....88888..
.881188...881188..
.8811188.8811188..
.88811188811188 6..
..8888888888886...
...88886668886....
.....88.6.88......`.replace(' ', '')).outline();
        return p.stamp(bow, 0, 0);
    },

    logo: () => {
        const p = pic().oval(16, 19, 10.4, 10.4, '5').oval(14.8, 17.6, 8.8, 8.8, '7', '5');
        [[10.5, 13.5, 2.2, 1.6], [22, 13.5, 1.6, 1.2], [12.5, 26, 2.2, 1.3], [22, 25, 2, 1.4]].forEach(([x, y, a, b]) => p.oval(x, y, a, b, '6').oval(x + 0.6, y + 0.6, a - 1, b - 1, '5'));
        // Asleep, like everybody here.
        p.outline().text(8, 18, `
.1...1.....1...1.
..111.......111..
.................
RRR...1..1...RRR.
.......11........`);
        return p.stamp(pic().text(9, 1, LEAF_PAIR).text(15, 7, 'Gg').text(15, 8, 'Gg').outline(), 0, 0);
    },
};
