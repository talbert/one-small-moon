// A finished moon as one small picture. The things are drawn again for these sizes.
import { canvas, paths, frame } from './pixels.js';
import { ground, light, dots, SHAPES } from './moon.js';

const TINY = {
    sprout: `
.G.GG
GGgGg
..g..
.333.`,
    flower: `
.RR.
R88r
.Rr.
.g.g
.gg.`,
    bush: `
..GGg.
.GVGGg
GGGGVg
gGgggg`,
    tree: `
.GGGg.
GGGGGg
GRGGgg
GGGRgg
.gggg.
..76..
..76..`,
    treehouse: `
..GGGg..
.GGRGGg.
GGRRrGGg
GRRRrrgg
g7yy7bgg
.555555.
..76.7..
..76.7..`,
    windmill: `
8.....8
.8bbb8.
..8b8..
...y...
..878..
.87768.
8777668
.77b66.
.77b66.`,
    lighthouse: `
...R...
..RRr..
yy1y1yy
yy1y1yy
..555..
..776..
..RRr..
..776..
.RRRrr.
.77766.`,
    sun: `
...BBb..
..BBBbb.
.888888b
yyyyyyyy
.1yyyy1.
yyy11yyy
..yyyy..
.y.yy.y.`,
    rabbit: `
.7.77
.7.7.
77777
71717
77R76
77776`,
    burrow: `
.7.7...
..GGg..
.GGGGg.
GG77Ggg
G7RR7gg
G7Rr7gg`,
    carrots: `
..G.G..
.GgGgG.
G.RRrGg
R.RRrRr
R.RRrRr
4444444
.33333.`,
    town: `
..7.7...
...Rr...
..RRrr..
.RRRrrr.
Vv7yy6Bb
VV7776bb
7y7yy6y6
7y7bb6y6`,
    rocket: `
.7.7..
.7.7..
77777.
71717.
VVVvv.
7BB76.
RBb6r.
Ryyyr.`,
};
/** The same things with more detail, for a picture of 160 px and more. */
const FINE = {
    sprout: `
.GG......
GGGg.GGG.
GGgg.GGgg
.ggg.Ggg.
...gGg...
....Gg...
....Gg...
..333333.`,
    flower: `
.RRR.RRR.
RRRRRRRRr
RRR888RRr
.RR888Rr.
RRR888RRr
RRRRRRRRr
.Rrr.Rrr.
...Gg....
GG.Gg.GGg
.GGGgGGg.`,
    bush: `
....GGGg...
..GGGGGGg..
.GGVGGGGgg.
GGGGGGVGGgg
GVGGVGGGGVg
GGGGGGGVGgg
.gggggggggg`,
    tree: `
...GGGGg...
..GGGGGGg..
.GGGRGGGGg.
GGGGGGGGGgg
GRGGGGGRGgg
GGGGGGGGggg
.ggGGGgggg.
....ggg....
....776....
....776....
....776....
...77766...`,
    treehouse: `
....GGGGg...
...GGRRGGg..
.GGGRRRrGGg.
GGGRRRRRrGgg
GGRRRRRRRrgg
GG11111111gg
.g17yy7bb1g.
.g17yy7bb1g.
.1111111111.
.5555555555.
....776.7.7.
....736.777.
...77766777.`,
    windmill: `
.....bbb.....
....bbbbb....
....bbbbb....
....bbbbb....
....bbbbb....
....77766....
...7777766...
...7777766...
...77bb766...
..777bb7666..
..777bb7666..`,
    lighthouse: `
......R......
.....RRr.....
....RRRrr....
yyy.1yyy1.yyy
yyyy1yyy1yyyy
yyy.1yyy1.yyy
...1111111...
....77166....
....RRRrr....
....77766....
...RRRRrrr...
...7733766...
..777337666..`,
    sun: `
.....BBBBb...
...BBBBBBbbb.
..BBBBBBBbbb.
.8888888888.8
yyyyyyyyyyyy.
yy11yyyy11yy.
.yRyyyyyyRy..
yyyy1111yyyy.
.yyyyyyyyyy..
y..yyyyyy..y.`,
    rabbit: `
.77..777.
.7R.77777
.7R.7R.77
.7R77R.7.
.7777776.
777777776
717777176
717777176
R77RR77R6
.7711776.
.7777776.
777777776
777777766`,
    burrow: `
..77..777...
..7R..7R7...
..7R..7R....
...GGGGGg...
..GGGGGGGg..
.GGG7777Ggg.
GGG71117Gggg
GG71RRR17ggg
GG71RrR17ggg
GG71Rry17ggg
GG71RrR17ggg`,
    carrots: `
....G.G....
G.G.GGgG.G.
GGg.RRrGGg.
RRr.R8rRRr.
R8r.RRrR8r.
RRr.RRrRRr.
RRr.RRrRRr.
44444444444
33333333333`,
    town: `
.....7.7.....
.....7.7.....
.....RRr.....
....RRRrr....
.7.RRRRrrr.7.
.VV1111111Bb.
.Vv1777761Bb.
VVv1yy7y61Bbb
1111777761111
7y717777617y6
7771yygg61776
7bb177gg61vv6`,
    rocket: `
..77..777..
..7R..7R7..
..777777...
.777777766.
.771771766.
.777RR7766.
.VVVVVVvvv.
.777BB7766.
R77BBbb766r
RR77bb766rr
RR.44444.rr
R..yy8yy..r
....RyR....`,
};
/** The four sails of the fine windmill. */
const sails = (c) => {
    const p = canvas(c.wide, c.high);
    const [x, y] = [7, 5];
    for (let t = 2; t < 6; t += 1) [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([i, j]) => p.rect(x + t * i - (i > 0 ? 0 : 1), y + t * j, 2, 1, '8'));
    return c.stamp(p.outline(), 0, 0).rect(x, y, 1, 1, 'y');
};

/** Two sizes of the same picture. `side` pixels, `step` for each place, `edge` at the border. */
const SMALL = { side: 48, step: 7, edge: 3, things: TINY, drawn: {} };
const LARGE = { side: 80, step: 12, edge: 4, things: FINE, drawn: {} };
export const TINY_NAMES = Object.keys(TINY).filter((name) => FINE[name]);
const small = (kind, name) => {
    if (!kind.drawn[name]) {
        const rows = kind.things[name].trim().split('\n').map((row) => row.trim());
        const c = canvas(rows[0].length + 2, rows.length + 2).text(1, 1, kind.things[name]).outline(kind === SMALL ? '2' : '1');
        kind.drawn[name] = kind === LARGE && name === 'windmill' ? sails(c) : c;
    }
    return kind.drawn[name];
};

/** The shape of a board, read from the places with no ground. */
export const shapeOf = (cells) => Object.keys(SHAPES).find((shape) => SHAPES[shape].join('').split('').every((c, i) => (c === '#') === (cells[i] !== null))) || 'full';

/** A finished moon. Below 160 px it is drawn on 48 x 48 pixels, else on 80 x 80. Best sizes: 96, 144, 160, 240. */
export function miniMoon(cells, { size } = {}) {
    const kind = size && size < 160 ? SMALL : LARGE;
    const { side, step, edge } = kind;
    const shape = shapeOf(cells);
    const p = canvas(side);
    const dark = {};
    p.each((x, y) => {
        const [a, b] = [(x + 0.5 - side / 2) / step, (y + 0.5 - side / 2) / step];
        if (ground(shape, a, b) >= 0) return;
        const s = light(shape, a, b);
        dark[y * side + x] = s < -0.5 ? 2 : s < -0.1 ? 1 : 0;
        p.set(x, y, s < -0.5 ? '5' : '6');
    });
    const put = [];
    cells.forEach((what, i) => {
        const [x, y] = [edge + (i % 6) * step, edge + Math.floor(i / 6) * step];
        if (what === '' && kind === SMALL) p.rect(x + 2, y + 4, 3, 1, '4').rect(x + 1, y + 5, 5, 1, '5').rect(x + 2, y + 6, 3, 1, '7');
        else if (what === '') p.oval(x + 6.5, y + 8.8, 4.6, 2.6, '7').oval(x + 6, y + 8, 4.6, 2.6, '4').oval(x + 6.4, y + 8.6, 4, 2, '5');
        else if (kind.things[what]) put.push([small(kind, what), x, y]);
    });
    // From the back to the front, feet on the ground of the place.
    put.forEach(([c, x, y]) => p.stamp(c, x + Math.floor((step - c.wide) / 2), y + step - c.high + 1));
    const inner = paths(p, '6') + dots(side, side, (x, y) => (p.at(x, y) === '6' && dark[y * side + x] === 1 ? 2 : 0), '5');
    return frame(side, side, size, inner);
}
