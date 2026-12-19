import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDashboardSummary,
  createSampleSevenDayPreviewSummary,
  listLocalStudyEvents,
  recordLocalStudyEvent,
  type StorageLike,
} from "../lib/dashboard";
import {
  computeMilestones,
  computeStreaks,
  REWARD_PREVIEW_LABEL,
  toKolkataDay,
} from "../lib/streak";
import { demo } from "../lib/domain";
import { GET as studyGet, POST as studyPost } from "../app/api/study/route";

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

test("India midnight (Asia/Kolkata) boundary maps UTC timestamps accurately", () => {
  const beforeMidnightIST = Date.parse("2026-12-18T18:29:59Z"); // 23:59:59 IST
  const atMidnightIST = Date.parse("2026-12-18T18:30:00Z"); // 00:00:00 IST on Dec 19
  assert.equal(toKolkataDay(beforeMidnightIST), "2026-12-18");
  assert.equal(toKolkataDay(atMidnightIST), "2026-12-19");
});

test("quiz completion -> activity persists across reload, same-day & retry idempotency", () => {
  const storage = new MemoryStorage();
  const learner = "student-a";
  const ts1 = Date.parse("2026-12-19T10:00:00+05:30");

  const first = recordLocalStudyEvent(
    learner,
    {
      eventId: "quiz:demo:0:1",
      eventType: "quiz_completed",
      subject: "Forces and Motion",
      chapter: "Preloaded demo",
      itemRef: "Net force",
      ok: true,
      occurredAt: ts1,
    },
    storage,
  );
  assert.equal(first.duplicate, false);

  // Retry with same eventId must not duplicate
  const retry = recordLocalStudyEvent(
    learner,
    {
      eventId: "quiz:demo:0:1",
      eventType: "quiz_completed",
      subject: "Forces and Motion",
      chapter: "Preloaded demo",
      itemRef: "Net force",
      ok: true,
      occurredAt: ts1,
    },
    storage,
  );
  assert.equal(retry.duplicate, true);
  assert.equal(retry.events.length, 1);

  // Second distinct event on same Asia/Kolkata day must not add a second streak day
  const ts2 = Date.parse("2026-12-19T21:00:00+05:30");
  recordLocalStudyEvent(
    learner,
    {
      eventId: "card:demo:1:2026-12-19",
      eventType: "flashcard_reviewed",
      subject: "Forces and Motion",
      chapter: "Preloaded demo",
      itemRef: "Can balanced forces act on a moving object?",
      occurredAt: ts2,
    },
    storage,
  );

  // Simulate reload by reading fresh from storage
  const reloadedEvents = listLocalStudyEvents(learner, storage);
  assert.equal(reloadedEvents.length, 2);

  const summary = buildDashboardSummary({
    studies: [
      {
        id: "demo",
        name: "Forces and Motion",
        kind: "Preloaded demo",
        kit: demo,
        attempts: [{ id: 0, at: ts1, ok: true }],
        exam: "2026-12-25",
        minutes: 10,
        done: [],
        again: [],
      },
    ],
    events: reloadedEvents,
    todayDay: "2026-12-19",
    storageMode: "local",
  });

  assert.equal(summary.currentStreak, 1);
  assert.equal(summary.bestStreak, 1);
  assert.equal(summary.studiedToday, true);
  assert.equal(summary.countedDays.length, 1);
  assert.equal(summary.recentActivity.length, 2);
});

test("yesterday keeps streak alive, missed day resets current but preserves best", () => {
  const alive = computeStreaks(["2026-12-16", "2026-12-17", "2026-12-18"], "2026-12-19");
  assert.equal(alive.studiedToday, false);
  assert.equal(alive.currentStreak, 3);
  assert.equal(alive.bestStreak, 3);

  const broken = computeStreaks(
    ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-16"],
    "2026-12-19",
  );
  assert.equal(broken.currentStreak, 0);
  assert.equal(broken.bestStreak, 4);
});

test("separate learner sessions are isolated and fresh profile shows real empty state", () => {
  const storage = new MemoryStorage();
  recordLocalStudyEvent(
    "student-a",
    {
      eventId: "quiz:a:1",
      eventType: "quiz_completed",
      subject: "Forces",
      itemRef: "Net force",
      ok: false,
      occurredAt: Date.parse("2026-12-19T11:00:00+05:30"),
    },
    storage,
  );

  const eventsB = listLocalStudyEvents("student-b", storage);
  assert.equal(eventsB.length, 0);

  const summaryB = buildDashboardSummary({
    studies: [],
    events: eventsB,
    todayDay: "2026-12-19",
    storageMode: "local",
  });
  assert.equal(summaryB.isEmpty, true);
  assert.equal(summaryB.currentStreak, 0);
  assert.equal(summaryB.bestStreak, 0);
  assert.equal(summaryB.recentActivity.length, 0);
  assert.equal(summaryB.weakTopics.length, 0);
});

test("rewards preview thresholds and sample 7-day preview", () => {
  const { milestones, nextMilestone } = computeMilestones(3, 3);
  assert.equal(milestones[0].status, "unlocked");
  assert.equal(milestones[1].status, "preview");
  assert.equal(milestones[2].status, "locked");
  assert.equal(milestones[0].label, REWARD_PREVIEW_LABEL);
  assert.equal(nextMilestone.threshold, 7);
  assert.equal(nextMilestone.remainingDays, 4);

  const sample = createSampleSevenDayPreviewSummary("2026-12-19");
  assert.equal(sample.currentStreak, 7);
  assert.equal(sample.milestones[1].status, "unlocked");
  assert.match(sample.syncLabel, /Sample preview/i);
});

test("/api/study returns local mode cleanly when Supabase env is absent", async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    const reqGet = new Request("http://127.0.0.1:3000/api/study", {
      method: "GET",
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
        "x-studyfold": "local",
      },
    });
    const resGet = await studyGet(reqGet);
    assert.equal(resGet.status, 200);
    const bodyGet = await resGet.json();
    assert.equal(bodyGet.configured, false);
    assert.equal(bodyGet.mode, "local");

    const reqPost = new Request("http://127.0.0.1:3000/api/study", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
        "x-studyfold": "local",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });
    const resPost = await studyPost(reqPost);
    assert.equal(resPost.status, 200);
    const bodyPost = await resPost.json();
    assert.equal(bodyPost.configured, false);
    assert.equal(bodyPost.mode, "local");
  } finally {
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  }
});
