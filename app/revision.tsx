import { useState } from "react";
import { CalendarDays, Check, RotateCcw } from "lucide-react";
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
  const weak = queue(s.attempts),
    items = s.kit.items;
  const [editing, toggle] = useState(!!s.exam);
  let schedule: ReturnType<typeof plan> | undefined;
  try {
    schedule = plan(s, items, day());
  } catch {}
  return (
    <>
      <h2>Next Review</h2>
      <section className="sheet">
        {!weak.length && (
          <p>
            {s.attempts.length
              ? "No unresolved mistakes."
              : "Take a baseline quiz to find topics to review."}
          </p>
        )}
        {weak.map((w) => (
          <article key={w.id}>
            <h3>{items[w.id].topic}</h3>
            <p>{items[w.id].question}</p>
            <small>Missed {w.count} time(s) in practice</small>
            <button onClick={() => open("New practice", w.id)}>
              <RotateCcw /> Try again
            </button>
          </article>
        ))}
        {!weak.length && (
          <button onClick={() => open("New practice", 0)}>
            Start practice
          </button>
        )}
      </section>
      <button className="primary" onClick={() => toggle(!editing)}>
        <CalendarDays /> Make a study plan
      </button>
      {editing && (
        <>
          <p>Saved on this browser only. Each activity takes five minutes.</p>
          <div className="row">
            <label>
              Exam date{" "}
              <input
                type="date"
                value={s.exam}
                min={day()}
                onChange={(e) => update({ exam: e.target.value })}
              />
            </label>
            <label>
              Daily minutes{" "}
              <input
                type="number"
                min={5}
                max={120}
                value={s.minutes || ""}
                onChange={(e) => update({ minutes: +e.target.value })}
              />
            </label>
          </div>
          {!schedule ? (
            <p>Choose today or a later exam and 5–120 whole minutes.</p>
          ) : (
            <>
              {["Today", "Tomorrow", "Upcoming"].map((label, j) => {
                const tasks = schedule.tasks.filter((t) =>
                  j === 2
                    ? t.date > day(new Date(), 1)
                    : t.date === day(new Date(), j),
                );
                return tasks.length ? (
                  <div key={label}>
                    <h2>{label}</h2>
                    <section className="sheet">
                      {tasks.map((t) => (
                        <article key={t.key}>
                          <small>
                            {t.date} · 5 min · {t.reason}
                          </small>
                          <h3>
                            {t.action} · {items[t.id].topic}
                          </h3>
                          <div className="row">
                            <button onClick={() => open("Flashcards", t.id)}>
                              Flashcard
                            </button>
                            <button onClick={() => open("New practice", t.id)}>
                              Practice
                            </button>
                            <button
                              disabled={t.finished}
                              onClick={() =>
                                update({ done: [...s.done, t.key] })
                              }
                            >
                              <Check />
                              {t.finished ? "Done" : "Mark done"}
                            </button>
                            <button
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
                    </section>
                  </div>
                ) : null;
              })}
              {!!schedule.pending.length && (
                <p>Outside your time budget · {schedule.pending.join(", ")}</p>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
