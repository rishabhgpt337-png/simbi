import { test } from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { POST } from "../app/api/route";
const pack =
  process.env.BOOK1_DIR ||
  join(homedir(), "Downloads/StudyFold-V4/StudyFold-V4/Book1-Local");
function read(chapter: string, q: string, op = "book") {
  return JSON.parse(
    execFileSync("python", ["-I", "source.py", "book"], {
      input: JSON.stringify({ op, chapter, q }),
      encoding: "utf8",
    }),
  );
}
test(
  "private book index is chapter scoped",
  { skip: !existsSync(pack) },
  () => {
    assert.equal(read("", "", "chapters").length, 9);
    assert.equal(
      read("I-04", "Answer exercise question 1 in brief.", "lookup").length,
      3,
    );
    assert.ok(read("I-04", "HTML").length > 0);
    assert.ok(read("II-04", "8051").length > 0);
    assert.equal(read("I-04", "8051").length, 0);
    assert.equal(read("II-04", "HTML").length, 0);
    assert.equal(read("I-04", "photosynthesis").length, 0);
  },
);
test("requests outside the local workspace cannot generate", async () => {
  for (const origin of ["https://example.org", ""]) {
    const response = await POST(
      new Request("http://localhost:3000/api", {
        method: "POST",
        headers: { host: "localhost:3000", origin, "x-studyfold": "local" },
      }),
    );
    assert.equal(response.status, 403);
  }
});
