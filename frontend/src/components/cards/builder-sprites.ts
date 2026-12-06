/**
 * Pixel art for the "under construction" tile on /projects, drawn the way piixpal draws its pals:
 * every picture is a list of strings, one character per pixel ("." is see-through), and the
 * builder is put together like piixpal's own Nomad (a round head under a hat, a face with dot eyes
 * and a pink cheek, a little body, two-pixel legs that take turns). The helpers below are small
 * copies of piixpal's `art` helpers (paint / ellipse / outline / put), MIT, from piixpal 0.4.
 */

export type Grid = string[];

const paint = (w: number, h: number, fn: (x: number, y: number) => string | null | false): Grid =>
  Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || ".").join(""));

const ellipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

/** A dark line round everything that isn't see-through. */
const outline = (g: Grid, k = "k"): Grid =>
  g.map((row, y) =>
    Array.from(row, (c, x) => {
      if (c !== ".") return c;
      const on = (xx: number, yy: number) => (g[yy]?.[xx] ?? ".") !== ".";
      return on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1) ? k : ".";
    }).join("")
  );

/** Draws `rows` onto `g` at x, y ("_" keeps what's underneath, anything else overwrites). */
const put = (g: Grid, x: number, y: number, rows: Grid): Grid =>
  g.map((row, yy) => {
    const src = rows[yy - y];
    if (src === undefined) return row;
    return Array.from(row, (c, xx) => {
      const s = src[xx - x];
      return s === undefined || s === "_" ? c : s;
    }).join("");
  });

export const flipH = (g: Grid): Grid => g.map((r) => Array.from(r).reverse().join(""));

/** One see-through pixel of room all round, so the outline isn't cut off at the edges. */
const pad = (g: Grid): Grid => {
  const blank = ".".repeat(g[0].length + 2);
  return [blank, ...g.map((r) => `.${r}.`), blank];
};

/* ------------------------------------------------------------------ */
/* The builder                                                        */
/* ------------------------------------------------------------------ */

export const BUILDER_W = 18;
export const BUILDER_H = 18; // (one spare row on top, so a bob never crops the hat)
const TOP = 1;

export const BUILDER_PALETTE: Record<string, string> = {
  k: "#17121f", // outline (piixpal's)
  h: "#ffd23f", // hard hat
  H: "#e8a213", // its brim and ridge
  f: "#ffd9b5", // skin
  e: "#17121f", // eyes
  p: "#ff9fb5", // cheek
  v: "#ff8a2a", // hi-vis vest
  V: "#d96a12", // vest shade
  w: "#f4f1ea", // reflective stripe
  g: "#4a4458", // sleeves
  b: "#5b4a3a", // work trousers
  m: "#a3a8b3", // hammer head
  s: "#a0673a", // hammer handle
};

export type Pose = "idle" | "walk" | "carry" | "toss" | "place" | "hammerUp" | "hammerDown" | "cheer" | "wave";

/** Where his hands are in a frame (for the brick he carries), before any bob. */
export const CARRY_HANDS_Y = 1 + 1; // the hands' row in "carry" (TOP + 1)

/** Arms (and the hammer) for each pose, facing right, as [x, y, rows] stamps. */
const ARMS: Record<Pose, [number, number, Grid][]> = {
  // back arm down, front arm down with the hammer held out front
  idle: [
    [4, 9, ["g", "g", "g", "f"]],
    [11, 9, ["g", "g", "g", "f"]],
    [12, 11, ["__m", "ssm", "__m"]],
  ],
  walk: [
    [4, 9, ["g", "g", "f"]],
    [11, 9, ["g", "g", "g", "f"]],
    [12, 11, ["__m", "ssm", "__m"]],
  ],
  // both hands up beside the hat, holding a brick (the scene draws the brick on top)
  carry: [
    [3, 1, ["f", "g", "g", "g", "g", "g", "g", "g"]],
    [12, 1, ["f", "g", "g", "g", "g", "g", "g", "g"]],
  ],
  // the front arm flings up and forward
  toss: [
    [4, 9, ["g", "g", "f"]],
    [11, 4, ["____f", "___g_", "__g__", "_g___", "g____", "g____"]],
  ],
  // crouched (the scene lowers him a pixel), both hands out front with the brick
  place: [
    [11, 9, ["gggf", "____"]],
    [10, 10, ["gggf"]],
  ],
  // hammer raised over the shoulder
  hammerUp: [
    [4, 9, ["g", "g", "f"]],
    [11, 6, ["__mmm", "___s_", "__fs_", "_g___", "g____", "g____"]],
  ],
  // and down, onto the brick in front of him
  hammerDown: [
    [4, 9, ["g", "g", "f"]],
    [11, 9, ["g____m", "_gfssm", "_____m"]],
  ],
  // arms up in a V
  cheer: [
    [2, 3, ["f__", "_g_", "_g_", "__g", "__g", "__g"]],
    [12, 3, ["__f", "_g_", "_g_", "g__", "g__", "g__"]],
  ],
  // the front hand up by the face
  wave: [
    [4, 9, ["g", "g", "f"]],
    [12, 3, ["_f", "_g", "_g", "g_", "g_", "g_"]],
  ],
};

// leg pairs (top-left of each 2x2 leg), the same four steps as piixpal's Nomad
const LEGS: [number, number][][] = [
  [
    [6, 14],
    [9, 14],
  ],
  [
    [5, 14],
    [10, 13],
  ],
  [
    [7, 14],
    [8, 14],
  ],
  [
    [6, 13],
    [10, 14],
  ],
];

/**
 * One frame of the builder, facing right. `bob` lifts him a pixel (walking), `legs` picks the
 * step (0 = standing), `blink` closes the eyes.
 */
export function builderFrame(pose: Pose, legs = 0, bob = 0, blink = false): Grid {
  const crouch = pose === "place" ? 1 : 0;
  const lift = TOP + bob + crouch; // how far down the body sits (bob -1 = a pixel up)
  let g = paint(BUILDER_W, BUILDER_H, (x, y) => {
    const n = y - lift;
    if (n < 0) return null;
    if (ellipse(x, n, 8, 2.7, 3.7, 2.3) && n <= 2) return x === 8 && n >= 1 ? "H" : "h"; // hard hat with a ridge
    if (n === 3 && x >= 3 && x <= 13) return "H"; // brim (longer at the front)
    if (ellipse(x, n, 8, 6, 3.2, 2.6)) return "f"; // face
    if (x >= 5 && x <= 10 && n >= 9 && n <= 13) return n === 11 ? "w" : x === 5 ? "V" : "v"; // vest with a stripe
    return null;
  });
  for (const [x, y, rows] of ARMS[pose]) g = put(g, x, y + lift, rows);
  g = outline(g);
  if (!blink) g = put(put(g, 8, 6 + lift, ["e"]), 10, 6 + lift, ["e"]);
  else g = put(g, 8, 6 + lift, ["kkk"]);
  g = put(g, 7, 8 + lift, ["p"]);
  // legs stay on the ground when he crouches, and bob with him when he walks
  const step = pose === "walk" || pose === "carry" ? LEGS[legs % 4] : LEGS[0];
  for (const [x, y] of step) {
    const top = y + TOP + bob;
    g = put(g, x, top, ["bb", "kk"].slice(0, BUILDER_H - top));
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Bricks, the little website they build, the crane and the props     */
/* ------------------------------------------------------------------ */

export const BRICK = 8; // a brick is 8 x 8 pixels
export const SITE_COLS = 5;
export const SITE_ROWS = 3;
export const SITE_W = BRICK * SITE_COLS; // 40
export const SITE_H = BRICK * SITE_ROWS; // 24

/** A plain brick, as carried and thrown (before it becomes part of the site). */
export const BRICK_SPRITE: Grid = outline(
  paint(BRICK, BRICK, (x, y) => (x > 0 && x < 7 && y > 0 && y < 7 ? (y === 1 ? "C" : x === 6 || y === 6 ? "d" : "c") : null))
);
export const BRICK_PALETTE: Record<string, string> = { k: "#17121f", c: "#c4704f", C: "#e39470", d: "#9a5038" };

/**
 * The finished "website" the bricks add up to: a mini project tile (a title bar with three dots, a
 * picture, a title and text lines, tags, a paper plane). Keys are looked up in the site's theme
 * colours when drawn, so it matches light and dark:
 *   o border  T text  m muted  . paper  B sky  G hills  Y sun  R terracotta  W cloud
 */
export const SITE: Grid = (() => {
  const g: string[][] = Array.from({ length: SITE_H }, () => Array(SITE_W).fill("."));
  const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c;
  };
  rect(0, 0, SITE_W - 1, SITE_H - 1, "o");
  rect(1, 1, SITE_W - 2, SITE_H - 2, ".");
  rect(1, 1, SITE_W - 2, 2, "T"); // title bar
  g[1][2] = "Y";
  g[1][4] = "R";
  g[1][6] = "G";
  // the picture, in a frame
  rect(2, 4, 20, 15, "o");
  rect(3, 5, 19, 14, "B");
  for (let y = 5; y <= 14; y++)
    for (let x = 3; x <= 19; x++) {
      if ((x - 15.5) ** 2 + (y - 7.5) ** 2 <= 3.2) g[y][x] = "Y"; // sun
      if (y >= 6 && y <= 7 && x >= 5 && x <= 9 && !(y === 6 && (x === 5 || x === 9))) g[y][x] = "W"; // cloud
      const hill = Math.max(11.5 - Math.abs(x - 8) * 0.55, 12.5 - Math.abs(x - 16) * 0.5);
      if (y >= hill) g[y][x] = "G";
    }
  rect(22, 5, 33, 6, "T"); // title
  rect(22, 9, 37, 9, "m"); // text
  rect(22, 11, 35, 11, "m");
  rect(22, 13, 30, 13, "m");
  // three tags
  for (const [x0, x1] of [
    [2, 10],
    [12, 19],
    [21, 27],
  ]) {
    rect(x0, 17, x1, 20, "o");
    rect(x0 + 1, 18, x1 - 1, 19, ".");
    rect(x0 + 2, 18, x1 - 2, 18, "m");
  }
  // a paper plane, bottom right
  const plane = ["....T", "..TTT", "TTTT.", "..TT.", "..T.."];
  plane.forEach((r, y) => Array.from(r).forEach((c, x) => c !== "." && (g[17 + y][32 + x] = c)));
  return g.map((r) => r.join(""));
})();

/** A traffic cone and a striped sawhorse for the edge of the site. */
export const CONE: Grid = outline(pad([
  "..R..",
  "..R..",
  ".RWR.",
  ".RRR.",
  "RWWWR",
  "RRRRR",
]));
export const BARRIER: Grid = outline(pad([
  "YYTTYYTTYYTTYY",
  "YYTTYYTTYYTTYY",
  ".T..........T.",
  ".T..........T.",
  "T............T",
]));
export const PROP_PALETTE: Record<string, string> = { k: "#17121f", R: "#ff7a2f", W: "#f4f1ea", Y: "#ffc93f", T: "#3b3546" };

/** piixpal's own little speech-bubble icons (from its core), for the builder to "say". */
export const ICONS: Record<string, Grid> = {
  star: ["...y...", "..yyy..", "yyyyyyy", ".yyyyy.", ".yy.yy.", "y.....y"],
  note: ["...kkk", "...k.k", "...k..", ".kkk..", "kkkk..", ".kk..."],
  hi: ["k..k.kk", "k..k...", "kkkk.kk", "k..k.kk", "k..k.kk"],
  bang: ["kk", "kk", "kk", "kk", "..", "kk"],
  up: ["...k...", "..kkk..", ".kkkkk.", "kk.k.kk", "...k...", "...k..."],
};
export const ICON_PALETTE: Record<string, string> = { k: "#1b1226", y: "#ffc93f" };
