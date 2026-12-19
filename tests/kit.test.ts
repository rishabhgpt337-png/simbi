import { test } from "node:test";
import assert from "node:assert/strict";
import { assemble, sampleChapter, outline } from "../lib/kit";
import { generate, type Timings } from "../lib/model";
const facts = ["Mercury", "Venus", "Earth", "Mars"].map((term, i) => ({
  term,
  clue: "Planet number " + (i + 1) + " from the Sun.",
}));
const data = { title: "Planets", facts };
const pages = facts.map(({ term, clue }, i) => ({
  n: i + 7,
  text: term + " is the " + clue,
}));
test("long selection retains early and late viewer numbers, bounded source, skips blank pages", () => {
  const pages = Array.from({ length: 40 }, (_, i) => ({
    n: 132 + i,
    text:
      i === 9
        ? ""
        : "This is a science lesson about motion and forces. ".repeat(42),
  }));
  const parts = sampleChapter(pages);
  assert.equal(parts.length, 4);
  assert.ok(parts[0].n < 142 && parts[3].n >= 162);
  assert.ok(parts.every((p) => p.text.length > 0 && p.text.length <= 230));
  assert.throws(() => sampleChapter([{ n: 1, text: "  " }]));
  assert.throws(() => sampleChapter([{ n: 1, text: "x".repeat(200001) }]));
});
test("four source-bound notes, recall cards, distinct choices and revision pointers", () => {
  const result = assemble(outline.parse(data), pages);
  assert.deepEqual(
    result.items.map((i) => i.page),
    [7, 8, 9, 10],
  );
  for (const i of result.items) {
    assert.ok(i.front && i.back && i.note && i.review && i.question);
    assert.equal(new Set([...i.wrong, i.correct]).size, 3);
  }
  assert.throws(() =>
    assemble({ ...data, facts: [...facts.slice(0, 3), facts[0]] }, pages),
  );
  assert.throws(() => assemble(data, [...pages].reverse()));
});
test("single bounded model request, at most one malformed retry, never substitute sample data", async (t) => {
  let count = 0;
  const timings: Timings = {};
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const opts = JSON.parse(String(init.body));
      assert.equal(opts.think, false);
      assert.equal(opts.stream, false);
      assert.ok(opts.options.num_predict <= 320);
      assert.ok(init.signal);
      count++;
      return Response.json({
        load_duration: 1000000,
        prompt_eval_duration: 2000000,
        eval_duration: 3000000,
        done: true,
        message: { content: count === 2 ? JSON.stringify(data) : "{}" },
      });
    },
  );
  const result = await generate(pages, timings);
  assert.equal(result.title, data.title);
  assert.equal(count, 2);
  assert.equal(timings.attempts, 2);
  assert.equal(timings.decode, 6);
  await assert.rejects(generate(pages), /incomplete/);
  assert.equal(count, 4);
  await assert.rejects(generate(pages, {}, AbortSignal.abort()), /timed out/);
  assert.equal(count, 4);
});
