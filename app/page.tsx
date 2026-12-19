"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  CalendarDays,
  Flame,
  GraduationCap,
  Layers,
  LoaderCircle,
  MessageCircle,
  Plus,
  ScanLine,
  Zap,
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
import { LessonRunner } from "./lesson-runner";

const NAV_ITEMS = [
  { id: 0, label: "Learn", short: "Learn", Icon: GraduationCap },
  { id: 1, label: "Revision", short: "Revision", Icon: CalendarDays },
  { id: 4, label: "Import & Lens", short: "Lens", Icon: ScanLine },
  { id: 3, label: "Tutor", short: "Tutor", Icon: MessageCircle },
  { id: 2, label: "Book 1", short: "Book 1", Icon: BookMarked },
];

const baseStorage = "studyfold.v4.1";
const onboardKey = "studyfold.onboarded.v1";

function kitStorageKey(learnerId: string) {
  return learnerId === "local-default"
    ? baseStorage
    : `${baseStorage}.${encodeURIComponent(learnerId)}`;
}

export default function Home() {
  const [state, set] = useState("checking");
  const [problem, report] = useState("");
  const [working, wait] = useState(false);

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
    <main className="gate-main">
      <div className="gate-brand">
        <SimbiMascot size={48} variant="tile" />
        <h1>StudyFold</h1>
      </div>
      {state === "checking" ? (
        <p className="dash-empty">Checking access…</p>
      ) : (
        <section className="tactile-card gate-card">
          {state === "login" ? (
            <form
              className="dash-stack-sm"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const value = String(new FormData(form).get("passcode"));
                form.reset();
                void check(value);
              }}
            >
              <label className="field-label">
                <span>Demo passcode</span>
                <input
                  className="tactile-input"
                  name="passcode"
                  type="password"
                  required
                  autoComplete="off"
                  maxLength={128}
                />
              </label>
              <button
                className="btn-tactile btn-green"
                disabled={working}
              >
                Unlock demo
              </button>
            </form>
          ) : (
            <button
              className="btn-tactile btn-sky"
              onClick={() => check()}
              disabled={working}
            >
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
  const [library, setLib] = useState<Study[]>([]);
  const [events, setEvents] = useState<StudyEventRecord[]>([]);
  const [showOnboard, setShowOnboard] = useState(false);
  const [sampleMode, setSampleMode] = useState(false);
  const [tab, go] = useState(0);
  const [view, show] = useState("Path");
  const [index, focus] = useState(0);
  const [answer, pick] = useState("");
  const [hearts, setHearts] = useState(5);
  const [busy, wait] = useState("");
  const [err, error] = useState("");
  const [warning, warn] = useState("");

  const s = library[0];
  const items = s?.kit.items;
  const weak = queue(s?.attempts || []);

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
        // Fall back to local cache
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

  // Compute XP & daily goal from actual study events
  const totalXp = useMemo(() => {
    const base = events.reduce(
      (sum, ev) =>
        sum + (ev.eventType === "quiz_completed" ? (ev.ok === false ? 5 : 25) : 10),
      0,
    );
    return sampleMode ? Math.max(420, base) : base;
  }, [events, sampleMode]);

  const todayDay = toKolkataDay();
  const todayXp = useMemo(() => {
    const base = events
      .filter((ev) => ev.localDay === todayDay)
      .reduce(
        (sum, ev) =>
          sum + (ev.eventType === "quiz_completed" ? (ev.ok === false ? 5 : 25) : 10),
        0,
      );
    return sampleMode ? Math.max(45, base) : base;
  }, [events, todayDay, sampleMode]);

  const dailyGoalXp = 60;
  const dailyGoalPct = Math.min(100, Math.round((todayXp / dailyGoalXp) * 100));
  const ringCircumference = 163;
  const ringOffset =
    ringCircumference - (dailyGoalPct / 100) * ringCircumference;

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
    if (v === "New") {
      go(4);
    } else {
      go(0);
    }
    pick("");
    error("");
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }

  function select(study: Study) {
    save([study, ...library.filter((x) => x.id !== study.id)]);
    show("Path");
    go(0);
    pick("");
    error("");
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

  const item = items?.[index];
  const opts = item ? [...item.wrong] : [];
  if (item) opts.splice((index + item.topic.length) % 3, 0, item.correct);

  function grade(value: string) {
    if (answer || !item) return;
    pick(value);
    const now = Date.now();
    const ok = value === item.correct;
    if (!ok) setHearts((h) => Math.max(1, h - 1));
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

  if (showOnboard) {
    return <Onboarding onDismiss={dismissOnboarding} />;
  }

  // Full-stage focused Lesson Runner mode
  if (tab === 0 && view === "New practice" && s && item) {
    return (
      <LessonRunner
        unitLabel={s.kit.title}
        index={index}
        total={items.length}
        topic={item.topic}
        question={item.question}
        options={opts}
        correct={item.correct}
        note={item.note}
        streak={summary.currentStreak}
        hearts={hearts}
        answer={answer}
        onGrade={grade}
        onNext={() => {
          if (index + 1 >= items.length) {
            go(1);
            show("Path");
            pick("");
          } else {
            focus(index + 1);
            pick("");
          }
        }}
        onExit={() => {
          show("Path");
          pick("");
        }}
        onViewRevision={() => {
          go(1);
          show("Path");
          pick("");
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* MOBILE TOP HEADER BAR */}
      <header className="mobile-top-bar">
        <span className="mobile-brand">Simbi</span>
        <div className="row gap-xs">
          <span className="pill-streak-mini">
            <Flame size={13} /> {summary.currentStreak}d
          </span>
          <span className="pill-xp-mini">
            <Zap size={13} /> {totalXp} XP
          </span>
        </div>
      </header>

      <div className="shell-grid">
        {/* LEFT NAVIGATION RAIL (240px) */}
        <aside className="left-rail">
          <div className="left-rail-top">
            <button
              type="button"
              className="rail-brand"
              onClick={() => {
                go(0);
                show("Path");
              }}
            >
              <SimbiMascot
                size={36}
                variant="tile"
                state={busy ? "thinking" : "idle"}
              />
              <span>Simbi</span>
            </button>

            <nav aria-label="Main navigation" className="rail-nav">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`rail-link ${isActive ? "is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      error("");
                      if (id === 3) playSimbiChime("greet");
                      go(id);
                      if (id === 0) show("Path");
                    }}
                  >
                    <span className="rail-link-inner">
                      <Icon size={20} />
                      <span>{label}</span>
                    </span>
                    {id === 1 && weak.length > 0 && (
                      <span className="nav-due-badge">{weak.length}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="rail-auth-box">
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
            <p className="rail-env-note">
              <span className="env-dot" />
              {demoMode ? "Demo session" : "Local workspace"}
            </p>
          </div>
        </aside>

        {/* CENTER PRIMARY STAGE */}
        <main className="center-stage">
          {warning && <p className="status-pill is-gold">{warning}</p>}

          {/* TAB 0: LEARN (Dashboard & Study Kit Path) */}
          {tab === 0 && (
            <div className="dash-stack">
              {s && (
                <div className="subview-tabs">
                  {["Path", "Notes", "Flashcards", "Study plan"].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`subview-pill ${view === v ? "is-active" : ""}`}
                      onClick={() => show(v)}
                    >
                      {v}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="subview-pill"
                    onClick={() => go(4)}
                  >
                    <Plus size={14} /> New kit
                  </button>
                </div>
              )}

              {view === "Path" && (
                <DashboardPanel
                  summary={summary}
                  activeStudy={s}
                  sampleMode={sampleMode}
                  onToggleSample={() => setSampleMode((v) => !v)}
                  onStartStudying={() => go(4)}
                  onOpenLesson={(idx) => open("New practice", idx)}
                  onOpenRevision={() => go(1)}
                  onTryWeakTopic={(studyId, itemIndex) => {
                    const target = library.find((x) => x.id === studyId);
                    if (target) {
                      save([
                        target,
                        ...library.filter((x) => x.id !== target.id),
                      ]);
                      open("New practice", itemIndex);
                    }
                  }}
                />
              )}

              {view === "Notes" && s && (
                <div className="dash-stack-sm">
                  <div className="card-head">
                    <h1>{s.kit.title}</h1>
                    <button
                      type="button"
                      className="btn-tactile btn-sm btn-green"
                      onClick={() => open("Flashcards")}
                    >
                      <Layers size={14} /> Flashcards
                    </button>
                  </div>
                  <section className="tactile-card dash-stack-sm">
                    {items.map((it, i) => (
                      <article key={i} className="note-row">
                        <div className="card-head">
                          <h3>{it.topic}</h3>
                          <span className="mono-pill">
                            {s.kind === "Excerpt"
                              ? "Excerpt 1"
                              : `PDF p. ${it.page}`}
                          </span>
                        </div>
                        <p className="ocr-excerpt">{it.note}</p>
                      </article>
                    ))}
                  </section>
                  {s.kind === "PDF" && (
                    <Exercise
                      key={s.id}
                      study={s}
                      run={run}
                      flip={() => open("Flashcards")}
                    />
                  )}
                </div>
              )}

              {view === "Flashcards" && s && (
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

              {view === "Study plan" && s && (
                <section className="tactile-card dash-stack-sm">
                  {items.map((it, i) => (
                    <article key={i} className="note-row">
                      <h3>{it.topic}</h3>
                      <p className="ocr-excerpt">{it.review}</p>
                    </article>
                  ))}
                  <button
                    type="button"
                    className="btn-tactile btn-sky"
                    onClick={() => go(1)}
                  >
                    Make a study plan
                  </button>
                </section>
              )}
            </div>
          )}

          {/* TAB 1: REVISION */}
          {tab === 1 &&
            (s ? (
              <Revision s={s} update={update} open={open} />
            ) : (
              <section className="tactile-card dash-stack-sm">
                <h1>Revision Hub</h1>
                <p className="dash-empty">
                  Build a study kit or open the Forces demo chapter to track
                  mistakes and schedule spaced revision.
                </p>
                <button
                  type="button"
                  className="btn-tactile btn-green"
                  onClick={() => go(4)}
                >
                  Open Import &amp; Lens
                </button>
              </section>
            ))}

          {/* TAB 4: IMPORTER & LENS */}
          {tab === 4 && (
            <Importer
              library={library}
              select={select}
              run={run}
              busy={!!busy}
              onOpenLens={() => setLensOpen(true)}
            />
          )}

          {/* TAB 2 (Book 1) & TAB 3 (Ask Simbi Tutor) */}
          {(tab === 2 || tab === 3) && (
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

          {busy && (
            <p className="status-banner" role="status">
              <LoaderCircle size={18} className="spin" />
              {busy}
            </p>
          )}
          {err && (
            <div className="error-banner" role="alert">
              {err}
            </div>
          )}
        </main>

        {/* RIGHT STICKY HUD RAIL (340px) */}
        <aside className="right-rail">
          <div className="hud-stats-grid">
            <div className="hud-stat is-streak">
              <Flame size={17} />
              <span className="tabular">{summary.currentStreak}d streak</span>
            </div>
            <div className="hud-stat is-xp">
              <Zap size={17} className="icon-gold" />
              <span className="tabular">{totalXp} XP</span>
            </div>
          </div>

          {/* Daily XP Goal Ring */}
          <section className="tactile-card goal-card">
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="#E5E5E5"
                strokeWidth="6"
                fill="none"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="#58CC02"
                strokeWidth="6"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
              />
              <text
                x="32"
                y="37"
                textAnchor="middle"
                fontFamily="Nunito, sans-serif"
                fontWeight="800"
                fontSize="13"
                fill="#3C3C3C"
              >
                {dailyGoalPct}%
              </text>
            </svg>
            <div>
              <h2>Daily XP Goal</h2>
              <p className="dash-empty tabular">
                {todayXp} / {dailyGoalXp} XP today
              </p>
              <span className="status-pill is-sky">
                {demoMode ? "Demo" : "Free Plan · Local"}
              </span>
            </div>
          </section>

          {/* Jump Back In */}
          <section className="tactile-card dash-stack-sm">
            <h2>Jump Back In</h2>
            <p className="dash-empty">
              {s
                ? `${s.kit.title} · ${items.length} questions ready`
                : "Import a PDF or open the Forces & Motion demo kit."}
            </p>
            <button
              type="button"
              className="btn-tactile btn-green btn-full"
              onClick={() => (s ? open("New practice", 0) : go(4))}
            >
              {s ? "Start Lesson" : "Open Demo Kit"}
            </button>
            <button
              type="button"
              className="btn-tactile btn-sky btn-full"
              onClick={() => setLensOpen(true)}
            >
              <ScanLine size={16} />
              <span>Scan with Lens</span>
            </button>
          </section>
        </aside>
      </div>

      {/* MOBILE FIXED BOTTOM NAV */}
      <nav aria-label="Mobile navigation" className="mobile-bottom-nav">
        {NAV_ITEMS.map(({ id, short, Icon }) => {
          const isActive = tab === id;
          return (
            <button
              key={id}
              type="button"
              className={`mobile-nav-btn ${isActive ? "is-active" : ""}`}
              onClick={() => {
                error("");
                go(id);
                if (id === 0) show("Path");
              }}
            >
              <Icon size={20} />
              <span>{short}</span>
            </button>
          );
        })}
      </nav>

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
    </div>
  );
}
