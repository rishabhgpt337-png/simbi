"use client";
import { useEffect, useState } from "react";
import {
  BookOpen,
  BookMarked,
  CalendarDays,
  MessageCircle,
  Check,
  LoaderCircle,
  Plus,
  Layers,
} from "lucide-react";
import { queue } from "../lib/plan";
import { api, ApiError, Cards, saved, type Study } from "./ui";
import { Tutor } from "./tutor";
import { Importer } from "./importer";
import { Exercise } from "./exercise";
import { Revision } from "./revision";
const nav = ["Study kit", "Revision", "Book 1", "Ask"];
const icons = [BookOpen, CalendarDays, BookMarked, MessageCircle];
const storage = "studyfold.v4.1";
export default function Home() {
  const [state, set] = useState("checking"),
    [problem, report] = useState(""),
    [working, wait] = useState(false);
  async function check(passcode?: string) {
    wait(true);
    report("");
    try {
      if (passcode !== undefined) await api({ passcode }, "login");
      const result = await api<{ demo: boolean }>({}, "session");
      set(result.demo ? "demo" : "local");
    } catch (e) {
      const login =
        e instanceof ApiError &&
        ["BAD_PASSCODE", "SESSION_REQUIRED", "LOGIN_LIMIT"].includes(e.code);
      set(login ? "login" : "blocked");
      report(
        e instanceof ApiError && e.code === "SESSION_REQUIRED"
          ? passcode === undefined
            ? ""
            : "Allow cookies for this app and retry."
          : e instanceof Error
            ? e.message
            : "Check the app connection.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const expire = () => {
      set("login");
      report("Your session expired. Please sign in again.");
    };
    window.addEventListener("studyfold-login", expire);
    void check();
    return () => window.removeEventListener("studyfold-login", expire);
  }, []);
  if (state === "local" || state === "demo")
    return <Workspace demoMode={state === "demo"} />;
  return (
    <main>
      <h1>StudyFold</h1>
      {state === "checking" ? (
        <p>Checking access�</p>
      ) : (
        <section className="sheet">
          {state === "login" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const value = String(new FormData(form).get("passcode"));
                form.reset();
                void check(value);
              }}
            >
              <label>
                Demo passcode{" "}
                <input
                  name="passcode"
                  type="password"
                  required
                  autoComplete="off"
                  maxLength={128}
                />
              </label>
              <button className="primary" disabled={working}>
                Unlock demo
              </button>
            </form>
          ) : (
            <button onClick={() => check()} disabled={working}>
              Retry connection
            </button>
          )}
          {problem && <p role="alert">{problem}</p>}
        </section>
      )}
    </main>
  );
}
function Workspace({ demoMode }: { demoMode: boolean }) {
  const [library, setLib] = useState<Study[]>([]),
    [tab, go] = useState(0),
    [view, show] = useState("New"),
    [index, focus] = useState(0),
    [answer, pick] = useState(""),
    [busy, wait] = useState(""),
    [err, error] = useState(""),
    [warning, warn] = useState("");
  const s = library[0],
    items = s?.kit.items,
    weak = queue(s?.attempts || []);
  useEffect(() => {
    try {
      const all = saved.parse(
        JSON.parse(localStorage.getItem(storage) || "[]"),
      );
      setLib(all);
      if (all.length) show("Notes");
    } catch {
      warn("Saved data unavailable. You can start a new kit.");
    }
  }, []);
  function save(all: Study[]) {
    setLib(all);
    try {
      localStorage.setItem(storage, JSON.stringify(all));
    } catch {
      warn("Storage unavailable. Changes will last only until refresh.");
    }
  }
  function update(change: Partial<Study>) {
    save([{ ...s, ...change }, ...library.slice(1)]);
  }
  function open(v: string, i = 0) {
    show(v);
    focus(i);
    go(0);
    pick("");
    error("");
    window.scrollTo(0, 0);
  }
  function select(study: Study) {
    save([study, ...library.filter((x) => x.id !== study.id)]);
    open("Notes");
  }
  async function run(msg: string, fn: () => Promise<void>) {
    if (busy) return;
    wait(msg);
    error("");
    try {
      await fn();
    } catch (e) {
      error(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait("");
    }
  }
  const item = items?.[index],
    opts = item ? [...item.wrong] : [];
  if (item) opts.splice((index + item.topic.length) % 3, 0, item.correct);
  function grade(value: string) {
    if (answer) return;
    pick(value);
    update({
      attempts: [
        ...s.attempts,
        { id: index, ok: value === item.correct, at: Date.now() },
      ],
    });
  }
  const home = tab === 0 && view === "New";
  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => open("New")}>
            <span>
              <BookOpen />
            </span>
            StudyFold
          </button>
          <nav>
            {nav.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={label}
                  className={tab === i ? "active" : ""}
                  onClick={() => {
                    error("");
                    go(i);
                    if (i === 0 && s && view === "New") show("Notes");
                  }}
                >
                  <Icon />
                  {label}
                  {i === 1 && weak.length > 0 && <b>{weak.length}</b>}
                </button>
              );
            })}
          </nav>
          <small className="local">
            <i /> {demoMode ? "Demo session" : "Local workspace"}
          </small>
        </div>
      </header>
      <main>
        {warning && <p>{warning}</p>}
        {home && (
          <Importer library={library} select={select} run={run} busy={!!busy} />
        )}
        {tab < 2 &&
          !home &&
          (!s ? (
            <>
              <h1>Revision</h1>
              <p>Build a kit and take a quiz to see what to review next.</p>
              <button onClick={() => open("New")}>Build a study kit</button>
            </>
          ) : (
            <>
              <div className="row spread">
                <small>
                  {s.kind === "Preloaded demo"
                    ? s.kind
                    : "Qwen generated · " +
                      s.name +
                      " · " +
                      s.kind +
                      " " +
                      s.pages[0].n +
                      "–" +
                      s.pages.at(-1)?.n}
                </small>
                <button onClick={() => open("New")}>
                  <Plus /> New kit
                </button>
              </div>
              <h1>{s.kit.title}</h1>
              {s.kind === "PDF" &&
                s.pages.some((p) =>
                  p.text.includes(
                    "This handout was written for demo rehearsal.",
                  ),
                ) && (
                  <p>The normal-force question uses a checked answer key.</p>
                )}
              {tab === 1 ? (
                <Revision s={s} update={update} open={open} />
              ) : (
                <>
                  <div className="row tabs">
                    {["Notes", "Flashcards", "New practice", "Study plan"].map(
                      (v) => (
                        <button
                          key={v}
                          className={view === v ? "active" : ""}
                          onClick={() => open(v)}
                        >
                          {v}
                        </button>
                      ),
                    )}
                  </div>
                  {view === "Notes" && (
                    <section className="sheet">
                      {items.map((it, i) => (
                        <article key={i}>
                          <h3>{it.topic}</h3>
                          <p>{it.note}</p>
                          <small>
                            {s.kind === "Excerpt"
                              ? "Excerpt 1"
                              : "PDF page " + it.page}
                          </small>
                        </article>
                      ))}
                      <button
                        className="primary"
                        onClick={() => open("Flashcards")}
                      >
                        <Layers /> Study flashcards
                      </button>
                    </section>
                  )}
                  {view === "Notes" && s.kind === "PDF" && (
                    <Exercise
                      key={s.id}
                      study={s}
                      run={run}
                      flip={() => open("Flashcards")}
                    />
                  )}
                  {view === "Flashcards" && (
                    <Cards key={index} start={index} cards={items} />
                  )}
                  {view === "New practice" && (
                    <section className="sheet">
                      <small>
                        Question {index + 1} of 4 · {item.topic}
                      </small>
                      <h2>{item.question}</h2>
                      {opts.map((o) => (
                        <button
                          key={o}
                          disabled={!!answer}
                          className={
                            "option " +
                            (answer && o === item.correct
                              ? "good"
                              : answer === o
                                ? "bad"
                                : "")
                          }
                          onClick={() => grade(o)}
                        >
                          {o}
                          {answer && o === item.correct && <Check />}
                        </button>
                      ))}
                      {answer && (
                        <div role="status">
                          <h3>
                            {answer === item.correct
                              ? "Correct"
                              : item.topic + " moved to Next Review"}
                          </h3>
                          <p>{item.note}</p>
                          <div className="row">
                            <button onClick={() => go(1)}>View revision</button>
                            <button
                              className="primary"
                              onClick={() =>
                                index === 3 ? go(1) : open(view, index + 1)
                              }
                            >
                              {index === 3 ? "Finish" : "Next question"}
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                  {view === "Study plan" && (
                    <section className="sheet">
                      {items.map((it, i) => (
                        <article key={i}>
                          <h3>{it.topic}</h3>
                          <p>{it.review}</p>
                        </article>
                      ))}
                      <button className="primary" onClick={() => go(1)}>
                        Make a study plan
                      </button>
                    </section>
                  )}
                </>
              )}
            </>
          ))}
        {tab >= 2 && (
          <Tutor key={tab} book={tab === 2} run={run} study={s} busy={!!busy} />
        )}
        {busy && (
          <p className="status" role="status">
            <LoaderCircle />
            {busy}
          </p>
        )}
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
      </main>
    </>
  );
}
