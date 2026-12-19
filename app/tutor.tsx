"use client";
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
  const [chapters, list] = useState<Chapter[]>([]);
  const [chapter, set] = useState(book ? "I-04" : "");
  const [loadError, fail] = useState("");
  const [query, search] = useState("");
  const [rows, results] = useState<Candidate[]>();
  const [candidate, choose] = useState<Candidate>();
  const [q, type] = useState(initialQuestion || "");
  const [reply, answer] = useState<Reply>();
  const [usedMode, setUsedMode] = useState("");
  const [cards, show] = useState<Card[]>();
  const [confirmed, confirm] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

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

  const badge =
    reply?.kind === "clarify"
      ? "Quick check"
      : reply?.kind === "step"
        ? "Study hint"
        : usedMode === "Explain simply"
          ? "Kid-simple"
          : usedMode || "Hint 1";

  const activeChapterObj = chapters.find((c) => c.id === chapter);

  return (
    <div className="dash-stack">
      {/* Banner */}
      {book ? (
        <section className="unit-banner is-purple">
          <div className="unit-banner-copy">
            <p className="unit-kicker">Book 1 · Bifocal CS XII</p>
            <h1>
              {activeChapterObj
                ? `Paper ${activeChapterObj.id.split("-")[0]} · Ch ${Number(activeChapterObj.id.split("-")[1])}: ${activeChapterObj.title}`
                : "Book 1 Explorer"}
            </h1>
            <p className="unit-sub">
              Local OCR textbook index · Check wording against the printed exercise
            </p>
          </div>
          {onOpenLens && (
            <button
              type="button"
              className="btn-tactile btn-banner-white-purple"
              onClick={onOpenLens}
            >
              <ScanLine size={16} />
              <span>Scan</span>
            </button>
          )}
        </section>
      ) : (
        <section className="unit-banner is-sky">
          <div className="tutor-banner-left">
            <div className="tutor-mascot-tile">
              <SimbiMascot
                size={46}
                state={
                  busy
                    ? "thinking"
                    : reply
                      ? "celebrate"
                      : "idle"
                }
                interactive
              />
            </div>
            <div className="unit-banner-copy">
              <p className="unit-kicker">Simbi Tutor &amp; Hints</p>
              <h1>Step-by-Step Study Coach</h1>
              <p className="unit-sub">
                Unlock hints one step at a time before seeing the full solution
              </p>
            </div>
          </div>
          <button
            type="button"
            className={`sound-pill ${soundOn ? "is-on" : ""}`}
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) playSimbiChime("greet");
            }}
            title={
              soundOn
                ? "Mute Simbi sound effects"
                : "Turn on Simbi sound effects"
            }
          >
            {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{soundOn ? "Sound" : "Muted"}</span>
          </button>
        </section>
      )}

      {/* Progressive hint chips (Tutor mode) */}
      {!book && (
        <div
          className="hint-chip-row"
          role="tablist"
          aria-label="Progressive hint level"
        >
          {["Hint", "Explain simply", "Direct answer"].map((m) => {
            const active = usedMode === m || (!usedMode && m === "Hint");
            const hintReady = m === "Hint" && needsHint(q, !!chapter);
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                className={`hint-chip ${active ? "is-active" : ""} ${
                  m === "Hint" && hintReady ? "is-ready" : ""
                }`}
                onClick={() => {
                  if (q.trim() && confirmed) {
                    send(m);
                  } else {
                    setUsedMode(m);
                  }
                }}
              >
                {m === "Hint" ? "Hint 1" : m}
              </button>
            );
          })}
          {onOpenLens && (
            <button
              type="button"
              className="hint-chip is-lens"
              onClick={onOpenLens}
            >
              <ScanLine size={14} /> Scan photo
            </button>
          )}
        </div>
      )}

      {/* Book 1 search card */}
      {book && (
        <section className="tactile-card dash-stack-sm">
          <fieldset disabled={busy} className="clean-fieldset dash-stack-sm">
            <label className="field-label">
              <span>Paper and chapter</span>
              <select
                className="tactile-input"
                value={chapter}
                onChange={(e) => {
                  set(e.target.value);
                  results(undefined);
                  choose(undefined);
                  change("");
                }}
              >
                {chapters.length === 0 && (
                  <option value="I-04">Paper I · Chapter 4 · HTML</option>
                )}
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Paper {c.id.split("-")[0]} · Chapter{" "}
                    {Number(c.id.split("-")[1])} · {c.title}
                  </option>
                ))}
              </select>
            </label>

            {loadError && (
              <p className="status-pill is-gold">
                Book index unavailable locally. {loadError}
              </p>
            )}

            <form
              className="search-row"
              onSubmit={(e) => {
                e.preventDefault();
                lookup();
              }}
            >
              <div className="search-input-wrap">
                <Search size={17} className="search-icon" />
                <input
                  aria-label="Exercise"
                  className="tactile-input has-icon"
                  value={query}
                  placeholder="Try: HEAD, TITLE, exercise question 1..."
                  onChange={(e) => {
                    search(e.target.value);
                    results(undefined);
                    choose(undefined);
                    change("");
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn-tactile btn-purple"
                disabled={!query.trim()}
              >
                <Search size={15} /> Find
              </button>
            </form>

            {rows && (
              <p className="dash-empty">
                {rows.length > 1
                  ? "This matches several exercises. Select the right wording below."
                  : rows.length
                    ? "Confirm the exercise below."
                    : "No exercise found. Check the number or try shorter exact wording."}
              </p>
            )}
          </fieldset>
        </section>
      )}

      {/* Book 1 OCR candidates */}
      {book && rows && rows.length > 0 && (
        <section className="dash-stack-xs">
          {rows.map((r, i) => (
            <article
              key={i}
              className={`tactile-card ocr-card ${
                candidate === r ? "is-selected" : ""
              }`}
            >
              <div className="card-head">
                <span className="mono-pill is-purple">
                  Scan {r.scan_page} · Candidate {i + 1}
                </span>
                <span className="status-pill is-green">Q{r.number}</span>
              </div>
              <p className="ocr-excerpt">{r.ocr_excerpt}</p>
              <div className="card-head">
                <small className="kicker-mono">OCR excerpt</small>
                <button
                  type="button"
                  className="btn-tactile btn-sm btn-purple"
                  onClick={() => {
                    choose(r);
                    change(r.ocr_excerpt);
                  }}
                >
                  Ask Simbi about Scan {r.scan_page}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Chat Thread */}
      {(q.trim() && (reply || confirmed)) && !book && (
        <section className="chat-thread">
          <div className="bubble-user-row">
            <div className="bubble-user">
              <p>{q}</p>
            </div>
          </div>

          {reply && (
            <div className="bubble-simbi-row">
              <SimbiMascot size={40} state="celebrate" />
              <div className="bubble-simbi">
                <div className="card-head">
                  <div className="row gap-xs">
                    <span className="status-pill is-sky">{badge}</span>
                    <span className="mono-pill">
                      {reply.kind === "clarify"
                        ? "Clarify above"
                        : reply.refs.length
                          ? (chapter === "kit"
                              ? `${study?.kind} `
                              : "Scan p. ") + reply.refs.join(", ")
                          : "Simbi coach"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="listen-pill"
                    onClick={() => speakSimbi(reply.answer)}
                    title="Read aloud"
                  >
                    <Volume2 size={13} /> Listen
                  </button>
                </div>
                <p className="bubble-reply-text">{reply.answer}</p>
                {reply.kind !== "clarify" && (
                  <div className="row wrap gap-xs">
                    {usedMode !== "Explain simply" && (
                      <button
                        type="button"
                        className="prompt-chip"
                        onClick={() => send("Explain simply")}
                      >
                        Explain simply
                      </button>
                    )}
                    {usedMode !== "Hint" && needsHint(q, false) && (
                      <button
                        type="button"
                        className="prompt-chip"
                        onClick={() => send("Hint")}
                      >
                        Give a hint
                      </button>
                    )}
                    {usedMode !== "Direct answer" && (
                      <button
                        type="button"
                        className="prompt-chip"
                        onClick={() => send("Direct answer")}
                      >
                        Direct answer
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Book reply card */}
      {book && reply && (
        <article className="tactile-card dash-stack-sm">
          <div className="card-head">
            <div className="row gap-xs">
              <span className="status-pill is-purple">{badge}</span>
              <span className="mono-pill">
                {reply.refs.length
                  ? `Lesson scan pages ${reply.refs.join(", ")}`
                  : "Book 1"}
              </span>
            </div>
            <button
              type="button"
              className="listen-pill"
              onClick={() => speakSimbi(reply.answer)}
            >
              <Volume2 size={13} /> Listen
            </button>
          </div>
          <p className="bubble-reply-text">{reply.answer}</p>
          {reply.idea && (
            <p className="dash-empty">
              <strong>Key idea</strong> · {reply.idea}
            </p>
          )}
          {reply.term && (
            <p className="dash-empty">
              <strong>Plain meaning</strong> · {reply.term} – {reply.meaning}
            </p>
          )}
          <button
            type="button"
            className="btn-tactile btn-sm btn-sky"
            onClick={flash}
          >
            Want flashcards from this chapter?
          </button>
          {cards && <Cards cards={cards} />}
        </article>
      )}

      {/* Quick prompt starters (Tutor mode) */}
      {!book && (
        <div className="row wrap gap-xs">
          <button
            type="button"
            className="prompt-chip"
            onClick={() => {
              change("Why aren't gravity and normal force on a resting book an action-reaction pair?");
              confirm(true);
            }}
          >
            Quiz me on Third-Law pairs
          </button>
          <button
            type="button"
            className="prompt-chip"
            onClick={() => {
              change("What goes inside <HEAD> in HTML?");
              confirm(true);
            }}
          >
            What goes inside &lt;HEAD&gt;?
          </button>
          <button
            type="button"
            className="prompt-chip"
            onClick={() => {
              change("Solve 3x + 5 = 20 step by step");
              confirm(true);
            }}
          >
            Solve 3x + 5 = 20
          </button>
        </div>
      )}

      {/* Composer */}
      {(!book || candidate) && (
        <fieldset disabled={busy} className="clean-fieldset">
          <div className="tactile-card composer-card">
            <textarea
              aria-label="Question"
              className="composer-textarea"
              rows={3}
              maxLength={1200}
              placeholder={
                book
                  ? "Edit or confirm the exercise wording before asking…"
                  : "Ask Simbi for a hint or step-by-step explanation..."
              }
              value={q}
              onChange={(e) => change(e.target.value)}
            />
            <div className="composer-footer">
              <small className="kicker-mono tabular">
                {q.length} / 1200
              </small>
              {book ? (
                <button
                  type="button"
                  className="btn-tactile btn-purple"
                  disabled={!q.trim()}
                  onClick={() => send("Direct answer")}
                >
                  Confirm &amp; answer
                </button>
              ) : confirmed ? (
                <div className="row wrap gap-xs">
                  {["Hint", "Explain simply", "Direct answer"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`btn-tactile btn-sm ${
                        m === "Hint" ? "btn-green" : "btn-surface"
                      }`}
                      onClick={() => send(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-tactile btn-green"
                  disabled={!q.trim()}
                  onClick={() => confirm(true)}
                >
                  Confirm question
                </button>
              )}
            </div>
          </div>
        </fieldset>
      )}
    </div>
  );
}
