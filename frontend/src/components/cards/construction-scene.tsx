"use client";

import { useEffect, useRef } from "react";
import {
  BARRIER,
  BRICK,
  BRICK_PALETTE,
  BRICK_SPRITE,
  BUILDER_H,
  BUILDER_PALETTE,
  BUILDER_W,
  CARRY_HANDS_Y,
  CONE,
  ICONS,
  ICON_PALETTE,
  PROP_PALETTE,
  SITE,
  SITE_COLS,
  SITE_H,
  SITE_ROWS,
  SITE_W,
  builderFrame,
  flipH,
  type Grid,
  type Pose,
} from "./builder-sprites";

/**
 * The building site inside the "under construction" tile on /projects, in piixpal's pixel style.
 * A little builder fetches bricks from the pile, two or three at a time (2, 3, 2, 3, 2, 3 for the 15),
 * and puts them up: he sets the stack down beside him, places the bottom row (a tap of the hammer
 * each) and tosses the rest up; each brick turns into a piece of a tiny project page. When the page
 * is done he cheers, and the crane hooks it and lifts it out of the frame (uploading it), then he
 * starts on the next one. Click him and he waves.
 *
 * Two canvases: the site (crane, bricks, props) and, on top, the builder and whatever he's holding,
 * which gets piixpal's cream "sticker" outline on the dark theme (--piix-outline), like the pals.
 * Reduced motion: one still picture, half built. Nothing runs while it's off screen.
 */

type Step =
  | { kind: "walk"; to: number; face: 1 | -1 }
  | { kind: "pause"; pose: Pose; dur: number; face?: 1 | -1 }
  | { kind: "do"; run: () => void };
type Flying = { slot: number; x0: number; y0: number; x1: number; y1: number; t: number; dur: number };
type Dust = { x: number; y: number; vx: number; vy: number; t: number };

const WALK_SPEED = 42; // pixels a second
const TRIPS = [2, 3]; // bricks per trip, taking turns
const FRAME_MS = 33;
const SKY = "#7f9cb0";
const ACCENTS: Record<string, string> = { B: SKY, G: "#8a9a5b", Y: "#d4a843", R: "#c4704f", W: "#eee0c9" };

export default function ConstructionScene() {
  const boxRef = useRef<HTMLDivElement>(null);
  const siteRef = useRef<HTMLCanvasElement>(null);
  const actorRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const siteCanvas = siteRef.current;
    const actorCanvas = actorRef.current;
    const sc = siteCanvas?.getContext("2d");
    const ac = actorCanvas?.getContext("2d");
    if (!box || !siteCanvas || !actorCanvas || !sc || !ac) return;

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---------- size: whole device pixels per art pixel, so everything stays crisp ----------
    let U = 3; // device px per pixel
    let W = 100; // scene size in pixels
    let H = 60;
    let ox = 0;
    let oy = 0;
    let colors: Record<string, string> = {};

    // ---------- layout (in pixels) ----------
    let ground = 0;
    let siteX = 0;
    let siteY = 0;
    let pileX = 0;
    let mastX = 0;
    let showCone = true;

    // ---------- state ----------
    const placed = new Array<number>(SITE_COLS * SITE_ROWS).fill(0); // 0 = empty, else the time it landed
    let next = 0; // next slot to fill
    let bx = 0; // builder's left edge
    let face: 1 | -1 = 1;
    let pose: Pose = "idle";
    let walkT = 0;
    let carrying = 0; // bricks he has with him
    let inHand = false; // one of them is in his hands right now (being placed or thrown)
    let trip = 0;
    let queue: Step[] = [];
    let stepT = 0;
    let flying: Flying[] = [];
    let dust: Dust[] = [];
    let bubble: { icon: string; until: number } | null = null;
    let waveUntil = 0;
    let hook = 0; // hook depth below the jib
    let lift = 0; // how far the finished page has been lifted
    let blinkAt = 2;
    let t = 0;
    let last = 0;
    let raf = 0;
    let visible = false;

    const slotXY = (i: number) => {
      const col = i % SITE_COLS;
      const row = Math.floor(i / SITE_COLS); // 0 = bottom
      return { x: siteX + col * BRICK, y: ground - (row + 1) * BRICK, row };
    };
    const hookRest = () => 6;
    // the skyline: a row of blocky buildings (same every time), built for the current width
    let skyline: { x: number; w: number; h: number }[] = [];
    const CLOUDS = [
      { x: 10, speed: 1.6, shape: ["..ccc....", ".ccccccc.", "ccccccccc"] },
      { x: 60, speed: 1.1, shape: ["...cc..", ".ccccc.", "ccccccc"] },
    ];

    const layout = () => {
      const cssW = box.clientWidth;
      const cssH = box.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      let px = Math.max(2, Math.min(4, Math.round(cssW / 110)));
      while (px > 2 && cssW / px < 88) px--;
      U = Math.max(1, Math.round(px * dpr));
      for (const c of [siteCanvas, actorCanvas]) {
        c.width = Math.round(cssW * dpr);
        c.height = Math.round(cssH * dpr);
      }
      W = Math.floor(siteCanvas.width / U);
      H = Math.floor(siteCanvas.height / U);
      ox = Math.floor((siteCanvas.width - W * U) / 2);
      oy = siteCanvas.height - H * U;
      ground = H - 3;
      mastX = W - 6;
      siteX = mastX - SITE_W - 3;
      siteY = ground - SITE_H;
      pileX = siteX - 13;
      showCone = pileX > 30;
      hook = hookRest();
      skyline = [];
      let seed = 3;
      const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      for (let x = 0; x < W; ) {
        const w = 6 + Math.floor(rnd() * 7);
        skyline.push({ x, w, h: 8 + Math.floor(rnd() * Math.min(18, H - 30)) });
        x += w + 1 + Math.floor(rnd() * 3);
      }
    };

    const readColors = () => {
      const cs = getComputedStyle(box);
      const v = (name: string) => cs.getPropertyValue(name).trim();
      colors = {
        ...ACCENTS,
        o: v("--border-strong"),
        T: v("--text"),
        m: v("--muted"),
        ".": v("--surface"),
        line: v("--border"),
        crane: v("--border-strong"),
      };
    };

    // ---------- drawing ----------
    const cell = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(ox + Math.round(x) * U, oy + Math.round(y) * U, U, U);
    };
    const sprite = (ctx: CanvasRenderingContext2D, g: Grid, pal: Record<string, string>, x: number, y: number, flip = false) => {
      const rows = flip ? flipH(g) : g;
      const X = Math.round(x);
      const Y = Math.round(y);
      rows.forEach((row, yy) => {
        for (let xx = 0; xx < row.length; xx++) {
          const c = row[xx];
          if (c === "." || !pal[c]) continue;
          ctx.fillStyle = pal[c];
          ctx.fillRect(ox + (X + xx) * U, oy + (Y + yy) * U, U, U);
        }
      });
    };
    const hline = (ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, color: string, dash = 0) => {
      for (let x = x0; x <= x1; x++) if (!dash || Math.floor((x - x0) / dash) % 2 === 0) cell(ctx, x, y, color);
    };
    const vline = (ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, color: string, dash = 0) => {
      for (let y = y0; y <= y1; y++) if (!dash || Math.floor((y - y0) / dash) % 2 === 0) cell(ctx, x, y, color);
    };

    /** One brick of the finished page, or a plain brick for a moment after it lands. */
    const siteBrick = (i: number, dx: number, dy: number) => {
      const { x, y, row } = slotXY(i);
      const col = i % SITE_COLS;
      if (t - placed[i] < 0.15) return sprite(sc, BRICK_SPRITE, BRICK_PALETTE, x + dx, y + dy);
      const top = (SITE_ROWS - 1 - row) * BRICK;
      for (let yy = 0; yy < BRICK; yy++)
        for (let xx = 0; xx < BRICK; xx++) {
          const c = SITE[top + yy][col * BRICK + xx];
          cell(sc, x + xx + dx, y + yy + dy, colors[c] ?? colors["."]);
        }
    };

    const drawSite = () => {
      sc.clearRect(0, 0, siteCanvas.width, siteCanvas.height);
      // far away: a faint skyline and two slow clouds
      sc.globalAlpha = 0.3;
      for (const b of skyline) {
        for (let y = ground - b.h; y < ground; y++)
          for (let x = b.x; x < b.x + b.w; x++) {
            const window_ = (x - b.x) % 3 === 1 && (ground - y) % 3 === 0 && y > ground - b.h + 1 && x < b.x + b.w - 1;
            if (!window_) cell(sc, x, y, colors.line);
          }
      }
      CLOUDS.forEach((c, i) => {
        const x = ((c.x + t * c.speed) % (W + 14)) - 12;
        sprite(sc, c.shape, { c: colors.line }, x, 5 + i * 7);
      });
      sc.globalAlpha = 1;
      // ground, with a few pebbles
      hline(sc, 0, W - 1, ground, colors.o);
      for (let x = 3; x < W; x += 11) cell(sc, x, ground + 2, colors.line);
      // tower crane: mast, jib, trolley, cable and hook
      const jibY = 2;
      for (let y = jibY; y < ground; y++) {
        cell(sc, mastX, y, colors.crane);
        cell(sc, mastX + 2, y, colors.crane);
        if (y % 3 === 0) cell(sc, mastX + 1, y, colors.crane);
      }
      hline(sc, siteX - 4, W - 1, jibY, colors.crane);
      for (let x = siteX - 4; x < W; x += 3) cell(sc, x, jibY + 1, colors.crane);
      const hx = siteX + SITE_W / 2;
      hline(sc, hx - 2, hx + 1, jibY + 2, colors.T);
      vline(sc, hx, jibY + 3, jibY + 3 + hook - lift, colors.crane);
      const hy = jibY + 4 + hook - lift;
      sprite(sc, ["kkk", ".k.", "kk."], { k: colors.T }, hx - 1, hy);
      // the blueprint of the page being built (dashed), then the bricks already up
      if (lift === 0) {
        hline(sc, siteX, siteX + SITE_W - 1, siteY, colors.line, 2);
        vline(sc, siteX, siteY, ground - 1, colors.line, 2);
        vline(sc, siteX + SITE_W - 1, siteY, ground - 1, colors.line, 2);
      }
      placed.forEach((at, i) => at && siteBrick(i, 0, -lift));
      // the brick pile and the props
      sprite(sc, BRICK_SPRITE, BRICK_PALETTE, pileX, ground - BRICK);
      sprite(sc, BRICK_SPRITE, BRICK_PALETTE, pileX + 2, ground - BRICK * 2 + 1);
      sprite(sc, BARRIER, PROP_PALETTE, 2, ground - BARRIER.length + 1);
      if (showCone) sprite(sc, CONE, PROP_PALETTE, 19, ground - CONE.length + 1);
    };

    const drawActor = () => {
      ac.clearRect(0, 0, actorCanvas.width, actorCanvas.height);
      const by = ground - BUILDER_H + 1 + (pose === "cheer" ? -Math.round(Math.abs(Math.sin(t * 7)) * 3) : 0);
      const walking = pose === "walk" || pose === "carry";
      const step = walking ? Math.floor(walkT * 8) % 4 : 0;
      const legs = walking ? [1, 2, 3, 2][step] : 0;
      const bob = walking && step % 2 === 0 ? -1 : 0;
      const blink = !walking && t % blinkAt < 0.12;
      const shown: Pose = t < waveUntil ? "wave" : pose;
      // while he works, the rest of his stack waits on the ground behind him
      const overhead = shown === "carry";
      const spare = overhead ? 0 : carrying - (inHand ? 1 : 0);
      for (let k = 0; k < spare; k++) {
        sprite(ac, BRICK_SPRITE, BRICK_PALETTE, bx + (face > 0 ? -3 : BUILDER_W - 5) + (k % 2), ground - BRICK * (k + 1));
      }
      sprite(ac, builderFrame(shown, legs, bob, blink), BUILDER_PALETTE, bx, by, face < 0);
      // the stack over his head while he walks
      if (overhead) {
        for (let k = 0; k < carrying; k++) {
          const x = bx + (face > 0 ? 4 : BUILDER_W - 4 - BRICK) + (k % 2 ? 1 : 0);
          sprite(ac, BRICK_SPRITE, BRICK_PALETTE, x, by + CARRY_HANDS_Y + bob - BRICK + 1 - k * BRICK);
        }
      }
      // the brick in his hands
      if (inHand && shown === "place") {
        sprite(ac, BRICK_SPRITE, BRICK_PALETTE, bx + (face > 0 ? 13 : BUILDER_W - 13 - BRICK), ground - BRICK);
      }
      if (inHand && shown === "toss") sprite(ac, BRICK_SPRITE, BRICK_PALETTE, bx + 12, by - 1);
      for (const f of flying) {
        const k = Math.min(1, f.t / f.dur);
        const x = f.x0 + (f.x1 - f.x0) * k;
        const y = f.y0 + (f.y1 - f.y0) * k - 12 * 4 * k * (1 - k);
        sprite(ac, BRICK_SPRITE, BRICK_PALETTE, x, y);
      }
      for (const d of dust) cell(ac, d.x, d.y, colors.m);
      // a speech bubble with one of piixpal's icons
      if (bubble && t < bubble.until) {
        const icon = ICONS[bubble.icon];
        const w = icon[0].length;
        const h = icon.length;
        const x = Math.round(bx + BUILDER_W / 2 - w / 2 - 1);
        const y = Math.round(by - h - 4);
        for (let yy = -1; yy <= h; yy++)
          for (let xx = -1; xx <= w; xx++) {
            const edge = yy === -1 || yy === h || xx === -1 || xx === w;
            const corner = (yy === -1 || yy === h) && (xx === -1 || xx === w);
            if (!corner) cell(ac, x + xx, y + yy, edge ? "#1b1226" : "#fffdf8");
          }
        cell(ac, x + Math.floor(w / 2), y + h + 1, "#1b1226");
        sprite(ac, icon, ICON_PALETTE, x, y);
      }
    };

    const draw = () => {
      drawSite();
      drawActor();
    };

    // ---------- the plan for the next brick (or the upload, when the page is done) ----------
    const plan = () => {
      stepT = 0;
      if (next >= placed.length) {
        // done: a cheer, then he waves it off and watches the crane (plan() runs again when it's back)
        queue = [
          { kind: "do", run: () => (bubble = { icon: "star", until: t + 1.2 }) },
          { kind: "pause", pose: "cheer", dur: 1.2, face: 1 },
          { kind: "pause", pose: "wave", dur: 0.8 },
          { kind: "pause", pose: "idle", dur: 60 },
        ];
        upload();
        return;
      }
      // one trip: 2 or 3 bricks (fewer if that's all that's left), in building order
      const n = Math.min(TRIPS[trip % TRIPS.length], placed.length - next);
      const slots = Array.from({ length: n }, (_, k) => next + k);
      const pick = pileX + 7;
      if (Math.random() < 0.15) bubble = { icon: "note", until: t + 1.2 }; // whistling on the way
      queue = [
        { kind: "walk", to: pick, face: -1 },
        { kind: "pause", pose: "place", dur: 0.25, face: -1 },
        { kind: "do", run: () => (carrying = n) },
      ];
      for (const i of slots) {
        const { x, y, row } = slotXY(i);
        queue.push({ kind: "walk", to: row === 0 ? x - 13 : x - 18, face: 1 });
        if (row === 0) {
          // set it down in its place, then one tap of the hammer
          queue.push(
            { kind: "do", run: () => (inHand = true) },
            { kind: "pause", pose: "place", dur: 0.2, face: 1 },
            {
              kind: "do",
              run: () => {
                inHand = false;
                carrying--;
                land(i);
              },
            },
            { kind: "pause", pose: "hammerUp", dur: 0.1 },
            { kind: "pause", pose: "hammerDown", dur: 0.12 }
          );
        } else {
          // toss it up (he doesn't wait for it to land before the next one)
          queue.push(
            { kind: "do", run: () => (inHand = true) },
            { kind: "pause", pose: "toss", dur: 0.12, face: 1 },
            {
              kind: "do",
              run: () => {
                inHand = false;
                carrying--;
                flying.push({ slot: i, x0: bx + 12, y0: ground - BUILDER_H, x1: x, y1: y, t: 0, dur: 0.42 });
              },
            },
            { kind: "pause", pose: "toss", dur: 0.18 }
          );
        }
      }
      queue.push({ kind: "pause", pose: "idle", dur: 0.1 }, { kind: "do", run: () => plan() });
      next += n;
      trip++;
    };

    const land = (i: number) => {
      placed[i] = t;
      const { x, y } = slotXY(i);
      for (let k = 0; k < 6; k++)
        dust.push({ x: x + Math.random() * BRICK, y: y + BRICK - 1, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20, t: 0 });
    };

    /** The crane lowers its hook, takes the finished page up and out of the frame, and comes back. */
    let uploading = 0; // 0 = no, 1 = hook going down, 2 = lifting, 3 = hook coming back
    const upload = () => {
      uploading = 1;
    };
    const stepUpload = (dt: number) => {
      const down = siteY - 9; // hook just above the page (it's 3 pixels tall, under a 4-pixel jib)
      if (uploading === 1) {
        hook = Math.min(down, hook + dt * 36);
        if (hook >= down) uploading = 2;
      } else if (uploading === 2) {
        lift += dt * (16 + lift); // slow at first, then away it goes
        if (lift > ground + 4) {
          placed.fill(0);
          next = 0;
          trip = 0;
          lift = 0;
          hook = -8;
          uploading = 3;
          bubble = { icon: "up", until: t + 1 };
        }
      } else if (uploading === 3) {
        hook = Math.min(hookRest(), hook + dt * 30);
        if (hook >= hookRest()) {
          uploading = 0;
          queue = [];
          plan();
        }
      }
    };

    // ---------- time ----------
    const update = (dt: number) => {
      t += dt;
      if (t > blinkAt + 0.2) blinkAt = t + 2 + Math.random() * 3;
      dust = dust.filter((d) => (d.t += dt) < 0.45);
      for (const d of dust) {
        d.vy += 60 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      flying = flying.filter((f) => {
        f.t += dt;
        if (f.t < f.dur) return true;
        land(f.slot);
        return false;
      });
      if (uploading) stepUpload(dt);
      if (t < waveUntil) return; // he stops to wave
      let left = dt;
      while (left > 0 && queue.length) {
        const s = queue[0];
        if (s.kind === "do") {
          queue.shift();
          s.run();
          continue;
        }
        if (s.kind === "walk") {
          face = s.face;
          pose = carrying ? "carry" : "walk";
          walkT += left;
          const d = s.to - bx;
          const move = WALK_SPEED * left;
          if (Math.abs(d) <= move) {
            bx = s.to;
            left -= Math.abs(d) / WALK_SPEED;
            queue.shift();
          } else {
            bx += Math.sign(d) * move;
            left = 0;
          }
          continue;
        }
        pose = s.pose;
        if (s.face) face = s.face;
        stepT += left;
        if (stepT >= s.dur) {
          left = stepT - s.dur;
          stepT = 0;
          queue.shift();
        } else left = 0;
      }
      if (!queue.length && !uploading) pose = "idle";
    };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < FRAME_MS) return;
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      update(dt);
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (!still && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    const start = () => {
      layout();
      readColors();
      placed.fill(0);
      next = 0;
      lift = 0;
      uploading = 0;
      flying = [];
      carrying = 0;
      inHand = false;
      trip = 0;
      if (still) {
        // a still picture: two rows up, the builder resting by the page
        for (let i = 0; i < SITE_COLS * 2 - 1; i++) placed[i] = -1;
        bx = siteX - 18;
        face = 1;
        pose = "idle";
      } else {
        bx = pileX + 7;
        queue = [];
        plan();
      }
      draw();
    };

    // click / tap him and he stops to wave
    const onDown = (e: PointerEvent) => {
      if (still) return;
      const r = box.getBoundingClientRect();
      const scale = U / (window.devicePixelRatio || 1);
      const px = (e.clientX - r.left - ox / (window.devicePixelRatio || 1)) / scale;
      const py = (e.clientY - r.top - oy / (window.devicePixelRatio || 1)) / scale;
      const top = ground - BUILDER_H;
      if (px > bx - 4 && px < bx + BUILDER_W + 4 && py > top - 6 && py < ground + 2) {
        waveUntil = t + 1;
        bubble = { icon: "hi", until: t + 1 };
      }
    };

    start();
    const ro = new ResizeObserver(start);
    ro.observe(box);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    io.observe(box);
    const mo = new MutationObserver(() => {
      readColors();
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    document.addEventListener("visibilitychange", run);
    box.addEventListener("pointerdown", onDown);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", run);
      box.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label="A little pixel builder putting up a new project page, brick by brick"
      className="absolute inset-0 bg-[var(--panel)]"
    >
      <canvas ref={siteRef} className="media-muted absolute inset-0 h-full w-full" />
      <canvas ref={actorRef} className="absolute inset-0 h-full w-full [filter:var(--piix-outline,none)]" />
    </div>
  );
}
