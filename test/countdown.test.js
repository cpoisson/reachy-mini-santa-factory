import { test } from "node:test";
import assert from "node:assert/strict";
import { christmasCountdown, dayBefore } from "../web/factory/countdown.js";

const on = (y, m, d, h = 10) => christmasCountdown(new Date(y, m - 1, d, h));

test("counts the days left before Christmas", () => {
  assert.deepEqual(on(2026, 12, 12), { kind: "days", days: 13 });
  assert.deepEqual(on(2026, 12, 23), { kind: "days", days: 2 });
  assert.deepEqual(on(2026, 12, 1), { kind: "days", days: 24 });
  assert.deepEqual(on(2026, 11, 25), { kind: "days", days: 30 });
});

test("the time of day does not change the count", () => {
  assert.deepEqual(on(2026, 12, 12, 0), on(2026, 12, 12, 23));
});

test("24 December is tonight, 25 December is Christmas", () => {
  assert.deepEqual(on(2026, 12, 24, 0), { kind: "tonight" });
  assert.deepEqual(on(2026, 12, 24, 23), { kind: "tonight" });
  assert.deepEqual(on(2026, 12, 25), { kind: "christmas" });
});

test("after the 25th it counts to the next Christmas, across the new year", () => {
  assert.deepEqual(on(2026, 12, 26), { kind: "days", days: 364 });
  assert.deepEqual(on(2026, 12, 31), { kind: "days", days: 359 });
  assert.deepEqual(on(2027, 1, 1), { kind: "days", days: 358 });
  // 2028 is a leap year: one more day before its Christmas
  assert.deepEqual(on(2027, 12, 26), { kind: "days", days: 365 });
  assert.deepEqual(on(2028, 3, 1), { kind: "days", days: 299 });
});

test("the day before crosses months and years", () => {
  const d = dayBefore(new Date(2027, 0, 1, 9));
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 11, 31]);
  assert.deepEqual(christmasCountdown(dayBefore(new Date(2026, 11, 25))), { kind: "tonight" });
});
