import { z } from "zod";
const line = z.string().trim().min(1).max(600);
export const page = z.object({
  n: z.int().positive(),
  text: z.string().max(14000),
});
export const card = z.object({ front: line, back: line });
export const item = card.extend({
  topic: line,
  note: line,
  page: z.int().positive(),
  question: line,
  correct: line,
  wrong: z.array(line).length(2),
  review: line,
});
export const kit = z.object({ title: line, items: z.array(item).length(4) });
export type Kit = z.infer<typeof kit>;
export type Page = z.infer<typeof page>;
export type Card = z.infer<typeof card>;
export const demo: Kit = {
  title: "Forces and Motion",
  items: [
    {
      topic: "Net force",
      page: 1,
      note: "Add the forces on one object, accounting for direction.",
      front: "What is a force?",
      back: "A push or pull with a size and direction.",
      question: "8 N right and 3 N left give what net force?",
      correct: "5 N right",
      wrong: ["11 N right", "5 N left"],
      review: "Sketch opposing arrows and subtract their lengths.",
    },
    {
      topic: "Balanced forces",
      page: 1,
      note: "Zero net force means zero acceleration.",
      front: "Can balanced forces act on a moving object?",
      back: "Yes. Its speed and direction stay constant.",
      question: "A moving cart has zero net force. What happens?",
      correct: "Its velocity stays constant",
      wrong: ["It stops immediately", "It speeds up"],
      review: "Compare a stationary book with a moving cart.",
    },
    {
      topic: "Normal force",
      page: 1,
      note: "The table pushes up on the still book as strongly as gravity pulls down. These forces balance on one object.",
      front: "What supports the book?",
      back: "The normal force, an upward push by the table.",
      question: "Why does a book stay at rest on a level table?",
      correct: "Its weight and the normal force balance",
      wrong: [
        "Weight and support are a third-law pair",
        "Gravity stops acting",
      ],
      review: "Draw both forces on the book and check their sum.",
    },
    {
      topic: "Newton’s third law",
      page: 1,
      note: "An interaction pair acts on two different objects.",
      front: "Why aren’t weight and support a third-law pair?",
      back: "Both act on the same book.",
      question: "Which forces form an interaction pair?",
      correct: "Table on book and book on table",
      wrong: [
        "Weight and support on the book",
        "Weight and friction on the book",
      ],
      review: "Identify the object receiving each force.",
    },
  ],
};
