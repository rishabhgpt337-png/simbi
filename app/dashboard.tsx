"use client";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { DashboardSummary } from "../lib/dashboard";
import { getWeekDays, toKolkataDay } from "../lib/streak";

export function DashboardPanel({
  summary,
  sampleMode,
  onToggleSample,
  onStartStudying,
  onOpenRevision,
  onTryWeakTopic,
}: {
  summary: DashboardSummary;
  sampleMode: boolean;
  onToggleSample: () => void;
  onStartStudying: () => void;
  onOpenRevision: () => void;
  onTryWeakTopic: (studyId: string, itemIndex: number) => void;
}) {
  const todayDay = toKolkataDay();
  const weekDays = getWeekDays(todayDay);
  const countedSet = new Set(summary.countedDays);

  const completedTodayCount = summary.plan.todayTasks.filter(
    (t) => t.finished,
  ).length;
  const totalTodayCount = summary.plan.todayTasks.length;

  return (
    <section className="dash-grid" aria-label="Personal study dashboard">
      {/* Blue Gradient Hero Banner (Image 2 style) */}
      <div className="dash-hero">
        <div className="dash-hero-top">
          <span className="dash-sync-pill">{summary.syncLabel}</span>
          <button
            type="button"
            className="dash-sample-btn"
            onClick={onToggleSample}
          >
            <Sparkles size={14} />
            {sampleMode ? "Exit 7-day sample" : "Preview 7-day sample"}
          </button>
        </div>

        {summary.isEmpty ? (
          <div className="dash-hero-content">
            <div>
              <h2>Start Studying</h2>
              <p>
                Build a study kit or open the demo chapter, then complete a quiz
                or flashcard review to start your streak.
              </p>
              <button
                type="button"
                className="dash-hero-cta"
                onClick={onStartStudying}
              >
                <Play size={16} /> Start Studying
              </button>
            </div>
          </div>
        ) : (
          <div className="dash-hero-content">
            <div>
              <h2>
                {summary.plan.nextRevision
                  ? `Next: ${summary.plan.nextRevision.action} · ${summary.plan.nextRevision.topic}`
                  : totalTodayCount > 0
                    ? "Today's plan is complete"
                    : "Ready for your next study session"}
              </h2>
              <p>
                {totalTodayCount > 0
                  ? `${completedTodayCount} of ${totalTodayCount} planned tasks done today · ${summary.plan.dailyMinutes || 10} min/day`
                  : summary.weakTopics.length > 0
                    ? `${summary.weakTopics.length} weak topic(s) queued for review`
                    : "Complete a quiz or flashcard review to keep your streak alive."}
              </p>
              <div className="dash-progress-bar" aria-hidden="true">
                <div
                  className="dash-progress-fill"
                  style={{
                    width:
                      totalTodayCount > 0
                        ? `${Math.round((completedTodayCount / totalTodayCount) * 100)}%`
                        : summary.studiedToday
                          ? "100%"
                          : "12%",
                  }}
                />
              </div>
              <div className="row" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="dash-hero-cta"
                  onClick={onOpenRevision}
                >
                  <CalendarDays size={16} /> Today&apos;s Plan
                </button>
                <button
                  type="button"
                  className="dash-hero-ghost"
                  onClick={onStartStudying}
                >
                  Study Kits
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Streak & 7-Day Calendar Strip (Image 1 style) */}
      <div className="dash-card">
        <div className="row spread">
          <div>
            <small className="dash-kicker">Asia/Kolkata Streak</small>
            <h3 className="dash-streak-num">
              <Flame className="flame-icon" size={22} />
              {summary.currentStreak} day{summary.currentStreak === 1 ? "" : "s"}
            </h3>
          </div>
          <div className="dash-streak-meta">
            <span>
              <Trophy size={14} /> Best: {summary.bestStreak}d
            </span>
            <span className={summary.studiedToday ? "tag-done" : "tag-open"}>
              {summary.studiedToday ? "Studied today" : "Today open"}
            </span>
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
                className={`week-day ${isToday ? "is-today" : ""} ${active ? "is-active" : ""}`}
              >
                <span className="week-label">{w.label}</span>
                <span className="week-num">{w.num}</span>
                {active && <span className="week-dot" aria-label="Studied" />}
              </div>
            );
          })}
        </div>

        <div className="milestone-box">
          <div className="row spread">
            <small className="dash-kicker">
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
                  <CheckCircle2 size={15} />
                ) : m.status === "preview" ? (
                  <Award size={15} />
                ) : (
                  <Lock size={14} />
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
        <div className="dash-card">
          <div className="row spread">
            <h3>Weak Topics</h3>
            <small>{summary.weakTopics.length} active</small>
          </div>
          {summary.weakTopics.length === 0 ? (
            <p className="dash-empty">
              No unresolved quiz misses yet. Complete a practice quiz to track
              weak topics.
            </p>
          ) : (
            <div className="dash-list">
              {summary.weakTopics.map((w) => (
                <div key={`${w.studyId}-${w.itemIndex}`} className="dash-list-row">
                  <div>
                    <strong>{w.topic}</strong>
                    <small>
                      {w.studyTitle} · Missed {w.missCount} time(s)
                    </small>
                  </div>
                  {w.studyId !== "sample" && (
                    <button
                      type="button"
                      className="pill-action"
                      onClick={() => onTryWeakTopic(w.studyId, w.itemIndex)}
                    >
                      <RotateCcw size={14} /> Retry
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dash-card">
          <div className="row spread">
            <h3>Recent Activity</h3>
            <small>{summary.recentActivity.length} logged</small>
          </div>
          {summary.recentActivity.length === 0 ? (
            <p className="dash-empty">
              No study activity logged yet. Finish a quiz question or mark a
              flashcard reviewed.
            </p>
          ) : (
            <div className="dash-list">
              {summary.recentActivity.slice(0, 5).map((ev) => (
                <div key={ev.eventId} className="dash-list-row">
                  <div>
                    <strong>{ev.itemRef}</strong>
                    <small>
                      {ev.eventType === "quiz_completed"
                        ? ev.ok === false
                          ? "Quiz (missed)"
                          : "Quiz (correct)"
                        : "Flashcard reviewed"}{" "}
                      · {ev.subject} · {ev.localDay}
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
