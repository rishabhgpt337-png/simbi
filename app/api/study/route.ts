import { authorize, failure } from "../../../lib/access";
import {
  studyEventInputSchema,
  toKolkataDay,
  type StudyEventRecord,
} from "../../../lib/streak";
import { isSupabaseConfigured, verifySupabaseUser } from "../../../lib/supabase";

export async function GET(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;

  if (!isSupabaseConfigured()) {
    return Response.json(
      { configured: false, mode: "local", events: [], countedDays: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const verified = await verifySupabaseUser(req.headers.get("authorization"));
  if (!verified) {
    return failure(
      401,
      "AUTH_REQUIRED",
      "Sign in with Google to sync your dashboard.",
    );
  }

  const { user, client } = verified;
  const [{ data: events, error: evErr }, { data: days, error: dayErr }] =
    await Promise.all([
      client
        .from("study_events")
        .select(
          "learner_id, event_id, event_type, subject, chapter, item_ref, ok, occurred_at, local_day",
        )
        .eq("learner_id", user.id)
        .order("occurred_at", { ascending: false })
        .limit(100),
      client
        .from("study_days")
        .select("local_day")
        .eq("learner_id", user.id)
        .order("local_day", { ascending: false })
        .limit(365),
    ]);

  if (evErr || dayErr) {
    return failure(
      500,
      "DB_READ_FAILED",
      "Could not load your study progress from Supabase.",
    );
  }

  const mapped: StudyEventRecord[] = (events ?? []).map((row) => ({
    learnerId: String(row.learner_id),
    eventId: String(row.event_id),
    eventType: row.event_type,
    subject: String(row.subject),
    chapter: String(row.chapter ?? ""),
    itemRef: String(row.item_ref),
    ok: typeof row.ok === "boolean" ? row.ok : undefined,
    occurredAt: new Date(row.occurred_at).getTime(),
    localDay: String(row.local_day),
  }));

  const countedDays = (days ?? []).map((d) => String(d.local_day));

  return Response.json(
    { configured: true, mode: "supabase", events: mapped, countedDays },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;

  if (!isSupabaseConfigured()) {
    return Response.json(
      { configured: false, mode: "local" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const verified = await verifySupabaseUser(req.headers.get("authorization"));
  if (!verified) {
    return failure(
      401,
      "AUTH_REQUIRED",
      "Sign in with Google to record your study activity.",
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return failure(400, "INVALID_INPUT", "Invalid JSON payload.");
  }

  const parsed = studyEventInputSchema.safeParse(body);
  if (!parsed.success) {
    return failure(400, "INVALID_INPUT", "Invalid study event payload.");
  }

  const { user, client } = verified;
  const now = Date.now();
  const localDay = toKolkataDay(now);
  const input = parsed.data;

  const { error: evErr } = await client.from("study_events").upsert(
    {
      learner_id: user.id,
      event_id: input.eventId,
      event_type: input.eventType,
      subject: input.subject,
      chapter: input.chapter ?? "",
      item_ref: input.itemRef,
      ok: input.ok ?? null,
      occurred_at: new Date(now).toISOString(),
      local_day: localDay,
    },
    { onConflict: "learner_id,event_id", ignoreDuplicates: true },
  );

  if (evErr) {
    return failure(
      500,
      "DB_WRITE_FAILED",
      "Could not save study event to Supabase.",
    );
  }

  const { error: dayErr } = await client.from("study_days").upsert(
    {
      learner_id: user.id,
      local_day: localDay,
      first_event_at: new Date(now).toISOString(),
    },
    { onConflict: "learner_id,local_day", ignoreDuplicates: true },
  );

  if (dayErr) {
    return failure(
      500,
      "DB_WRITE_FAILED",
      "Could not update study day streak in Supabase.",
    );
  }

  return Response.json(
    {
      configured: true,
      mode: "supabase",
      event: {
        learnerId: user.id,
        eventId: input.eventId,
        eventType: input.eventType,
        subject: input.subject,
        chapter: input.chapter ?? "",
        itemRef: input.itemRef,
        ok: input.ok,
        occurredAt: now,
        localDay,
      } satisfies StudyEventRecord,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
