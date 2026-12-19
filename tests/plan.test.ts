import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, queue, type Progress } from "../lib/plan";
import { demo, kit } from "../lib/domain";
const today = "2026-12-31",
  items = demo.items;
const base: Progress = {
  exam: "2027-01-02",
  minutes: 10,
  attempts: [],
  done: [],
  again: [],
};
const missed = { ...base, attempts: [{ id: 2, at: 1, ok: false }] };
test("valid backup and baseline", () => {
  kit.parse(demo);
  assert.match(plan(base, items, today).tasks[0].action, /baseline/);
  assert.equal(plan(base, [], today).tasks.length, 0);
});
test("priority, recheck, completion, new evidence, chapter isolation", () => {
  const { tasks } = plan(missed, items, today);
  assert.equal(tasks[0].id, 2);
  assert.equal(tasks.find((t) => t.action === "Recheck")?.date, "2027-01-01");
  const done = [tasks[0].key];
  assert.ok(plan({ ...missed, done }, items, today).tasks[0].finished);
  const attempts = [
    ...missed.attempts,
    { id: 1, at: 2, ok: false },
    { id: 2, at: 3, ok: false },
    { id: 0, at: 4, ok: false },
  ];
  assert.deepEqual(
    queue(attempts).map((w) => w.id),
    [2, 0, 1],
  );
  assert.equal(
    plan({ ...missed, done, attempts }, items, today).tasks[0].finished,
    false,
  );
  assert.equal(plan(base, items, today).tasks[0].id, 0);
  assert.equal(
    queue([...missed.attempts, { id: 2, at: 5, ok: true }]).length,
    0,
  );
});
test("short budget, same names, deadlines, validation", () => {
  for (const minutes of [4, 5.5, 121])
    assert.throws(() => plan({ ...base, minutes }, items, today));
  for (const exam of ["2026-12-30", "2027-02-31", ""])
    assert.throws(() => plan({ ...base, exam }, items, today));
  const result = plan({ ...missed, exam: today, minutes: 5 }, items, today);
  assert.equal(result.tasks.length, 1);
  assert.equal(result.pending.length, 3);
  const { tasks } = plan(
    { ...missed, minutes: 5 },
    items.map((i) => ({ ...i, topic: "same" })),
    today,
  );
  assert.equal(new Set(tasks.map((t) => t.date)).size, tasks.length);
  assert.equal(new Set(tasks.map((t) => t.key)).size, tasks.length);
});
