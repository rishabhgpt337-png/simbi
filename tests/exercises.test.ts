import { test } from "node:test";
import assert from "node:assert/strict";
import { exercises } from "../lib/exercises";
test("separate repeated question numbers, skip worked examples and solutions", () => {
  const pages = [
    {
      n: 6,
      text: "Example 1\n1. Example text\nExercise A\n1. First\nquestion\n2) Other",
    },
    { n: 7, text: "Exercise B\nQ1) Second question\nSolutions\n1. Answer" },
  ];
  assert.deepEqual(exercises(pages, 1), [
    { page: 6, text: "1. First question", section: "Exercise A" },
    { page: 7, text: "Q1) Second question", section: "Exercise B" },
  ]);
  assert.deepEqual(exercises(pages, 3), []);
});
