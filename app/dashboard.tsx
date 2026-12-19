"use client";
import {
  Award,
  Check,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from "lucide-react";
import type { DashboardSummary } from "../lib/dashboard";
import { getWeekDays, toKolkataDay } from "../lib/streak";
import type { Study } from "./ui";
import { SimbiMascot } from "./simbi-mascot";

const NODE_OFFSETS = ["offset-left", "offset-right", "offset-center", "offset-right"];

export function DashboardPanel({
  summary,
  activeStudy,
  sampleMode,
  onToggleSample,
  onStartStudying,
  onOpenLesson,
  onOpenRevision,
  onTryWeakTopic,
}: {
  summary: DashboardSummary;
  activeStudy?: Study;
  sampleMode: boolean;
  onToggleSample: () => void;
  onStartStudying: () => void;
  onOpenLesson: (index: number) => void;
  onOpenRevision: () => void;
  onTryWeakTopic: (studyId: string, itemIndex: number) => void;
}) {
  const todayDay = toKolkataDay();
  const weekDays = getWeekDays(todayDay);
  const countedSet = new Set(summary.countedDays);

  const items = activeStudy?.kit.items ?? [];
  const attempts = activeStudy?.attempts ?? [];

  // Calculate which lesson nodes are completed from real quiz attempts
  const masteredIndices = new Set<number>();
  attempts.forEach((a) => {
    if (a.ok) masteredIndices.add(a.id);
  });

  const pathNodes =
    items.length > 0
      ? items.map((it, idx) => ({
          idx,
          label: `${idx + 1}. ${it.topic}`,
          done: masteredIndices.has(idx),
        }))
      : [
          { idx: 0, label: "1. Normal Force", done: false },
          { idx: 1, label: "2. Friction & Grip", done: false },
          { idx: 2, label: "3. Third-Law Pairs", done: false },
        ];

  const firstIncomplete = pathNodes.findIndex((n) => !n.done);
  const activeIdx = firstIncomplete === -1 ? pathNodes.length - 1 : firstIncomplete;
  const completedCount = pathNodes.filter((n) => n.done).length;

  return (
    <section className="dash-stack" aria-label="Personal study dashboard">
      {/* UNIT 1 HEADER BANNER (Feather Green tactile card) */}
      <div className="unit-banner is-green">
        <div className="unit-banner-copy">
          <p className="unit-kicker">
            {activeStudy ? `Unit 1 · ${activeStudy.kind}` : "Unit 1 · Forces & Motion"}
          </p>
          <h1>
            {activeStudy ? activeStudy.kit.title : "Equilibrium & Newton's Laws"}
          </h1>
          <p className="unit-sub">
            {activeStudy
              ? `Goal: Master all ${pathNodes.length} key concepts · ${completedCount}/${pathNodes.length} complete`
              : "Goal: Master action-reaction force pairs · Open demo or import a PDF"}
          </p>
        </div>
        <button
          type="button"
          className="btn-tactile btn-banner-white"
          onClick={() => (activeStudy ? onOpenLesson(activeIdx) : onStartStudying())}
        >
          <Play size={16} />
          <span>{activeStudy ? "Guidebook" : "Start kit"}</span>
        </button>
      </div>

      {/* WINDING VERTICAL LEARNING PATH */}
      <div className="skill-path" aria-label="Learning path">
        {pathNodes.map((node, i) => {
          const isCurrent = i === activeIdx;
          const offsetClass = NODE_OFFSETS[i % NODE_OFFSETS.length];
          return (
            <div key={node.idx} className={`path-row ${offsetClass}`}>
              <div className="path-node-wrap">
                {isCurrent && (
                  <button
                    type="button"
                    className="start-tooltip"
                    onClick={() =>
                      activeStudy ? onOpenLesson(node.idx) : onStartStudying()
                    }
                  >
                    Start
                  </button>
                )}
                <button
                  type="button"
                  className={`path-node ${
                    node.done
                      ? "is-done"
                      : isCurrent
                        ? "is-current"
                        : "is-open"
                  }`}
                  onClick={() =>
                    activeStudy ? onOpenLesson(node.idx) : onStartStudying()
                  }
                  aria-label={node.label}
                >
                  {node.done ? (
                    i === 1 ? (
                      <Star size={28} fill="currentColor" />
                    ) : (
                      <Check size={30} strokeWidth={3} />
                    )
                  ) : isCurrent ? (
                    <Zap size={32} fill="currentColor" />
                  ) : (
                    <Play size={26} fill="currentColor" />
                  )}
                </button>
                <span
                  className={`path-label ${isCurrent ? "is-current" : ""}`}
                >
                  {node.label}
                </span>
              </div>

              {isCurrent && (
                <div className="path-mascot-tip">
                  <SimbiMascot size={38} state="idle" />
                  <p>
                    Tap <strong>Start</strong> to earn +25 XP!
                  </p>
                </div>
              )}
            </div>
          );
        })}

        {/* Unit Milestone Chest */}
        <div className="path-row offset-right">
          <div className="path-node-wrap">
            <button
              type="button"
              className="path-node is-chest"
              onClick={onOpenRevision}
              aria-label="Unit 1 Milestone Chest"
            >
              <Trophy size={28} />
            </button>
            <span className="path-label">Unit 1 Chest</span>
          </div>
        </div>
      </div>

      {/* UNIT 2 LOCKED BANNER (Purple Book 1 CS XII) */}
      <div className="unit-banner is-purple">
        <div className="unit-banner-copy">
          <p className="unit-kicker">Unit 2 · Book 1 CS XII</p>
          <h2>HTML &amp; Document Structure</h2>
          <p className="unit-sub">
            Goal: Nest &lt;HEAD&gt;, &lt;TITLE&gt;, and &lt;BODY&gt; tags · Explore in Book 1
          </p>
        </div>
        <Lock size={28} />
      </div>

      {/* Compact Asia/Kolkata Streak & 7-Day Strip */}
      <div className="tactile-card">
        <div className="card-head">
          <div>
            <small className="kicker-mono">
              Asia/Kolkata Streak · {summary.syncLabel}
            </small>
            <h3 className="streak-heading">
              <Flame size={20} className="icon-gold" />
              {summary.currentStreak} day{summary.currentStreak === 1 ? "" : "s"}
            </h3>
          </div>
          <div className="row gap-sm">
            <span className="chip-gold">
              <Trophy size={13} /> Best: {summary.bestStreak}d
            </span>
            <button
              type="button"
              className="chip-sample"
              onClick={onToggleSample}
            >
              <Sparkles size={13} />
              {sampleMode ? "Exit sample" : "Preview 7d"}
            </button>
          </div>
        </div>

        <div className="week-strip" role="list" aria-label="This week">
          {weekDays.map((w) => {
            const isToday = w.day === todayDay;
            const active = countedSet.has(w.day);
            return (
              <div
                key={w.day}
                role="listitem"
                className={`week-day ${isToday ? "is-today" : ""} ${
                  active ? "is-active" : ""
                }`}
              >
                <span className="week-label">{w.label}</span>
                <span className="week-num">{w.num}</span>
                {active && <span className="week-dot" aria-label="Studied" />}
              </div>
            );
          })}
        </div>

        <div className="milestone-box">
          <div className="card-head">
            <small className="kicker-mono">
              {summary.nextMilestone.threshold
                ? `Next milestone: ${summary.nextMilestone.threshold} days (${summary.nextMilestone.remainingDays} to go)`
                : "All demo milestones reached"}
            </small>
            <small className="preview-label">Reward preview · not redeemable</small>
          </div>
          <div className="milestone-row">
            {summary.milestones.map((m) => (
              <div key={m.threshold} className={`milestone-pill is-${m.status}`}>
                {m.status === "unlocked" ? (
                  <CheckCircle2 size={14} />
                ) : m.status === "preview" ? (
                  <Award size={14} />
                ) : (
                  <Lock size={13} />
                )}
                <span>
                  {m.threshold}d · {m.title}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Weak Topics + Recent Activity */}
      <div className="dash-two-col">
        <div className="tactile-card">
          <div className="card-head">
            <h3>Weak Topics</h3>
            <span className="chip-muted">{summary.weakTopics.length} active</span>
          </div>
          {summary.weakTopics.length === 0 ? (
            <p className="dash-empty">
              No unresolved quiz misses yet. Complete a practice lesson to track weak topics.
            </p>
          ) : (
            <div className="dash-list">
              {summary.weakTopics.map((w) => (
                <div
                  key={`${w.studyId}-${w.itemIndex}`}
                  className="dash-list-row"
                >
                  <div>
                    <strong>{w.topic}</strong>
                    <small>
                      {w.studyTitle} · Missed {w.missCount}x
                    </small>
                  </div>
                  {w.studyId !== "sample" && (
                    <button
                      type="button"
                      className="btn-tactile btn-sm btn-green"
                      onClick={() => onTryWeakTopic(w.studyId, w.itemIndex)}
                    >
                      <RotateCcw size={13} /> Retry
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="tactile-card">
          <div className="card-head">
            <h3>Recent Activity</h3>
            <span className="chip-muted">
              {summary.recentActivity.length} logged
            </span>
          </div>
          {summary.recentActivity.length === 0 ? (
            <p className="dash-empty">
              No study activity logged yet. Finish a lesson question or flip a flashcard.
            </p>
          ) : (
            <div className="dash-list">
              {summary.recentActivity.slice(0, 4).map((ev) => (
                <div key={ev.eventId} className="dash-list-row">
                  <div>
                    <strong>{ev.itemRef}</strong>
                    <small>
                      {ev.eventType === "quiz_completed"
                        ? ev.ok === false
                          ? "Quiz (missed)"
                          : "Quiz (correct)"
                        : "Flashcard reviewed"}{" "}
                      · {ev.localDay}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
