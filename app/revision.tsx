"use client";
import { useState } from "react";
import { CalendarDays, Check, Zap } from "lucide-react";
import { day, plan, queue, type Progress } from "../lib/plan";
import type { Study } from "./ui";

export function Revision({
  s,
  update,
  open,
}: {
  s: Study;
  update: (p: Partial<Progress>) => void;
  open: (v: string, i: number) => void;
}) {
  const weak = queue(s.attempts);
  const items = s.kit.items;
  const [editing, toggle] = useState(!!s.exam);

  let schedule: ReturnType<typeof plan> | undefined;
  try {
    schedule = plan(s, items, day());
  } catch {}

  return (
    <div className="dash-stack">
      {/* Purple Hero CTA Banner */}
      <section className="unit-banner is-purple">
        <div className="unit-banner-copy">
          <p className="unit-kicker">Revision Hub · Spaced Repetition</p>
          <h1>
            {weak.length > 0
              ? `Fix ${weak.length} Mistake${weak.length === 1 ? "" : "s"} Today`
              : "All Caught Up Today"}
          </h1>
          <p className="unit-sub">
            {weak.length > 0
              ? `Clear your due queue to lock in +${weak.length * 25} XP and protect your streak.`
              : "Practice any topic below or generate an exam study plan."}
          </p>
        </div>
        <button
          type="button"
          className="btn-tactile btn-banner-white-purple"
          onClick={() => open("New practice", weak.length ? weak[0].id : 0)}
        >
          <Zap size={16} />
          <span>
            {weak.length > 0
              ? `Fix ${weak.length} mistake${weak.length === 1 ? "" : "s"}`
              : "Start practice"}
          </span>
        </button>
      </section>

      {/* Topics & Mastery Cards */}
      <section className="dash-stack-sm">
        <div className="card-head">
          <h2>Topics &amp; Mastery</h2>
          <span className="chip-muted">{items.length} active topics</span>
        </div>

        {items.map((it, idx) => {
          const missed = weak.find((w) => w.id === idx);
          const itemAttempts = s.attempts.filter((a) => a.id === idx);
          const okCount = itemAttempts.filter((a) => a.ok).length;
          const mastery = missed
            ? Math.max(20, 60 - missed.count * 15)
            : okCount > 0
              ? 95
              : 0;
          const barColor = missed
            ? "is-gold"
            : mastery >= 90
              ? "is-green"
              : "is-purple";

          return (
            <article key={idx} className="tactile-card topic-card">
              <div className="card-head">
                <div>
                  <span
                    className={`status-pill ${
                      missed
                        ? "is-red"
                        : mastery >= 90
                          ? "is-green"
                          : "is-gold"
                    }`}
                  >
                    {missed
                      ? `${missed.count} due now`
                      : mastery >= 90
                        ? "All caught up"
                        : "Ready to practice"}
                  </span>
                  <h3>{it.topic}</h3>
                  <p className="topic-sub">{it.question}</p>
                </div>
                <button
                  type="button"
                  className={`btn-tactile btn-sm ${
                    missed ? "btn-green" : "btn-surface"
                  }`}
                  onClick={() => open("New practice", idx)}
                >
                  {missed ? "Review" : "Practice"}
                </button>
              </div>
              <div className="mastery-wrap">
                <div className="mastery-meta">
                  <span>Mastery</span>
                  <span className="tabular">{mastery}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${barColor}`}
                    style={{ width: `${mastery}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Study Plan Builder */}
      <button
        type="button"
        className="btn-tactile btn-sky"
        onClick={() => toggle(!editing)}
      >
        <CalendarDays size={16} />
        <span>{editing ? "Hide study plan" : "Make a study plan"}</span>
      </button>

      {editing && (
        <section className="tactile-card dash-stack-sm">
          <p className="dash-empty">
            Saved on this browser only. Each activity takes five minutes.
          </p>
          <div className="plan-inputs">
            <label className="field-label">
              <span>Exam date</span>
              <input
                type="date"
                className="tactile-input"
                value={s.exam}
                min={day()}
                onChange={(e) => update({ exam: e.target.value })}
              />
            </label>
            <label className="field-label">
              <span>Daily minutes</span>
              <input
                type="number"
                className="tactile-input"
                min={5}
                max={120}
                value={s.minutes || ""}
                onChange={(e) => update({ minutes: +e.target.value })}
              />
            </label>
          </div>

          {!schedule ? (
            <p className="dash-empty">
              Choose today or a later exam and 5–120 whole minutes.
            </p>
          ) : (
            <div className="dash-stack-sm">
              {["Today", "Tomorrow", "Upcoming"].map((label, j) => {
                const tasks = schedule.tasks.filter((t) =>
                  j === 2
                    ? t.date > day(new Date(), 1)
                    : t.date === day(new Date(), j),
                );
                return tasks.length ? (
                  <div key={label} className="dash-stack-xs">
                    <h3 className="plan-group-title">{label}</h3>
                    {tasks.map((t) => (
                      <article key={t.key} className="plan-task-row">
                        <div>
                          <small className="kicker-mono">
                            {t.date} · 5 min · {t.reason}
                          </small>
                          <h4>
                            {t.action} · {items[t.id].topic}
                          </h4>
                        </div>
                        <div className="row wrap gap-sm">
                          <button
                            type="button"
                            className="btn-tactile btn-sm btn-surface"
                            onClick={() => open("Flashcards", t.id)}
                          >
                            Flashcard
                          </button>
                          <button
                            type="button"
                            className="btn-tactile btn-sm btn-surface"
                            onClick={() => open("New practice", t.id)}
                          >
                            Practice
                          </button>
                          <button
                            type="button"
                            className={`btn-tactile btn-sm ${
                              t.finished ? "btn-disabled" : "btn-green"
                            }`}
                            disabled={t.finished}
                            onClick={() =>
                              update({ done: [...s.done, t.key] })
                            }
                          >
                            <Check size={13} />
                            {t.finished ? "Done" : "Mark done"}
                          </button>
                          <button
                            type="button"
                            className="btn-tactile btn-sm btn-surface"
                            disabled={s.again.includes(t.key)}
                            onClick={() =>
                              update({ again: [...s.again, t.key] })
                            }
                          >
                            Review again
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null;
              })}
              {!!schedule.pending.length && (
                <p className="dash-empty">
                  Outside your time budget · {schedule.pending.join(", ")}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
