import type { Kit } from "./domain";
export type Attempt = { id: number; at: number; ok: boolean };
export type Progress = {
  attempts: Attempt[];
  exam: string;
  minutes: number;
  done: string[];
  again: string[];
};
export function day(d = new Date(), offset = 0) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
  return [
    x.getFullYear(),
    String(x.getMonth() + 1).padStart(2, "0"),
    String(x.getDate()).padStart(2, "0"),
  ].join("-");
}
export function queue(attempts: Attempt[]) {
  const misses = new Map<number, { id: number; count: number; at: number }>();
  for (const a of attempts) {
    if (a.ok) misses.delete(a.id);
    else
      misses.set(a.id, {
        id: a.id,
        count: (misses.get(a.id)?.count ?? 0) + 1,
        at: a.at,
      });
  }
  return [...misses.values()].sort(
    (a, b) => b.count - a.count || b.at - a.at || a.id - b.id,
  );
}
export function plan(p: Progress, items: Kit["items"], today: string) {
  const { exam, minutes, attempts, done, again } = p;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(exam) ||
    exam < today ||
    day(new Date(exam + "T12:00")) !== exam ||
    !Number.isInteger(minutes) ||
    minutes < 5 ||
    minutes > 120
  )
    throw Error("Choose today or a later exam and 5–120 whole minutes.");
  const tasks: {
    id: number;
    date: string;
    action: string;
    reason: string;
    key: string;
    finished: boolean;
  }[] = [];
  const weak = queue(attempts).filter((w) => items[w.id]);
  const start = new Date(today + "T12:00");
  const pending: string[] = [];
  function add(
    id: number,
    offset: number,
    action: string,
    reason: string,
    stamp = 0,
  ) {
    for (let i = offset; i <= items.length * 3 + again.length + 1; i++) {
      const date = day(start, i);
      if (date > exam) break;
      const key = [date, id, action, stamp].join("|");
      if (
        tasks.some((t) => t.date === date && t.id === id) ||
        tasks.filter((t) => t.date === date).length >= Math.floor(minutes / 5)
      )
        continue;
      tasks.push({
        id,
        date,
        action,
        reason,
        key,
        finished: done.includes(key),
      });
      return;
    }
    pending.push(items[id].topic + " · " + action);
  }
  weak.forEach(({ id, at }) => {
    add(id, 0, "Review", "Missed in practice", at);
    if (exam > today) add(id, 1, "Recheck", "Recall it without notes", at);
  });
  again.forEach((key, i) => {
    const [date, id] = key.split("|");
    if (items[+id])
      add(
        +id,
        date >= today ? 1 : 0,
        "Review again",
        "Requested another try",
        i + 1,
      );
  });
  items.forEach((_, id) => {
    if (!weak.some((w) => w.id === id))
      add(
        id,
        0,
        attempts.length ? "Recall" : "Start with a baseline quiz",
        attempts.length ? "Keep this topic fresh" : "No attempts yet",
      );
  });
  return { tasks: tasks.sort((a, b) => a.date.localeCompare(b.date)), pending };
}
