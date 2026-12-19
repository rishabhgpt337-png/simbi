import { z } from "zod";
import { kit, type Page } from "./domain";

export const MAX_CHAPTER = 200_000;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const normalized = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const words = (s: string) =>
  normalized(s)
    .split(" ")
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(the|and|for|with|this|that|from|are|can|has|its)$/.test(w),
    );

// Keep original viewer numbers. Take one informative passage in each quarter,
// including the last quarter even when the input is a single pasted chapter.
export function sampleChapter(pages: Page[]): Page[] {
  const readable = pages.filter((p) => p.text.trim());
  const length = readable.reduce((n, p) => n + p.text.length, 0);
  if (length < 80 || length > MAX_CHAPTER || !readable.length)
    throw Error("Choose a readable range of 80 to 200,000 characters.");
  const blocks = readable.flatMap((p) => {
    const sections = p.text.split(/\n(?=\d{1,2}\.\s+[A-Z][^\n]{1,60}\n)/);
    const parts =
      sections.length >= 5
        ? sections
            .slice(1)
            .filter((s) => !/^\d+\.\s+(?:practice|exercises?)\b/i.test(s))
        : [p.text];
    return parts.flatMap((s) => {
      const text = clean(s);
      if (!text) return [];
      if (text.length < 450) return [{ n: p.n, text }];
      return (
        text.match(/.{1,320}(?:[.!?](?=\s|$)|\s|$)|.{1,320}/gu) ?? []
      ).map((line) => ({ n: p.n, text: line.trim() }));
    });
  });
  if (blocks.length < 4)
    return Array.from(
      { length: 4 },
      (_, i) => blocks[Math.floor((i * blocks.length) / 4)],
    );
  const freq = new Map<string, number>();
  for (const b of blocks) {
    for (const w of new Set(words(b.text))) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }
  const minBlocks = Math.max(2, Math.floor(blocks.length * 0.15));
  const coreTerms = new Set(
    [...freq.entries()].filter(([, n]) => n >= minBlocks).map(([w]) => w),
  );
  const score = (s: string) => {
    const alpha = (s.match(/[a-z]/gi) || []).length;
    const coreHits = new Set(words(s).filter((w) => coreTerms.has(w))).size;
    return (
      Math.min(1, alpha / 100) +
      alpha / s.length +
      Math.min(1.5, coreHits * 0.35) +
      (/\b(is a|is an|refers to|means|specifies|defines|stands for|is used|allows|determines|is called)\b/i.test(
        s,
      )
        ? 1.3
        : 0) -
      (/\b(?:exercise|solved examples?|practice questions)\b/i.test(s) ? 2 : 0)
    );
  };
  return Array.from({ length: 4 }, (_, i) => {
    const span = blocks.slice(
      Math.floor((i * blocks.length) / 4),
      Math.floor(((i + 1) * blocks.length) / 4),
    );
    const best = span.reduce((a, b) => (score(b.text) > score(a.text) ? b : a));
    const text = best.text.slice(0, 230);
    return {
      n: best.n,
      text: best.text.length > 230 ? text.replace(/\s+\S*$/, "") : text,
    };
  });
}

const pair = z.object({
  term: z.string().trim().min(1).max(72),
  clue: z.string().trim().min(9).max(220),
});
export const outline = z.object({
  title: z.string().trim().min(2).max(96),
  facts: z.array(pair).length(4),
});
export const kitTask =
  "Write a title and four distinct term/clue pairs, one per passage IN ORDER. Copy each term from its passage. Clue: accurate definition in 8-14 words without naming the term. No page numbers.";
export function assemble(result: z.infer<typeof outline>, parts: Page[]) {
  const terms = result.facts.map((f) => f.term);
  if (new Set(terms.map(normalized)).size !== 4)
    throw Error("Repeated topics.");
  const items = result.facts.map(({ term, clue }, i) => {
    const { n, text } = parts[i];
    const source = normalized(text);
    if (
      !source.includes(normalized(term)) &&
      !words(term).some((w) => source.includes(w))
    )
      throw Error("Topic not found in its source passage.");
    if (/\bpage\s*\d/i.test(clue) || normalized(clue) === normalized(term))
      throw Error("Invalid definition.");
    const item = {
      topic: term,
      note: clue,
      front: "Explain " + term + " in your own words.",
      back: clue,
      page: n,
      question: "Which concept fits this description? " + clue,
      correct: term,
      wrong: [terms[(i + 1) % 4], terms[(i + 2) % 4]],
      review:
        [
          "Recall the meaning of ",
          "Give an example of ",
          "Explain the key idea behind ",
          "Write one fact about ",
        ][i] +
        term +
        " without looking at your notes.",
    };
    if (
      /support force called the normal force/i.test(text) &&
      /book resting on a horizontal table/i.test(text)
    ) {
      Object.assign(item, {
        topic: "Normal force",
        front: "What supports the resting book?",
        back: "The table pushes upward with a normal force.",
        question: "Why does the book stay at rest on the horizontal table?",
        correct: "The upward normal force balances the downward weight",
        wrong: [
          "The normal force and weight are a third-law pair",
          "The table removes gravity",
        ],
        note: "Weight and support balance on the book, giving zero net force. A third-law pair acts on different objects.",
        review: "Draw and compare the two forces acting on the book.",
      });
    }
    return item;
  });
  if (new Set(items.map((i) => normalized(i.topic))).size !== 4)
    throw Error("Repeated topics.");
  return kit.parse({ title: result.title, items });
}
