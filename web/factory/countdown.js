// How many days until Christmas, from a local date: what the tear-off calendars show. Pure, no
// three.js, so the tests can run it in Node.
//
// → { kind: "days", days } (days ≥ 2), { kind: "tonight" } on 24 December, { kind: "christmas" }
// on 25 December. After the 25th it counts to the next Christmas.

const DAY = 24 * 60 * 60 * 1000;

export function christmasCountdown(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
  if (m === 11 && d === 24) return { kind: "tonight" };
  if (m === 11 && d === 25) return { kind: "christmas" };
  const target = new Date(m === 11 && d > 25 ? y + 1 : y, 11, 25);
  // both at local midnight; rounding absorbs a daylight-saving hour
  const days = Math.round((target - new Date(y, m, d)) / DAY);
  return { kind: "days", days };
}

// The day before `date`, at the same local time of day (for the page that tears off).
export function dayBefore(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, date.getHours(), date.getMinutes());
}
