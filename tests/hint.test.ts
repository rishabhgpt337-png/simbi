import { test } from "node:test";
import assert from "node:assert/strict";
import { hint, pythonSense, excerpt } from "../lib/hint";

const question = "What is Python?";
const wildlife = [
  { scan_page: 3, text: "A python is a snake that coils around prey." },
];
test("explicit wording outranks chapter or uploaded subject", () => {
  assert.equal(pythonSense(question, []), "ambiguous");
  assert.equal(pythonSense(question, [], "I-04"), "programming");
  assert.equal(pythonSense(question, wildlife), "reptiles");
  assert.equal(
    pythonSense("What is Python programming?", wildlife),
    "programming",
  );
  assert.equal(pythonSense("What is a python snake?", [], "I-04"), "reptiles");
  assert.equal(excerpt("What is photosynthesis?", wildlife), undefined);
});
test("one inference per ordinary hint, none for clarification; filter misleading responses", async (t) => {
  const outputs = [
    "Consider a snake moving.",
    "Trace a variable.",
    "Check if x = 5.",
    "Notice the forces balance.",
    "Compare leaves grown in light and shade.",
  ];
  const calls: {
    think: boolean;
    stream: boolean;
    options: { num_predict: number };
    messages: { content: string }[];
  }[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      calls.push(JSON.parse(String(options.body)));
      return Response.json({
        done: true,
        message: { content: JSON.stringify({ hint: outputs.shift() }) },
      });
    },
  );
  const clarify = await hint(question, []);
  assert.equal(clarify.kind, "clarify");
  assert.match(clarify.answer, /programming language.*snake/);
  assert.equal(calls.length, 0);
  const explicit = "What is Python programming?";
  assert.match((await hint(explicit, [])).answer, /print/);
  assert.equal(JSON.parse(calls[0].messages[1].content).q, explicit);
  assert.match((await hint("What is a python snake?", [])).answer, /coils/);
  assert.equal(
    (await hint("Solve 3x + 5 = 20", [])).answer,
    "Subtract 5 from both sides.",
  );
  assert.match(
    (await hint("Why does a book stay still on a table?", [])).answer,
    /weight.*support/,
  );
  const bio = await hint("What is photosynthesis?", wildlife);
  assert.deepEqual(bio.refs, []);
  assert.equal(calls.length, 5);
  assert.ok(
    calls.every((c) => !c.think && !c.stream && c.options.num_predict === 48),
  );
});

test("selected material is bounded and only the used page gets cited", async (t) => {
  let used = true;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      const data = JSON.parse(body.messages[1].content);
      assert.equal(data.excerpt, "HTML uses anchor tags for links.");
      return Response.json({
        done: true,
        message: {
          content: JSON.stringify({
            used,
            hint: "Look at the destination attribute in the anchor tag.",
          }),
        },
      });
    },
  );
  const pages = [
    { scan_page: 9, text: "Contents" },
    {
      scan_page: 15,
      text: "HTML uses anchor tags for links. Another unrelated sentence.",
    },
  ];
  assert.deepEqual((await hint("How do HTML links work?", pages)).refs, [15]);
  used = false;
  assert.deepEqual((await hint("How do HTML links work?", pages)).refs, []);
});
