"use client";

/**
 * Loads piixpal (https://piixpal.dvkk.dev, MIT) in the browser only: the small shared engine
 * (which includes <piix-crowd>) plus just the pals a card asks for, never the 133-component bundle.
 * The site's tweaks are applied once, right after the engine loads and before anything draws:
 *  - the crowd's colours are swapped for warm ones that match the site;
 *  - the crowd spells the clock in tidy pixel digits, people shoulder to shoulder (see addPixelDigits);
 *  - pals stay visible on the dark theme (see styleLayer);
 *  - a lifted finger stops counting as a pointer, so the clock heals after a touch (see forgetLiftedFinger);
 *  - a calm "site-hover" movement for the background bees (see addHoverBehavior);
 *  - a card-to-card "site-perch" for Pip on the projects page (see addPerchBehavior).
 */

// warm colours that sit with the site's palette (instead of piixpal's bright defaults)
export const CROWD_PALETTE = ["#eee0c9", "#c8a97e", "#c4704f", "#8a9a5b", "#7f9cb0", "#a67f8e", "#d4a843", "#9fb59a"];

// only these pals are bundled (a static map so the bundler doesn't pull in every component file)
const PALS = {
  thread: () => import("piixpal/c/thread"),
  bitbug: () => import("piixpal/c/bitbug"),
  fireflies: () => import("piixpal/c/fireflies"),
  lurk: () => import("piixpal/c/lurk"),
  bumble: () => import("piixpal/c/bumble"),
  pip: () => import("piixpal/c/pip"),
  moss: () => import("piixpal/c/moss"),
  robo: () => import("piixpal/c/robo"), // a sprite (inline <piix-sprite>), used for the chatbot
};
export type PalName = keyof typeof PALS;

type Point = [number, number];

/**
 * The crowd clock's digits. piixpal spells text by drawing it with a font and sampling that on a
 * coarse grid; at clock size that leaves holes (the "4" and "5" came out ragged) and spare people
 * wandering about. For text made only of digits, ":" and line breaks, the crowd is laid out here
 * instead: people stand shoulder to shoulder (12px apart, so there are no gaps) on a grid, digits are
 * drawn 2 people thick (1 on small cards) and sized to fill the card, stretched tall, and there are
 * exactly as many people as pixels.
 */
const DIGIT_TEXT = /^[0-9: \n]+$/;
const CELL = 12; // a person is 14px wide with a 2px outline, so at 12px neighbours share an outline
const DIGIT_SEGMENTS: Record<string, string> = {
  // a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle
  "0": "abcdef", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd",
  "6": "afgcde", "7": "abc", "8": "abcdefg", "9": "abcdfg",
};

/** The pixels of one character as [row, col], in a w × h box with strokes t people thick. */
function glyphCells(ch: string, w: number, h: number, t: number): Point[] {
  const on = new Set<number>();
  const fill = (r0: number, r1: number, c0: number, c1: number) => {
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) on.add(r * 100 + c);
  };
  const cut = (r: number, c: number) => on.delete(r * 100 + c);
  const m = Math.floor((h - t) / 2); // first row of the middle bar

  if (ch === ":") {
    const r = Math.round(h * 0.3);
    fill(r, r + t, 0, t);
    fill(h - r - t, h - r, 0, t);
  } else if (ch === "1") {
    const x = Math.floor((w - 3 * t) / 2); // flag, stem and base, centred
    fill(0, h, x + t, x + 2 * t);
    fill(t, 2 * t, x, x + t);
    fill(h - t, h, x, x + 3 * t);
  } else if (DIGIT_SEGMENTS[ch]) {
    const has = (s: string) => DIGIT_SEGMENTS[ch].includes(s);
    if (has("a")) fill(0, t, 0, w);
    if (has("g")) fill(m, m + t, ch === "3" ? Math.ceil(w / 3) : 0, w);
    if (has("d")) fill(h - t, h, 0, w);
    if (has("f")) fill(0, m + t, 0, t);
    if (has("b")) fill(0, m + t, w - t, w);
    if (has("e")) fill(m, h, 0, t);
    if (has("c")) fill(m, h, w - t, w);
    // round the elbows: where a bar turns into a side, the outermost pixel goes
    if (has("a") && has("f")) cut(0, 0);
    if (has("a") && has("b")) cut(0, w - 1);
    if (has("d") && has("e") && ch !== "2") cut(h - 1, 0);
    if (has("d") && has("c")) cut(h - 1, w - 1);
    // and where the middle bar's side carries on only one way (the S of a 2, the bowl of a 5)
    if (has("g") && ch !== "3") {
      if (has("f") !== has("e")) cut(has("f") ? m + t - 1 : m, 0);
      if (has("b") !== has("c")) cut(has("b") ? m + t - 1 : m, w - 1);
    }
  }
  return Array.from(on, (k) => [Math.floor(k / 100), k % 100] as Point);
}

/** Where each person stands (their feet) to spell `text` in a W × H crowd. */
function digitSpots(text: string, W: number, H: number): Point[] {
  const lines = text.split("\n").slice(0, 3);
  // room above for the label (and the people's heads), below for the hint, and at the sides
  const top = 52;
  const bottom = 36;
  const side = 25;
  const maxCols = Math.floor((W - 2 * side) / CELL) + 1;
  const maxRows = Math.floor((H - top - bottom) / CELL) + 1;
  const advance = (ch: string, w: number, t: number) => (ch === ":" ? t : w);
  const lineCols = (line: string, w: number, t: number) =>
    Array.from(line).reduce((n, ch, i) => n + advance(ch, w, t) + (i ? t : 0), 0);

  // bold 2-person strokes if they fit, else 1; digits as tall as the card allows, about 2.2× as tall as wide
  let fit = { t: 1, w: 3, h: 7, gap: 2 }; // a tiny card: squeezed (people overlap more)
  for (const t of [2, 1]) {
    const gap = t + 1; // empty rows between hours and minutes
    const hMax = Math.floor((maxRows - (lines.length - 1) * gap) / lines.length);
    const wFit = Math.min(
      ...lines.map((l) => {
        const chars = Array.from(l);
        const digits = chars.filter((c) => c !== ":").length;
        return Math.floor((maxCols - (chars.length - digits) * t - (chars.length - 1) * t) / Math.max(1, digits));
      })
    );
    const w = Math.min(wFit, 9, Math.round(hMax / 2.2));
    let h = Math.min(hMax, Math.floor(w * 2.6));
    if ((h - t) % 2) h--; // keeps the middle bar centred
    if (w >= (t === 2 ? 6 : 3) && h >= (t === 2 ? 11 : 7)) {
      fit = { t, w, h, gap };
      break;
    }
  }
  const { t, w, h, gap } = fit;
  const cols = Math.max(...lines.map((l) => lineCols(l, w, t)));
  const rows = lines.length * h + (lines.length - 1) * gap;
  const cell = Math.min(CELL, (W - 2 * side) / Math.max(1, cols - 1), (H - top - bottom) / Math.max(1, rows - 1));
  const ox = (W - (cols - 1) * cell) / 2;
  const oy = top + (H - top - bottom - (rows - 1) * cell) / 2;

  const spots: Point[] = [];
  lines.forEach((line, li) => {
    let col = (cols - lineCols(line, w, t)) / 2;
    for (const ch of Array.from(line)) {
      for (const [r, c] of glyphCells(ch, w, h, t)) spots.push([ox + (col + c) * cell, oy + (li * (h + gap) + r) * cell]);
      col += advance(ch, w, t) + t;
    }
  });
  return spots;
}

function addPixelDigits(kit: any) {
  const proto = kit?.PiixCrowdElement?.prototype;
  if (!proto || typeof proto._targets !== "function" || typeof proto._new !== "function" || proto._siteDigits) return;
  const original = proto._targets;

  proto._targets = function (this: any) {
    const text: string = this.getAttribute("text") || "";
    if (!DIGIT_TEXT.test(text) || this.mode !== "form" || !this._W || !Array.isArray(this._agents)) {
      return original.call(this);
    }
    const spots = digitSpots(text, this._W, this._H);
    if (!spots.length) return original.call(this);
    const agents: any[] = this._agents;

    // one person per pixel: newcomers drop in from above...
    while (agents.length < spots.length) {
      const a = this._new(20 + Math.random() * (this._W - 40), 60 + Math.random() * (this._H - 100), 240);
      a.vz = -50;
      agents.push(a);
    }
    // ...people already standing on a pixel that stays lit keep it (so only the digit that changed
    // rearranges), and every other pixel takes the nearest person still free
    const owner: (number | undefined)[] = new Array(spots.length);
    const busy = new Set<number>();
    const key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;
    const spotAt = new Map(spots.map(([x, y], j) => [key(x, y), j]));
    agents.forEach((a, i) => {
      if (a.tx == null) return;
      const j = spotAt.get(key(a.tx, a.ty));
      if (j !== undefined && owner[j] === undefined) {
        owner[j] = i;
        busy.add(i);
      }
    });
    spots.forEach(([x, y], j) => {
      if (owner[j] !== undefined) return;
      let best = -1;
      let bestD = Infinity;
      agents.forEach((a, i) => {
        if (busy.has(i)) return;
        const d = (a.x - x) ** 2 + (a.y - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      owner[j] = best;
      busy.add(best);
    });

    // spare people (the new time needs fewer pixels) vanish in a puff of dust
    const snap = kit.reduced?.(); // reduced motion: nobody walks, so put everyone straight in place
    const kept: any[] = [];
    agents.forEach((a) => (a.tx = a.ty = null));
    spots.forEach(([x, y], j) => {
      const a = agents[owner[j] as number];
      a.tx = x;
      a.ty = y;
      if (snap) {
        a.x = x;
        a.y = y;
        a.z = 0;
      }
      kept.push(a);
    });
    agents.forEach((a) => a.tx == null && this._fx?.push({ x: a.x, y: a.y, t: 0, k: "dust" }));
    agents.splice(0, agents.length, ...kept);
  };
  proto._siteDigits = true;
}

/**
 * Phones: piixpal keeps one pointer position for the whole page, and when a finger lifts it only
 * notes "not down" and keeps the spot. The crowd clock steps aside from the pointer, so everyone
 * near the last touch was pushed out of their digit for good, and the clock also broke apart when it
 * scrolled under a spot tapped earlier (issue #11). So when a touch ends, or turns into a scroll,
 * the pointer is moved far away, the same as when a mouse leaves the page. Mice are left alone.
 */
let liftedFingerFix = false;
function forgetLiftedFinger(kit: any) {
  const ptr = kit?.ptr;
  if (!ptr || liftedFingerFix) return;
  liftedFingerFix = true;
  const forget = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    ptr.down = false;
    ptr.cx = ptr.cy = -1e5;
  };
  // added after piixpal's own listeners, so this runs last
  addEventListener("pointerup", forget, { passive: true });
  addEventListener("pointercancel", forget, { passive: true });
}

/**
 * Pals are drawn with near-black outlines (and the spider's string is near-black), so on the dark
 * theme they vanish. piixpal draws them in its own shadow-DOM layer, which page CSS can't reach,
 * so a small stylesheet is added to that layer. It reads two variables set in globals.scss:
 *   --piix-outline  a thin cream "sticker" outline around every pal (dark theme only)
 *   --piix-thread   the colour of the spider's string
 */
function styleLayer(kit: any) {
  const root: ShadowRoot | undefined = kit?.getLayer?.();
  if (!root || root.querySelector("style[data-site]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-site", "");
  style.textContent =
    ".a canvas{filter:var(--piix-outline,none)}" + ".thread{color:var(--piix-thread,#1b1226)!important;opacity:.85}";
  root.appendChild(style);
}

/**
 * A calm movement for the background bees (use it with do="site-hover"). piixpal's own bee
 * ("follow") chases the cursor across the page; these never leave the box they live in.
 *  - Each bee flies its own slow, lazy loop with a gentle bob; `lane="0|1|2"` on the element gives
 *    it a different speed, size of loop and starting point, so several bees don't bunch up.
 *  - They turn to look at you when you come close.
 *  - Poking one plays a random reaction (never the same twice in a row), each with its own bubble:
 *    a loop-de-loop, a startled hop, a dizzy wobble, a dash to the other side, a quick nap,
 *    a happy song, a grumpy buzz, or a wave.
 */
export const HOVER = "site-hover";

type Reaction = { kind: string; dur: number; icons: string[] };

const REACTIONS: Reaction[] = [
  { kind: "spin", dur: 0.8, icons: ["heart", "star"] },
  { kind: "hop", dur: 0.6, icons: ["!", "eep", "up"] },
  { kind: "dizzy", dur: 1.2, icons: ["sweat", "?", "!?"] },
  { kind: "dash", dur: 0.9, icons: ["eep", "!"] },
  { kind: "nap", dur: 2.8, icons: ["zz"] },
  { kind: "sing", dur: 1.4, icons: ["note"] },
  { kind: "grumpy", dur: 0.9, icons: ["grr", "vein"] },
  { kind: "wave", dur: 1.2, icons: ["hi"] },
];

const pickOne = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

// where every background bee is, so they keep a little personal space instead of overlapping
const BEES = new Set<{ x: number; y: number; size: number; el: any }>();

function addHoverBehavior(kit: any) {
  if (typeof kit?.defineBehavior !== "function" || typeof kit?.rectOf !== "function") return;
  if (kit.BEHAVIORS?.[HOVER]) return;
  kit.defineBehavior(HOVER, (e: any, [host]: any[], el: any) => {
    const r = (e.s || 3) / 3;
    const lane = Math.max(0, Math.min(2, Number(el?.getAttribute?.("lane")) || 0));
    // per-lane flight: speeds (rad/s), how much of the box the loop uses, and where it starts
    const speedX = [0.21, 0.27, 0.17][lane];
    const speedY = [0.33, 0.24, 0.41][lane];
    const reach = [1, 0.8, 0.62][lane];
    let phase = Math.random() * 0.8 + (lane * Math.PI * 2) / 3;
    let bx = 0;
    let by = 0;
    let placed = false;
    let act: { kind: string; t: number; dur: number } | null = null;
    let lastKind = "";
    let hold: [number, number] | null = null; // where it dozes off
    const me = { x: 0, y: 0, size: 0, el };
    BEES.add(me);

    const still = () => typeof kit.reduced === "function" && kit.reduced();

    return {
      tick(dt: number, now: number) {
        const box = kit.rectOf(host);
        const cx = box.l + box.w / 2;
        const cy = box.t + box.h / 2;
        const rx = Math.max(0, box.w / 2 - e.w / 2 - 4) * reach;
        const ry = Math.max(0, box.h / 2 - e.h / 2 - 4) * reach;
        const k = now / 1000;
        const calm = still();

        // where the loop wants it to be (the sprite's y is its bottom edge)
        let tx = calm ? cx : cx + Math.sin(k * speedX + phase) * rx;
        let ty = (calm ? cy : cy + Math.sin(k * speedY + phase * 1.3) * ry + Math.sin(k * 2.4 + lane) * 3 * r) + e.h / 2;
        if (act?.kind === "nap" && hold) [tx, ty] = hold;
        if (!placed) {
          bx = tx;
          by = ty;
          placed = true;
        }

        const pbx = bx;
        const speed = act?.kind === "dash" ? 7 : 2.5; // a dash zips across, otherwise it drifts
        const ease = 1 - Math.exp(-speed * dt);
        bx += (tx - bx) * ease;
        by += (ty - by) * ease;

        // ease away from any bee that's too close (and forget bees that have left the page)
        for (const other of Array.from(BEES)) {
          if (other.el && !other.el.isConnected) {
            BEES.delete(other);
            continue;
          }
          if (other === me || !other.size) continue;
          const dx = bx - other.x;
          const dy = by - other.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const min = (e.w + other.size) * 0.6;
          if (d < min) {
            const push = (min - d) * Math.min(1, dt * 4);
            bx += (dx / d) * push;
            by += (dy / d) * push;
          }
        }
        me.x = bx;
        me.y = by;
        me.size = e.w;
        const vx = (bx - pbx) / Math.max(dt, 0.001);

        // look at the cursor when it's close, otherwise face the way it's flying
        const p = kit.ptr;
        const near = p?.seen && Math.hypot(p.x - bx, p.y - (by - e.h / 2)) < 140 * r;
        if (near && act?.kind !== "dash") e.face = p.x > bx ? 1 : -1;
        else if (Math.abs(vx) > 1) e.face = vx > 0 ? 1 : -1;

        // the reaction to the last poke, layered on top of the drift
        let ox = 0;
        let oy = 0;
        let rot = Math.max(-10, Math.min(10, vx * 0.5));
        let clip = "fly";
        if (act && !calm) {
          act.t += dt;
          const q = Math.min(1, act.t / act.dur);
          const face = e.face || 1;
          switch (act.kind) {
            case "spin": // loop-de-loop
              rot = q * 360 * face;
              clip = "happy";
              break;
            case "hop": // startled jump
              oy = -Math.sin(q * Math.PI) * 26 * r;
              rot = 0;
              clip = "happy";
              break;
            case "dizzy": // wobbles it off
              rot = Math.sin(q * Math.PI * 8) * 24 * (1 - q);
              ox = Math.sin(q * Math.PI * 6) * 4 * r * (1 - q);
              break;
            case "dash": // zips to the other side (the loop's phase was flipped)
              rot = Math.max(-20, Math.min(20, vx * 0.3));
              break;
            case "nap": // dozes off and sinks a little, then wakes up
              clip = q < 0.85 ? "sleep" : "fly";
              oy = q < 0.85 ? Math.min(1, q * 5) * 8 * r : 0;
              rot = 0;
              break;
            case "sing": // happy little wiggle
              ox = Math.sin(act.t * 14) * 3 * r;
              rot = Math.sin(act.t * 14) * 9;
              clip = "happy";
              break;
            case "grumpy": // angry buzz
              ox = (Math.random() - 0.5) * 6 * r;
              oy = (Math.random() - 0.5) * 3 * r;
              rot = (Math.random() - 0.5) * 10;
              break;
            case "wave": // bobs hello
              oy = -Math.abs(Math.sin(act.t * 9)) * 5 * r;
              rot = Math.sin(act.t * 9) * 6;
              clip = "happy";
              break;
          }
          if (q >= 1) {
            if (act.kind === "nap") e.say?.("!", 700);
            act = null;
            hold = null;
          }
        }

        e.x = bx + ox;
        e.y = by + oy;
        e.rot = rot;
        e.play(clip);
      },
      poke() {
        const options = REACTIONS.filter((x) => x.kind !== lastKind);
        const reaction = pickOne(options);
        lastKind = reaction.kind;
        act = { kind: reaction.kind, t: 0, dur: reaction.dur };
        if (reaction.kind === "dash") phase += Math.PI; // the other side of its loop
        if (reaction.kind === "nap") hold = [bx, by];
        e.say?.(pickOne(reaction.icons), reaction.kind === "nap" ? 2300 : 1000);
      },
    };
  });
}

/**
 * Pip's perch-hopping for the projects page (use it with do="site-perch" on="<perch selector>").
 * piixpal's own "perch" only jumps between perches that are on screen, picked at random, so the bird
 * never works its way down the page. Here, hovering the card Pip is sitting on sends it to the next
 * card (in page order), and it keeps going that way until the last project, then heads back up
 * (now and then it turns back early, just to be playful).
 * It keeps Pip's little life while perched: pecking, looking around, turning, the odd song.
 */
export const PERCH = "site-perch";

function addPerchBehavior(kit: any) {
  if (typeof kit?.defineBehavior !== "function" || typeof kit?.rectOf !== "function") return;
  if (kit.BEHAVIORS?.[PERCH]) return;
  kit.defineBehavior(PERCH, (e: any, perches: any) => {
    const r = (e.s || 3) / 3;
    const list: Element[] = Array.from(perches || []);
    let idx = 0;
    let dir = 1; // keeps hopping the same way until it reaches the first or last card
    let at = 0.3 + Math.random() * 0.4; // where along the perch it sits
    let flight: { x0: number; y0: number; t: number; dur: number } | null = null;
    let cool = 0;
    let idleIn = 2 + Math.random() * 2;
    let placed = false;

    const spot = (i: number) => {
      const b = kit.rectOf(list[i]);
      return { x: b.l + b.w * at, y: b.t };
    };
    // the whole project card the perch belongs to
    const cardOf = (i: number) => (list[i] as HTMLElement).closest("a") ?? list[i];
    const pointerOver = (node: Element) => {
      const p = kit.ptr;
      if (!p?.seen) return false;
      const b = kit.rectOf(node);
      return p.x > b.l && p.x < b.r && p.y > b.t && p.y < b.b;
    };
    const takeOff = () => {
      if (list.length < 2) return;
      if (idx === 0) dir = 1;
      else if (idx === list.length - 1) dir = -1;
      else if (Math.random() < 0.1) dir = -dir; // the odd surprise turn back
      idx += dir;
      at = 0.25 + Math.random() * 0.5;
      const target = spot(idx);
      const dist = Math.hypot(target.x - e.x, target.y - e.y);
      flight = { x0: e.x, y0: e.y, t: 0, dur: Math.min(1.6, 0.55 + dist / 700) };
      if (Math.random() < 0.4) e.say?.("!", 500);
    };

    return {
      // piixpal pauses a pal when the element it lives on is off screen; for Pip that's the first
      // perch, so keep it awake while the card it's on (or flying to) is on screen
      awake() {
        if (flight || !list.length) return true;
        return typeof kit.onScreen === "function" ? kit.onScreen(kit.rectOf(list[idx])) : true;
      },
      tick(dt: number) {
        if (!list.length) return;
        if (!placed) {
          const s0 = spot(idx);
          e.x = s0.x;
          e.y = s0.y;
          e.face = Math.random() < 0.5 ? 1 : -1;
          placed = true;
        }
        if (typeof kit.reduced === "function" && kit.reduced()) {
          const s1 = spot(idx);
          e.x = s1.x;
          e.y = s1.y;
          e.play("idle");
          return;
        }

        // flying over to the next card: an arc that follows the target if the page scrolls
        if (flight) {
          flight.t += dt;
          const q = Math.min(1, flight.t / flight.dur);
          const k = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
          const s2 = spot(idx);
          const peak = Math.min(flight.y0, s2.y) - 90 * r;
          const u = 1 - k;
          const nx = u * u * flight.x0 + 2 * u * k * ((flight.x0 + s2.x) / 2) + k * k * s2.x;
          const ny = u * u * flight.y0 + 2 * u * k * peak + k * k * s2.y;
          const vx = nx - e.x;
          const vy = ny - e.y;
          e.x = nx;
          e.y = ny;
          if (Math.abs(vx) > 0.2) e.face = vx > 0 ? 1 : -1;
          e.rot = Math.max(-12, Math.min(12, vy * 2)) * (e.face || 1);
          e.play("fly", { fps: vy < 0 ? 16 : 11 });
          if (q >= 1) {
            flight = null;
            e.rot = 0;
            e.sx = 1.15;
            e.sy = 0.8; // little landing squash
            cool = 0.7;
            idleIn = 1 + Math.random() * 1.5;
            e.play("idle", { reset: true });
          }
          return;
        }

        // sitting on its perch
        const s3 = spot(idx);
        e.x = s3.x;
        e.y = s3.y;
        e.rot = 0;
        e.sx = (e.sx ?? 1) + (1 - (e.sx ?? 1)) * 0.2;
        e.sy = (e.sy ?? 1) + (1 - (e.sy ?? 1)) * 0.2;
        cool = Math.max(0, cool - dt);
        if (cool <= 0 && pointerOver(cardOf(idx))) {
          takeOff();
          return;
        }
        idleIn -= dt;
        if (idleIn <= 0) {
          const roll = Math.random();
          if (roll < 0.35) e.play("peck", { loop: false, reset: true });
          else if (roll < 0.6) e.play("look", { loop: false, reset: true });
          else if (roll < 0.75) e.face = -(e.face || 1);
          else if (roll < 0.85) e.say?.("note", 1100);
          idleIn = 1.5 + Math.random() * 2.5;
        }
        if (e.done) e.play("idle", { reset: true });
      },
      poke() {
        if (!flight) takeOff();
      },
    };
  });
}

let core: Promise<any> | null = null;

/** The engine (+ <piix-crowd>), loaded once, with the site's tweaks applied. */
export function loadPiixpalCore(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!core) {
    core = import("piixpal/core").then(() => {
      const kit = (window as any).Piixpal?._k;
      // recolour the crowd before it draws (falls back to piixpal's own colours if this ever changes)
      const colors: string[] | undefined = kit?.CROWD_COLORS;
      if (Array.isArray(colors) && colors.length) colors.splice(0, colors.length, ...CROWD_PALETTE);
      addPixelDigits(kit);
      styleLayer(kit);
      forgetLiftedFinger(kit);
      addHoverBehavior(kit);
      addPerchBehavior(kit);
      return kit;
    });
    core.catch(() => {
      core = null; // let a later card try again
    });
  }
  return core;
}

/**
 * The chatbot's robot comes in cool blue-grey and ignores the `color` attribute (its design has no
 * recolourable parts), so its palette is warmed up to match the site: tan body, cream highlights,
 * amber instead of lime. The red antenna light stays.
 */
function tintRobo(kit: any) {
  const robo = kit?.FIGURES?.robo;
  if (!robo?.palette || robo._siteTint) return;
  robo.palette = { ...robo.palette, m: "#cdb08a", M: "#f1e4cc", y: "#d4a843" };
  robo._cache = {};
  robo._siteTint = true;
}

/**
 * Bitbug for the dark theme. Its legs and antennae are drawn in the same near-black as its outline,
 * and its head is dark purple, so on a dark background you only see the body. This night version
 * turns every dark pixel that isn't touching the body (the legs and antennae) cream and lifts the
 * head to a soft lavender; the body outline and the pupils stay dark. Use pal={BITBUG_NIGHT}.
 */
export const BITBUG_NIGHT = "bitbug-night";

function addNightBitbug(kit: any) {
  const spec = kit?.SPRITES?.bitbug;
  if (!spec?.frames || typeof kit.defineSprite !== "function" || kit.SPRITES[BITBUG_NIGHT]) return;
  const BODY = new Set(["G", "g", "s", "d", "h", "w", "p"]);
  const relight = (frame: string[]) =>
    frame.map((row, y) =>
      Array.from(row)
        .map((c, x) => {
          if (c !== "k") return c;
          const touchesBody = [frame[y - 1]?.[x], frame[y + 1]?.[x], row[x - 1], row[x + 1]].some((n) => n && BODY.has(n));
          return touchesBody ? "k" : "L";
        })
        .join("")
    );
  const frames: Record<string, string[][]> = {};
  for (const clip of Object.keys(spec.frames)) frames[clip] = spec.frames[clip].map(relight);
  kit.defineSprite(BITBUG_NIGHT, {
    w: spec.w,
    h: spec.h,
    scale: spec.scale,
    does: spec.does,
    fps: spec.fps,
    // (the page tints the bug amber with hue={325}; these are picked to come out cream and lavender after that)
    palette: { ...spec.palette, L: "#e7e3c6", h: "#a597cf" },
    frames,
  });
}

/** The engine plus the given pals (each is a 1–4 KB file that plugs into the engine). */
/**
 * Pip in a hard hat, for /projects while it's under construction (use pal={PIP_HARDHAT}).
 * Same bird, same moves: every frame gets an orange hard hat on its head (three rows taller, so
 * its feet still land in the same place on a perch).
 */
export const PIP_HARDHAT = "pip-hardhat";

function addHardHatPip(kit: any) {
  const spec = kit?.SPRITES?.pip;
  if (!spec?.frames || typeof kit.defineSprite !== "function" || kit.SPRITES[PIP_HARDHAT]) return;
  // Pip's head is in the same place in every frame (its top is "kkkk" at columns 6-9 of row 0)
  const hat = ["......kkkk....", ".....khhhhk...", "....khhHhhhk.."];
  const brim = "...kHHHHHHHHk.";
  const wear = (frame: string[]) => [...hat, brim, ...frame.slice(1)];
  const frames: Record<string, string[][]> = {};
  for (const clip of Object.keys(spec.frames)) frames[clip] = spec.frames[clip].map(wear);
  kit.defineSprite(PIP_HARDHAT, {
    w: spec.w,
    h: spec.h + 3,
    scale: spec.scale,
    does: spec.does,
    fps: spec.fps,
    palette: { ...spec.palette, h: "#ff8a2a", H: "#d96a12" },
    frames,
  });
}

export async function loadPiixpal(...pals: PalName[]) {
  const kit = await loadPiixpalCore();
  await Promise.all(pals.map((p) => PALS[p]()));
  if (pals.includes("robo")) tintRobo(kit);
  if (pals.includes("bitbug")) addNightBitbug(kit);
  if (pals.includes("pip")) addHardHatPip(kit);
  return kit;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "piix-crowd": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        mode?: "crowd" | "swarm" | "form";
        text?: string;
        count?: number;
        scale?: number;
      };
      "piix-sprite": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        name?: string;
        size?: number;
        scale?: number;
        color?: string;
        hue?: number;
        render?: "pixel" | "voxel" | "dots";
      };
      "piix-pal": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        pal?: string;
        on?: string;
        do?: string;
        at?: number | string;
        scale?: number;
        hue?: number;
        edge?: "text" | "box";
        speed?: number;
        energy?: number;
        length?: number;
        count?: number;
        /** site-hover only: which flight path a bee takes (0, 1 or 2) */
        lane?: number;
      };
    }
  }
}
