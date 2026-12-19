"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  BookMarked,
  CalendarDays,
  MessageCircle,
  Check,
  LoaderCircle,
  Plus,
  Layers,
  Flame,
  LayoutDashboard,
  ScanLine,
} from "lucide-react";
import { queue } from "../lib/plan";
import {
  buildDashboardSummary,
  createSampleSevenDayPreviewSummary,
  listLocalStudyEvents,
  recordLocalStudyEvent,
} from "../lib/dashboard";
import {
  toKolkataDay,
  type StudyEventInput,
  type StudyEventRecord,
} from "../lib/streak";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "../lib/supabase";
import { api, ApiError, Cards, saved, type Study } from "./ui";
import { Tutor } from "./tutor";
import { Importer } from "./importer";
import { Exercise } from "./exercise";
import { Revision } from "./revision";
import { Onboarding } from "./onboarding";
import { DashboardPanel } from "./dashboard";
import { AuthPill, type AuthProfile } from "./auth-pill";
import { SimbiMascot, playSimbiChime } from "./simbi-mascot";
import { LensScanner } from "./lens-scanner";

const nav = ["Study kit", "Revision", "Book 1", "Ask"];
const icons = [BookOpen, CalendarDays, BookMarked, MessageCircle];
const baseStorage = "studyfold.v4.1";
const onboardKey = "studyfold.onboarded.v1";

function kitStorageKey(learnerId: string) {
  return learnerId === "local-default"
    ? baseStorage
    : `${baseStorage}.${encodeURIComponent(learnerId)}`;
}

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
        <p>Checking access…</p>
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
  const [lensOpen, setLensOpen] = useState(false);
  const [scannedQuestion, setScannedQuestion] = useState("");
  const supabaseConfigured = isSupabaseConfigured();
  const [profile, setProfile] = useState<AuthProfile>({
    learnerId: "local-default",
    displayName: "Local Student",
    mode: "local",
    supabaseConfigured,
  });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [library, setLib] = useState<Study[]>([]),
    [events, setEvents] = useState<StudyEventRecord[]>([]),
    [showOnboard, setShowOnboard] = useState(false),
    [showDash, setShowDash] = useState(true),
    [sampleMode, setSampleMode] = useState(false),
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
      if (!localStorage.getItem(onboardKey)) setShowOnboard(true);
    } catch {
      setShowOnboard(false);
    }
  }, []);

  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return;
    let active = true;

    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      const sess = data.session;
      if (sess?.user) {
        setAccessToken(sess.access_token);
        setProfile({
          learnerId: sess.user.id,
          displayName:
            sess.user.user_metadata?.full_name ||
            sess.user.email?.split("@")[0] ||
            "Learner",
          email: sess.user.email,
          avatarUrl: sess.user.user_metadata?.avatar_url,
          mode: "supabase",
          supabaseConfigured: true,
        });
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, sess) => {
      if (!active) return;
      if (sess?.user) {
        setAccessToken(sess.access_token);
        setProfile({
          learnerId: sess.user.id,
          displayName:
            sess.user.user_metadata?.full_name ||
            sess.user.email?.split("@")[0] ||
            "Learner",
          email: sess.user.email,
          avatarUrl: sess.user.user_metadata?.avatar_url,
          mode: "supabase",
          supabaseConfigured: true,
        });
      } else {
        setAccessToken(null);
        setProfile({
          learnerId: "local-default",
          displayName: "Local Student",
          mode: "local",
          supabaseConfigured: true,
        });
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const loadDashboardData = useCallback(async () => {
    try {
      const all = saved.parse(
        JSON.parse(
          localStorage.getItem(kitStorageKey(profile.learnerId)) || "[]",
        ),
      );
      setLib(all);
      if (all.length) show((prev) => (prev === "New" ? "Notes" : prev));
      else show("New");
    } catch {
      setLib([]);
      warn("Saved data unavailable. You can start a new kit.");
    }

    if (profile.mode === "supabase" && accessToken) {
      try {
        const res = await fetch("/api/study", {
          method: "GET",
          headers: {
            "x-studyfold": "local",
            Authorization: `Bearer ${accessToken}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.events)) {
            setEvents(data.events);
            return;
          }
        }
      } catch {
        // Fall back to local cache if network fails
      }
    }

    setEvents(listLocalStudyEvents(profile.learnerId));
  }, [profile.learnerId, profile.mode, accessToken]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const recordStudyEvent = useCallback(
    async (input: StudyEventInput) => {
      const res = recordLocalStudyEvent(profile.learnerId, input);
      setEvents(res.events);

      if (profile.mode === "supabase" && accessToken) {
        try {
          const resp = await fetch("/api/study", {
            method: "POST",
            headers: {
              "x-studyfold": "local",
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify(input),
          });
          if (resp.ok) {
            void loadDashboardData();
          }
        } catch {
          // Local copy already saved
        }
      }
    },
    [profile.learnerId, profile.mode, accessToken, loadDashboardData],
  );

  const summary = useMemo(() => {
    if (sampleMode) return createSampleSevenDayPreviewSummary();
    return buildDashboardSummary({
      studies: library,
      events,
      storageMode: profile.mode,
    });
  }, [sampleMode, library, events, profile.mode]);

  function dismissOnboarding() {
    setShowOnboard(false);
    try {
      localStorage.setItem(onboardKey, "1");
    } catch {}
  }

  function save(all: Study[]) {
    setLib(all);
    try {
      localStorage.setItem(
        kitStorageKey(profile.learnerId),
        JSON.stringify(all),
      );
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
    const now = Date.now();
    const ok = value === item.correct;
    update({
      attempts: [...s.attempts, { id: index, ok, at: now }],
    });
    void recordStudyEvent({
      eventId: `quiz:${s.id}:${index}:${now}`,
      eventType: "quiz_completed",
      subject: s.kit.title,
      chapter: s.kind,
      itemRef: item.topic,
      ok,
      occurredAt: now,
    });
  }

  const home = tab === 0 && view === "New";

  if (showOnboard) {
    return <Onboarding onDismiss={dismissOnboarding} />;
  }

  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => open("New")}>
            <SimbiMascot size={32} state={busy ? "thinking" : "idle"} />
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
          <div className="header-right">
            <button
              type="button"
              className={`streak-chip ${summary.studiedToday ? "is-lit" : ""}`}
              onClick={() => {
                go(0);
                setShowDash((v) => !v);
              }}
              title="Toggle personal dashboard"
            >
              <Flame size={15} />
              <span>{summary.currentStreak}d</span>
            </button>
            <AuthPill
              profile={profile}
              onGoogleLogin={async () => {
                const sb = getSupabaseBrowserClient();
                if (!sb)
                  throw Error(
                    "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable Google Sign-In.",
                  );
                const { error: authErr } = await sb.auth.signInWithOAuth({
                  provider: "google",
                  options: {
                    redirectTo: window.location.origin,
                    queryParams: { prompt: "select_account" },
                  },
                });
                if (authErr) throw Error(authErr.message);
              }}
              onSignOut={async () => {
                const sb = getSupabaseBrowserClient();
                if (sb) await sb.auth.signOut();
              }}
              onSwitchLocalProfile={(name) => {
                const slug =
                  name.toLowerCase() === "local student"
                    ? "local-default"
                    : name
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "") || "local-default";
                setProfile({
                  learnerId: slug,
                  displayName: name,
                  mode: "local",
                  supabaseConfigured,
                });
                setSampleMode(false);
              }}
            />
            <small className="local">
              <i /> {demoMode ? "Demo session" : "Local workspace"}
            </small>
          </div>
        </div>
      </header>
      <main>
        {warning && <p>{warning}</p>}

        {tab === 0 && (
          <div className="dash-toggle-bar">
            <button
              type="button"
              className="primary lens-launch-btn"
              onClick={() => setLensOpen(true)}
            >
              <ScanLine size={16} />
              Scan and learn
            </button>
            <button
              type="button"
              className="pill-filter simbi-launch-btn"
              onClick={() => {
                playSimbiChime("greet");
                go(3);
              }}
            >
              <SimbiMascot size={20} state="idle" />
              Learn with Simbi
            </button>
            <button
              type="button"
              className={showDash ? "pill-filter active" : "pill-filter"}
              onClick={() => setShowDash((v) => !v)}
            >
              <LayoutDashboard size={15} />
              {showDash ? "Hide Dashboard" : "Show Dashboard"}
            </button>
          </div>
        )}

        {tab === 0 && showDash && (
          <DashboardPanel
            summary={summary}
            sampleMode={sampleMode}
            onToggleSample={() => setSampleMode((v) => !v)}
            onStartStudying={() => {
              setSampleMode(false);
              open("New");
            }}
            onOpenRevision={() => go(1)}
            onTryWeakTopic={(studyId, itemIndex) => {
              const target = library.find((x) => x.id === studyId);
              if (target) {
                save([target, ...library.filter((x) => x.id !== target.id)]);
                open("New practice", itemIndex);
              }
            }}
          />
        )}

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
                    <Cards
                      key={index}
                      start={index}
                      cards={items}
                      onReview={(cardIdx, cardObj) => {
                        const now = Date.now();
                        void recordStudyEvent({
                          eventId: `card:${s.id}:${cardIdx}:${toKolkataDay(now)}`,
                          eventType: "flashcard_reviewed",
                          subject: s.kit.title,
                          chapter: s.kind,
                          itemRef: cardObj.front,
                          occurredAt: now,
                        });
                      }}
                    />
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
          <Tutor
            key={tab}
            book={tab === 2}
            run={run}
            study={s}
            busy={!!busy}
            initialQuestion={tab === 3 ? scannedQuestion : undefined}
            onOpenLens={() => setLensOpen(true)}
          />
        )}
        <LensScanner
          open={lensOpen}
          busy={!!busy}
          onClose={() => setLensOpen(false)}
          run={run}
          onScanned={(text) => {
            setScannedQuestion(text);
            go(3);
          }}
        />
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
