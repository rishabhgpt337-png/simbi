import { z } from "zod";

export const STUDY_TIMEZONE = "Asia/Kolkata";
export const MILESTONE_THRESHOLDS = [3, 7, 14] as const;
export const REWARD_PREVIEW_LABEL = "Reward preview · not redeemable";

export const studyEventTypeSchema = z.enum([
  "quiz_completed",
  "flashcard_reviewed",
]);

export const studyEventInputSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  eventType: studyEventTypeSchema,
  subject: z.string().trim().min(1).max(200),
  chapter: z.string().trim().max(200).optional(),
  itemRef: z.string().trim().min(1).max(300),
  ok: z.boolean().optional(),
  occurredAt: z.number().int().positive().optional(),
});

export type StudyEventType = z.infer<typeof studyEventTypeSchema>;
export type StudyEventInput = z.infer<typeof studyEventInputSchema>;

export type StudyEventRecord = {
  learnerId: string;
  eventId: string;
  eventType: StudyEventType;
  subject: string;
  chapter: string;
  itemRef: string;
  ok?: boolean;
  occurredAt: number;
  localDay: string;
};

export type MilestoneState = {
  threshold: (typeof MILESTONE_THRESHOLDS)[number];
  title: string;
  label: string;
  status: "unlocked" | "preview" | "locked";
};

export type NextMilestone = {
  threshold: (typeof MILESTONE_THRESHOLDS)[number] | null;
  remainingDays: number;
  label: string;
};

const kolkataFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: STUDY_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Format an epoch timestamp (ms) into YYYY-MM-DD in Asia/Kolkata. */
export function toKolkataDay(timestampMs: number = Date.now()): string {
  return kolkataFormatter.format(new Date(timestampMs));
}

/** Shift a YYYY-MM-DD date string by deltaDays without DST drift. */
export function shiftDay(dayStr: string, deltaDays: number): string {
  const [y, m, d] = dayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Return the 7 days (Sun..Sat) of the week containing todayDay in Asia/Kolkata. */
export function getWeekDays(todayDay: string): { day: string; label: string; num: string }[] {
  const [y, m, d] = todayDay.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dow = dt.getUTCDay(); // 0 = Sun
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return Array.from({ length: 7 }, (_, i) => {
    const dayStr = shiftDay(todayDay, i - dow);
    return {
      day: dayStr,
      label: labels[i],
      num: String(Number(dayStr.slice(8, 10))),
    };
  });
}

/**
 * Compute currentStreak, bestStreak, and studiedToday from a set of counted YYYY-MM-DD days.
 * - currentStreak counts consecutive days ending today, or ending yesterday if today is still open.
 * - If last active day is older than yesterday, currentStreak = 0.
 * - bestStreak is the longest historical run and survives gaps.
 */
export function computeStreaks(
  countedDays: Iterable<string>,
  todayDay: string = toKolkataDay(),
): {
  currentStreak: number;
  bestStreak: number;
  studiedToday: boolean;
  countedDays: string[];
} {
  const validDays = Array.from(
    new Set(
      Array.from(countedDays).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
    ),
  ).sort();

  const daySet = new Set(validDays);
  const studiedToday = daySet.has(todayDay);
  const yesterday = shiftDay(todayDay, -1);

  let currentStreak = 0;
  let cursor = studiedToday ? todayDay : daySet.has(yesterday) ? yesterday : "";
  while (cursor && daySet.has(cursor)) {
    currentStreak++;
    cursor = shiftDay(cursor, -1);
  }

  let bestStreak = 0;
  let run = 0;
  let prev = "";
  for (const d of validDays) {
    if (prev && shiftDay(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prev = d;
  }

  return { currentStreak, bestStreak, studiedToday, countedDays: validDays };
}

const MILESTONE_TITLES: Record<(typeof MILESTONE_THRESHOLDS)[number], string> = {
  3: "3-Day Spark",
  7: "7-Day Focus",
  14: "14-Day Mastery",
};

export function computeMilestones(
  currentStreak: number,
  bestStreak: number,
): { milestones: MilestoneState[]; nextMilestone: NextMilestone } {
  const nextThreshold =
    MILESTONE_THRESHOLDS.find((t) => t > currentStreak) ?? null;

  const milestones: MilestoneState[] = MILESTONE_THRESHOLDS.map((threshold) => {
    const status: MilestoneState["status"] =
      bestStreak >= threshold || currentStreak >= threshold
        ? "unlocked"
        : threshold === nextThreshold && currentStreak > 0
          ? "preview"
          : "locked";
    return {
      threshold,
      title: MILESTONE_TITLES[threshold],
      label: REWARD_PREVIEW_LABEL,
      status,
    };
  });

  const nextMilestone: NextMilestone = nextThreshold
    ? {
        threshold: nextThreshold,
        remainingDays: nextThreshold - currentStreak,
        label: REWARD_PREVIEW_LABEL,
      }
    : {
        threshold: null,
        remainingDays: 0,
        label: REWARD_PREVIEW_LABEL,
      };

  return { milestones, nextMilestone };
}
