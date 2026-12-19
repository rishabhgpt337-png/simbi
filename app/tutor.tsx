import { useEffect, useState } from "react";
import { Camera, Search } from "lucide-react";
import { api, Cards, type Study, type Runner } from "./ui";
import type { Card } from "../lib/domain";
type Candidate = { number: number; scan_page: number; ocr_excerpt: string };
type Reply = {
  kind?: "clarify" | "step";
  answer: string;
  idea?: string;
  term?: string;
  meaning?: string;
  refs: number[];
};
type Chapter = { id: string; title: string };
const cache = new Map<string, Card[]>();
export function Tutor({
  book,
  run,
  study,
  busy,
}: {
  book: boolean;
  run: Runner;
  study?: Study;
  busy: boolean;
}) {
  const [chapters, list] = useState<Chapter[]>([]),
    [chapter, set] = useState(book ? "I-04" : ""),
    [loadError, fail] = useState("");
  const [query, search] = useState(""),
    [rows, results] = useState<Candidate[]>(),
    [candidate, choose] = useState<Candidate>();
  const [q, type] = useState(""),
    [reply, answer] = useState<Reply>(),
    [cards, show] = useState<Card[]>(),
    [confirmed, confirm] = useState(false);
  useEffect(() => {
    api<Chapter[]>({ op: "chapters" })
      .then(list)
      .catch((e) =>
        fail(e instanceof Error ? e.message : "Check the Book 1 index."),
      );
  }, []);
  function change(s: string) {
    type(s);
    confirm(false);
    answer(undefined);
    show(undefined);
  }
  function lookup() {
    run("Finding textbook exercises…", async () => {
      choose(undefined);
      change("");
      results(await api<Candidate[]>({ op: "lookup", chapter, q: query }));
    });
  }
  function send(mode: string) {
    run("Qwen is reading your question…", async () => {
      answer(undefined);
      show(undefined);
      answer(
        await api<Reply>({
          op: book ? "book" : "ask",
          q,
          mode,
          chapter: chapter === "kit" ? "" : chapter,
          pages: chapter === "kit" ? study?.pages : undefined,
        }),
      );
    });
  }
  function flash() {
    run("Making chapter flashcards…", async () => {
      const found =
        cache.get(chapter) ??
        (await api<{ cards: Card[] }>({ op: "cards", chapter })).cards;
      cache.set(chapter, found);
      show(found);
    });
  }
  function scan(file?: File) {
    if (!file) return;
    run("Transcribing the photo…", async () => {
      if (file.size > 15000000)
        throw Error("Use a smaller photo or type your question.");
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas"),
        scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      const { transcript } = await api<{ transcript: string }>({
        op: "scan",
        image: c.toDataURL("image/jpeg", 0.86).split(",")[1],
      });
      if (!transcript.trim())
        throw Error("Could not read that photo. Type the question below.");
      change(q ? q + "\n" + transcript : transcript);
    });
  }
  return (
    <>
      <h1>{book ? "Book 1" : "Ask a question"}</h1>
      <p>
        {book
          ? "Bifocal Computer Science XII · Local OCR index. Check wording against the printed exercise."
          : "Type a question or scan a cropped photo. Check the text before choosing how to get help."}
      </p>
      <section className="sheet">
        <fieldset disabled={busy}>
          <label>
            {book ? "Paper and chapter" : "Use material from"}
            <select
              value={chapter}
              onChange={(e) => {
                set(e.target.value);
                results(undefined);
                choose(undefined);
                change(book ? "" : q);
              }}
            >
              {!book && (
                <>
                  <option value="">General knowledge</option>
                  {!!study?.pages.length && (
                    <option value="kit">{study.kit.title}</option>
                  )}
                </>
              )}
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Paper {c.id.split("-")[0]} · Chapter{" "}
                  {Number(c.id.split("-")[1])} · {c.title}
                </option>
              ))}
            </select>
          </label>
          {loadError && <p>Book index unavailable. {loadError}</p>}
          {book ? (
            <>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  lookup();
                }}
              >
                <input
                  aria-label="Exercise"
                  value={query}
                  placeholder="Exercise number or exact wording"
                  onChange={(e) => {
                    search(e.target.value);
                    results(undefined);
                    choose(undefined);
                    change("");
                  }}
                />
                <button className="primary" disabled={!query.trim()}>
                  <Search /> Find
                </button>
              </form>
              {rows && (
                <p>
                  {rows.length > 1
                    ? "This matches several exercises. Select the right wording."
                    : rows.length
                      ? "Confirm the exercise below."
                      : "No exercise found. Check the number or try shorter exact wording."}
                </p>
              )}
              {rows?.map((r, i) => (
                <button
                  key={i}
                  className={"option " + (candidate === r ? "active" : "")}
                  onClick={() => {
                    choose(r);
                    change(r.ocr_excerpt);
                  }}
                >
                  Q{r.number} · Scan {r.scan_page} · {r.ocr_excerpt}
                </button>
              ))}
            </>
          ) : (
            <label className="upload">
              <Camera /> Scan question
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  scan(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {(!book || candidate) && (
            <>
              <textarea
                aria-label="Question"
                rows={4}
                maxLength={1200}
                placeholder="What would you like to understand?"
                value={q}
                onChange={(e) => change(e.target.value)}
              />
              {book ? (
                <button
                  className="primary"
                  disabled={!q.trim()}
                  onClick={() => send("Direct answer")}
                >
                  Confirm and answer in brief
                </button>
              ) : confirmed ? (
                <div className="row">
                  {["Hint", "Explain simply", "Direct answer"].map((m) => (
                    <button key={m} onClick={() => send(m)}>
                      {m}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  className="primary"
                  disabled={!q.trim()}
                  onClick={() => confirm(true)}
                >
                  Confirm question
                </button>
              )}
            </>
          )}
          {reply && (
            <article>
              <small>
                {reply.kind === "clarify" ? (
                  "Clarify your question above"
                ) : reply.kind === "step" ? (
                  "Study hint"
                ) : (
                  <>
                    Qwen generated ·{" "}
                    {reply.refs.length
                      ? (chapter === "kit"
                          ? study?.kind + " "
                          : "Lesson scan pages ") + reply.refs.join(", ")
                      : "General answer"}
                  </>
                )}
              </small>
              <h3>{reply.answer}</h3>
              {book && (
                <>
                  <p>
                    <b>Key idea</b> · {reply.idea}
                  </p>
                  <p>
                    <b>Plain meaning</b> · {reply.term} – {reply.meaning}
                  </p>
                  <button onClick={flash}>
                    Want flashcards from this chapter?
                  </button>
                  {cards && <Cards cards={cards} />}
                </>
              )}
            </article>
          )}
        </fieldset>
      </section>
    </>
  );
}
