import type { Kit } from "./domain";
import { plan as computePlan, queue, type Progress } from "./plan";
import {
  computeMilestones,
  computeStreaks,
  shiftDay,
  studyEventInputSchema,
  toKolkataDay,
  type MilestoneState,
  type NextMilestone,
  type StudyEventInput,
  type StudyEventRecord,
} from "./streak";

export type StudyKitLike = Progress & {
  id: string;
  name: string;
  kind: string;
  kit: Kit;
};

export type DashboardPlanTask = {
  studyId: string;
  studyTitle: string;
  itemIndex: number;
  topic: string;
  date: string;
  action: string;
  reason: string;
  key: string;
  finished: boolean;
};

export type DashboardWeakTopic = {
  studyId: string;
  studyTitle: string;
  itemIndex: number;
  topic: string;
  question: string;
  missCount: number;
  lastAt: number;
};

export type DashboardSummary = {
  plan: {
    todayTasks: DashboardPlanTask[];
    nextRevision: DashboardPlanTask | null;
    examDate: string;
    dailyMinutes: number;
  };
  weakTopics: DashboardWeakTopic[];
  recentActivity: StudyEventRecord[];
  currentStreak: number;
  bestStreak: number;
  studiedToday: boolean;
  countedDays: string[];
  nextMilestone: NextMilestone;
  milestones: MilestoneState[];
  storageMode: "supabase" | "local";
  syncLabel: string;
  isEmpty: boolean;
};

export function buildDashboardSummary(params: {
  studies: StudyKitLike[];
  events: StudyEventRecord[];
  todayDay?: string;
  storageMode?: "supabase" | "local";
}): DashboardSummary {
  const todayDay = params.todayDay ?? toKolkataDay();
  const storageMode = params.storageMode ?? "local";
  const syncLabel =
    storageMode === "supabase"
      ? "Synced to your Supabase account"
      : "Local workspace · No cross-device sync";

  const weakTopics: DashboardWeakTopic[] = [];
  const todayTasks: DashboardPlanTask[] = [];
  let nextRevision: DashboardPlanTask | null = null;
  let examDate = "";
  let dailyMinutes = 0;

  for (const s of params.studies) {
    const items = s.kit?.items ?? [];
    const weak = queue(s.attempts || []);
    for (const w of weak) {
      const it = items[w.id];
      if (!it) continue;
      weakTopics.push({
        studyId: s.id,
        studyTitle: s.kit.title,
        itemIndex: w.id,
        topic: it.topic,
        question: it.question,
        missCount: w.count,
        lastAt: w.at,
      });
    }

    if (s.exam) {
      try {
        const scheduled = computePlan(s, items, todayDay);
        if (!examDate) {
          examDate = s.exam;
          dailyMinutes = s.minutes;
        }
        for (const t of scheduled.tasks) {
          const it = items[t.id];
          if (!it) continue;
          const mapped: DashboardPlanTask = {
            studyId: s.id,
            studyTitle: s.kit.title,
            itemIndex: t.id,
            topic: it.topic,
            date: t.date,
            action: t.action,
            reason: t.reason,
            key: t.key,
            finished: t.finished,
          };
          if (t.date === todayDay) todayTasks.push(mapped);
          if (!nextRevision && !t.finished) nextRevision = mapped;
        }
      } catch {
        // Ignore kits with past or invalid exam dates when summarizing
      }
    }
  }

  weakTopics.sort(
    (a, b) => b.missCount - a.missCount || b.lastAt - a.lastAt,
  );

  const sortedEvents = [...params.events].sort(
    (a, b) => b.occurredAt - a.occurredAt,
  );
  const { currentStreak, bestStreak, studiedToday, countedDays } =
    computeStreaks(
      sortedEvents.map((e) => e.localDay),
      todayDay,
    );
  const { milestones, nextMilestone } = computeMilestones(
    currentStreak,
    bestStreak,
  );

  const hasAttempts = params.studies.some((s) => (s.attempts?.length ?? 0) > 0);
  const isEmpty =
    params.studies.length === 0 &&
    sortedEvents.length === 0 &&
    !hasAttempts;

  return {
    plan: {
      todayTasks,
      nextRevision,
      examDate,
      dailyMinutes,
    },
    weakTopics: weakTopics.slice(0, 6),
    recentActivity: sortedEvents.slice(0, 12),
    currentStreak,
    bestStreak,
    studiedToday,
    countedDays,
    nextMilestone,
    milestones,
    storageMode,
    syncLabel,
    isEmpty,
  };
}

/**
 * In-memory / Storage-backed adapter for browser-local mode or unit tests.
 * Enforces idempotency by (learnerId, eventId) and 1 counted day per (learnerId, localDay).
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const EVENT_STORE_PREFIX = "studyfold.events.v1.";

export function getLocalEventsStorageKey(learnerId: string): string {
  return EVENT_STORE_PREFIX + encodeURIComponent(learnerId || "local-default");
}

export function listLocalStudyEvents(
  learnerId: string,
  store?: StorageLike | null,
): StudyEventRecord[] {
  const target =
    store ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) return [];
  try {
    const raw = target.getItem(getLocalEventsStorageKey(learnerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudyEventRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordLocalStudyEvent(
  learnerId: string,
  rawInput: StudyEventInput,
  store?: StorageLike | null,
): { event: StudyEventRecord; duplicate: boolean; events: StudyEventRecord[] } {
  const input = studyEventInputSchema.parse(rawInput);
  const occurredAt = input.occurredAt ?? Date.now();
  const localDay = toKolkataDay(occurredAt);
  const existing = listLocalStudyEvents(learnerId, store);

  const dup = existing.find(
    (e) => e.learnerId === learnerId && e.eventId === input.eventId,
  );
  if (dup) {
    return { event: dup, duplicate: true, events: existing };
  }

  const record: StudyEventRecord = {
    learnerId,
    eventId: input.eventId,
    eventType: input.eventType,
    subject: input.subject,
    chapter: input.chapter ?? "",
    itemRef: input.itemRef,
    ok: input.ok,
    occurredAt,
    localDay,
  };

  const next = [record, ...existing].slice(0, 500);
  const target =
    store ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (target) {
    try {
      target.setItem(getLocalEventsStorageKey(learnerId), JSON.stringify(next));
    } catch {
      // Storage quota or unavailable; caller still receives updated in-memory list
    }
  }
  return { event: record, duplicate: false, events: next };
}

/**
 * Labelled sample profile preview ONLY (7-day milestone unlocked).
 * Never written into a real learner's storage.
 */
export function createSampleSevenDayPreviewSummary(
  todayDay: string = toKolkataDay(),
): DashboardSummary {
  const sampleEvents: StudyEventRecord[] = Array.from(
    { length: 7 },
    (_, idx) => {
      const d = shiftDay(todayDay, -(6 - idx));
      const ts = Date.parse(`${d}T14:30:00+05:30`);
      return {
        learnerId: "sample-preview",
        eventId: `sample-day-${idx + 1}`,
        eventType: idx % 2 === 0 ? "quiz_completed" : "flashcard_reviewed",
        subject: "Forces and Motion",
        chapter: "Sample preview",
        itemRef: idx % 2 === 0 ? "Normal force" : "Newton's third law",
        ok: idx !== 4,
        occurredAt: ts,
        localDay: d,
      };
    },
  );

  const summary = buildDashboardSummary({
    studies: [],
    events: sampleEvents,
    todayDay,
    storageMode: "local",
  });

  return {
    ...summary,
    syncLabel: "Sample preview profile · not a real student account",
    weakTopics: [
      {
        studyId: "sample",
        studyTitle: "Forces and Motion (Sample)",
        itemIndex: 2,
        topic: "Normal force",
        question: "Why does a book stay at rest on a level table?",
        missCount: 1,
        lastAt: sampleEvents[4].occurredAt,
      },
    ],
    isEmpty: false,
  };
}
