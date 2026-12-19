import { useEffect, useState } from "react";
import { ScanLine, Search, Volume2, VolumeX } from "lucide-react";
import { api, Cards, type Study, type Runner } from "./ui";
import { SimbiMascot, playSimbiChime, speakSimbi } from "./simbi-mascot";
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
const mathPattern =
  /[=+\-*/^√±×÷≤≥%]|\b(solve|equation|algebra|calculus|geometry|trigonometry|arithmetic|calculate|compute|evaluate|simplify|factor|derive|integrate|differentiate|area|perimeter|volume|angle|triangle|circle|fraction|ratio|percent|probability|matrix|slope|quadratic|linear|polynomial|theorem|prove|find\s+[a-z])\b/i;
const hardPattern =
  /\b(why\s+(?:does|do|is|are|did|would)|how\s+(?:to|does|do|can|would)|show\s+that|prove|debug|trace|predict|compare|explain\s+why|what\s+happens\s+if)\b/i;
function needsHint(question: string, hasSource: boolean) {
  const s = question.trim();
  if (!s) return false;
  return (
    hasSource ||
    mathPattern.test(s) ||
    hardPattern.test(s) ||
    s.includes("\n") ||
    s.split(/\s+/).length >= 8
  );
}
export function Tutor({
  book,
  run,
  study,
  busy,
  initialQuestion,
  onOpenLens,
}: {
  book: boolean;
  run: Runner;
  study?: Study;
  busy: boolean;
  initialQuestion?: string;
  onOpenLens?: () => void;
}) {
  const [chapters, list] = useState<Chapter[]>([]),
    [chapter, set] = useState(book ? "I-04" : ""),
    [loadError, fail] = useState("");
  const [query, search] = useState(""),
    [rows, results] = useState<Candidate[]>(),
    [candidate, choose] = useState<Candidate>();
  const [q, type] = useState(initialQuestion || ""),
    [reply, answer] = useState<Reply>(),
    [usedMode, setUsedMode] = useState(""),
    [cards, show] = useState<Card[]>(),
    [confirmed, confirm] = useState(false),
    [soundOn, setSoundOn] = useState(true);
  useEffect(() => {
    if (initialQuestion) {
      type(initialQuestion);
      confirm(false);
      answer(undefined);
    }
  }, [initialQuestion]);
  useEffect(() => {
    if (!book) return;
    api<Chapter[]>({ op: "chapters" })
      .then(list)
      .catch((e) =>
        fail(e instanceof Error ? e.message : "Check the Book 1 index."),
      );
  }, [book]);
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
    run("Simbi is thinking…", async () => {
      setUsedMode(mode);
      answer(undefined);
      show(undefined);
      answer(
        await api<Reply>({
          op: book ? "book" : "ask",
          q,
          mode,
          chapter: book && chapter && chapter !== "kit" ? chapter : undefined,
          pages: chapter === "kit" ? study?.pages : undefined,
        }),
      );
      if (soundOn) playSimbiChime("reply");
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
  return (
    <>
      {book ? (
        <>
          <h1>Book 1</h1>
          <p>
            Bifocal Computer Science XII · Local OCR index. Check wording against the printed exercise.
          </p>
        </>
      ) : (
        <div className="simbi-chat-head">
          <SimbiMascot
            size={62}
            state={busy ? "thinking" : reply ? "speaking" : "idle"}
            interactive
          />
          <div className="simbi-chat-copy">
            <h1>Learn with Simbi</h1>
            <p>
              Tap Simbi or ask anything—replies in your language.
            </p>
          </div>
          <button
            type="button"
            className={`sound-toggle ${soundOn ? "is-on" : ""}`}
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) playSimbiChime("greet");
            }}
            title={soundOn ? "Mute Simbi sound effects" : "Turn on Simbi sound effects"}
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span>{soundOn ? "Sound" : "Muted"}</span>
          </button>
        </div>
      )}
      <section className="sheet">
        <fieldset disabled={busy}>
          {book && (
            <label>
              Paper and chapter
              <select
                value={chapter}
                onChange={(e) => {
                  set(e.target.value);
                  results(undefined);
                  choose(undefined);
                  change("");
                }}
              >
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Paper {c.id.split("-")[0]} · Chapter{" "}
                    {Number(c.id.split("-")[1])} · {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {book && loadError && <p>Book index unavailable. {loadError}</p>}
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
            onOpenLens && (
              <div className="row scan-bar">
                <button
                  type="button"
                  className="primary"
                  onClick={onOpenLens}
                >
                  <ScanLine /> Scan and learn
                </button>
              </div>
            )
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
                <div className="row mode-row">
                  {["Hint", "Explain simply", "Direct answer"].map((m) => {
                    const hintReady = m === "Hint" && needsHint(q, !!chapter);
                    const cls =
                      m === "Hint"
                        ? hintReady
                          ? "hint-ready"
                          : "hint-soft"
                        : "";
                    return (
                      <button
                        key={m}
                        className={cls || undefined}
                        title={
                          m === "Hint" && !hintReady
                            ? "Best for math or tricky questions"
                            : undefined
                        }
                        onClick={() => send(m)}
                      >
                        {m}
                      </button>
                    );
                  })}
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
          {reply && (() => {
            const parts = reply.answer
              .split(/(?<=[.!?।])\s+/)
              .map((p) => p.trim())
              .filter(Boolean);
            const lead = parts[0] || reply.answer;
            const rest = parts.slice(1);
            const badge =
              reply.kind === "clarify"
                ? "Quick check"
                : reply.kind === "step"
                  ? "Study hint"
                  : usedMode === "Explain simply"
                    ? "Kid-simple"
                    : usedMode || "Answer";
            return (
              <article className="simbi-reply-card">
                <div className="simbi-reply-top">
                  <span className="simbi-reply-badge">{badge}</span>
                  <small>
                    {reply.kind === "clarify"
                      ? "Clarify your question above"
                      : reply.refs.length
                        ? (chapter === "kit"
                            ? study?.kind + " "
                            : "Lesson scan pages ") + reply.refs.join(", ")
                        : "Simbi tutor"}
                  </small>
                  <button
                    type="button"
                    className="listen-btn"
                    onClick={() => speakSimbi(reply.answer)}
                    title="Read this answer aloud"
                  >
                    <Volume2 size={14} /> Listen
                  </button>
                </div>
                <div className="simbi-reply-lead">{lead}</div>
                {rest.length > 0 && (
                  <p className="simbi-reply-body">{rest.join(" ")}</p>
                )}
                {!book && reply.kind !== "clarify" && (
                  <div className="simbi-followup">
                    {usedMode !== "Explain simply" && (
                      <button type="button" onClick={() => send("Explain simply")}>
                        Explain like I&apos;m 5
                      </button>
                    )}
                    {usedMode !== "Hint" && needsHint(q, false) && (
                      <button type="button" onClick={() => send("Hint")}>
                        Give a hint
                      </button>
                    )}
                    {usedMode !== "Direct answer" && (
                      <button type="button" onClick={() => send("Direct answer")}>
                        Direct answer
                      </button>
                    )}
                  </div>
                )}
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
            );
          })()}
        </fieldset>
      </section>
    </>
  );
}
