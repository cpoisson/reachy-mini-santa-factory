// sleigh: pack the sleigh. The load bay is a small grid, three columns wide (the three places: left,
// middle, right) and `rows` high. Presents of different shapes come one at a time and wait above
// the bay, with no clock: the children say where each one goes and it falls there. A full row is
// strapped. A present that lands across uneven columns leaves a hole under it: never a failure, a
// helper hops in and fills it. The bay always ends full; with no hole at all it is a perfect bay.
// The presents of a game are cut out of a full bay, so they always fit with no hole.

import { worry, letterBeat, badge } from "./thread.js";

export const COLS = 3;

/**
 * The shapes, each with a flat bottom: `heights[dx]` cells in each of its columns, from its base.
 * `ell` is an L (its tall side on the left), `jay` its mirror.
 */
export const SHAPES = {
  cube: [1],
  tall: [2],
  wide: [1, 1],
  big: [2, 2],
  ell: [2, 1],
  jay: [1, 2],
};
const WEIGHTS = { cube: 2, tall: 3, wide: 3, big: 2, ell: 2, jay: 2 };
const AT_MOST = { big: 1, cube: 3 };
const TRIES = 60;
/** Who fills a hole, in turn. */
export const HELPERS = ["elf", "penguin"];

/**
 * Where `shape` lands with its left edge in column `col`, on columns `heights` high: its base `row`,
 * the `holes` it leaves under it (`[{ col, row }]`), and whether it `fits` under the top of the bay.
 */
export function landing(heights, shape, col, rows) {
  const hs = SHAPES[shape] ?? [];
  const under = hs.map((_, dx) => heights[col + dx]);
  if (hs.length === 0 || under.some((h) => h === undefined)) return { row: 0, holes: [], fits: false };
  const row = Math.max(...under);
  const holes = [];
  under.forEach((h, dx) => {
    for (let r = h; r < row; r++) holes.push({ col: col + dx, row: r });
  });
  return { row, holes, fits: hs.every((h) => row + h <= rows) };
}

/**
 * The places offered for `shape`: `[{ pick, col, row, holes }]`. A present one column wide goes
 * left, middle or right; a wider one against the left side or against the right side. A place
 * where it would stick out of the bay is not offered.
 */
export function options(heights, shape, rows, picks) {
  const wide = (SHAPES[shape]?.length ?? 1) > 1;
  const places = wide ? [[0, picks[0]], [COLS - 2, picks[COLS - 1]]] : picks.slice(0, COLS).map((p, i) => [i, p]);
  const out = [];
  for (const [col, pick] of places) {
    const { row, holes, fits } = landing(heights, shape, col, rows);
    if (fits) out.push({ pick, col, row, holes });
  }
  return out;
}

/** The columns once `shape` stands at `col`: every column under it is filled up to its top. */
export function stack(heights, shape, col, row) {
  const next = [...heights];
  SHAPES[shape].forEach((h, dx) => { next[col + dx] = row + h; });
  return next;
}

/** One full bay cut into presents, from the bottom up: `[{ shape, col, row }]`. */
function tiling(rows, randInt) {
  const heights = Array(COLS).fill(0);
  const used = {};
  const pieces = [];
  while (Math.min(...heights) < rows) {
    const row = Math.min(...heights);
    const col = heights.indexOf(row); // the lowest free cell, the leftmost one: all is full under it
    let fit = Object.keys(SHAPES).filter((s) =>
      (used[s] ?? 0) < (AT_MOST[s] ?? Infinity) && SHAPES[s].every((h, dx) => heights[col + dx] === row && row + h <= rows));
    if (fit.length === 0) fit = ["cube"];
    const bag = fit.flatMap((s) => Array(WEIGHTS[s]).fill(s));
    const shape = bag[randInt(bag.length)];
    used[shape] = (used[shape] ?? 0) + 1;
    pieces.push({ shape, col, row });
    SHAPES[shape].forEach((h, dx) => { heights[col + dx] = row + h; });
  }
  return pieces;
}

/** An order in which every present finds all it stands on already there; never sorted by size. */
function dropOrder(pieces, randInt) {
  const cell = new Map();
  pieces.forEach((p, i) => SHAPES[p.shape].forEach((h, dx) => {
    for (let r = 0; r < h; r++) cell.set(`${p.col + dx},${p.row + r}`, i);
  }));
  const needs = pieces.map((p) => (p.row === 0 ? [] : SHAPES[p.shape].map((_, dx) => cell.get(`${p.col + dx},${p.row - 1}`))));
  const done = new Set();
  const order = [];
  while (order.length < pieces.length) {
    let ready = pieces.map((_, i) => i).filter((i) => !done.has(i) && needs[i].every((j) => done.has(j)));
    const last = order[order.length - 1]?.shape;
    const other = ready.filter((i) => pieces[i].shape !== last); // not the same present twice in a row, when it can be helped
    if (other.length) ready = other;
    const i = ready[randInt(ready.length)];
    done.add(i);
    order.push(pieces[i]);
  }
  return order;
}

/**
 * The presents of one game, in the order they come: `[{ shape, col, row }]`, `col` and `row` being
 * where each one goes in the bay they were cut from. Dropped there in that order they fill the bay
 * with no hole. Between half and two thirds as many presents as cells, of four shapes at least,
 * when the dice allow it.
 */
export function makeLoad(rows, randInt) {
  const cells = COLS * rows;
  const [fewest, most] = [Math.ceil(cells / 2), Math.ceil((cells * 2) / 3)];
  let pieces = [];
  for (let i = 0; i < TRIES; i++) {
    pieces = tiling(rows, randInt);
    const kinds = new Set(pieces.map((p) => p.shape)).size;
    if (pieces.length >= fewest && pieces.length <= most && kinds >= Math.min(4, rows)) break;
  }
  return dropOrder(pieces, randInt);
}

export async function playSleigh(ctx, cfg) {
  await ctx.act("goTo", "sleigh");
  await worry(ctx, cfg, "sleigh"); // Comète is afraid of being late
  if (cfg.intro) await ctx.say("sleigh_intro");
  const rows = cfg.rows;
  const direct = Boolean(cfg.direct); // by voice: the place said is where it falls, at once
  const picks = ctx.pickIds;
  let queue = makeLoad(rows, ctx.randInt).map((p) => p.shape);
  let heights = Array(COLS).fill(0);
  let strapped = 0;
  let holes = 0;
  let placed = 0;
  let duckDone = false;
  let toldGo = false;
  const duckAfter = 2 + ctx.randInt(2); // Micro Duck's gag comes after the second or the third present
  const full = () => Math.min(...heights) >= rows;
  const fits = (s) => options(heights, s, rows, picks).length > 0;
  async function duckGag() {
    duckDone = true;
    ctx.look("screen");
    await ctx.together(ctx.act("duck", "parcel"), ctx.say("duck_parcel"));
    ctx.look("front");
  }
  ctx.fx("setPicks", null);
  ctx.fx("setCount", { n: 0, total: rows });
  await ctx.act("sleighBay", rows);
  while (!full()) {
    // once the queue is empty (the helpers took some room), small presents come until the bay is full
    const shape = queue.shift() ?? "cube";
    const offered = options(heights, shape, rows, picks);
    ctx.fx("setPicks", null);
    if (offered.length === 0) {
      // it fits nowhere any more: it waits for the next trip, with those that will not fit either
      queue = queue.filter(fits);
      await ctx.act("sleighPiece", shape, [], null);
      await ctx.together(ctx.act("sleighAside"), ctx.say("sleigh_aside"));
      continue;
    }
    await ctx.turn.begin();
    await ctx.act("sleighPiece", shape, offered.map(({ pick, col, row }) => ({ pick, col, row })), queue[0] ?? null);
    // which places: three for a present one column wide, the two sides for a wider one. Said for
    // the first present only; a silence brings back the one of the present waiting.
    const ask = SHAPES[shape].length > 1 ? "sleigh_side" : "sleigh_where";
    if (placed === 0) await ctx.say(ask);
    const allowed = offered.map((o) => o.pick);
    let chosen = null;
    if (direct) chosen = await ctx.pick(allowed, { stuck: ask });
    else {
      // a pick carries the present above that place; Go, or the same pick again, lets it fall
      let aimed = null;
      ctx.fx("setPicks", allowed);
      while (chosen === null) {
        const x = await ctx.awaitInput((i) => (i.type === "pick" && allowed.includes(i.id)) || (i.type === "go" && aimed !== null), {
          prompt: aimed === null ? null : "go",
          stuck: aimed === null ? ask : "sleigh_go",
          verdict: (i) => (i.type === "pick"
            ? (picks.includes(i.id) ? (allowed.includes(i.id) ? "ok" : "not_now") : "unknown")
            : i.type === "go" && aimed !== null ? "ok" : "not_now"),
        });
        if (x.type === "go" || x.id === aimed) chosen = aimed;
        else {
          aimed = x.id;
          ctx.fx("sleighAim", aimed);
          if (!toldGo) {
            toldGo = true;
            await ctx.say("sleigh_go");
          }
        }
      }
    }
    ctx.fx("setPicks", null);
    const at = offered.find((o) => o.pick === chosen);
    await ctx.act("sleighDrop", chosen);
    heights = stack(heights, shape, at.col, at.row);
    placed++;
    if (at.holes.length > 0) {
      // a hole under it: somebody hops in to hold it. Never a failure.
      const who = HELPERS[holes % HELPERS.length];
      holes++;
      await ctx.together(ctx.act("sleighFill", at.holes, who), ctx.say(`sleigh_hole_${who}`));
    }
    const fullRows = Math.min(...heights);
    if (fullRows > strapped) {
      const done = Array.from({ length: fullRows - strapped }, (_, i) => strapped + i);
      strapped = fullRows;
      ctx.fx("setCount", { n: strapped, total: rows });
      await ctx.together(ctx.act("sleighRow", done), ctx.say("sleigh_row"));
    } else if (at.holes.length === 0) {
      await ctx.sometimes("sleigh_fit");
    }
    ctx.turn.next();
    if (!duckDone && placed >= duckAfter && !full()) await duckGag();
  }
  ctx.fx("setPicks", null);
  if (!duckDone) await duckGag();
  // not one hole: the perfect bay
  if (holes === 0) await ctx.together(ctx.act("sleighPerfect"), ctx.say("sleigh_perfect"));
  // The Story: Comète weighs the mystery letter; Micro Duck catches it, gently.
  await letterBeat(ctx, cfg, "sleigh");
  await badge(ctx, cfg, "sleigh");
  await ctx.together(ctx.act("sleighReady"), ctx.say("sleigh_done"));
  await ctx.act("celebrate");
}
