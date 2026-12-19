import { useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import { z } from "zod";
import { kit, type Card } from "../lib/domain";
export const saved = z.array(
  z.object({
    name: z.string(),
    pages: z.array(z.object({ n: z.number(), text: z.string() })),
    kind: z.string(),
    kit,
    id: z.string(),
    exam: z.string(),
    minutes: z.number(),
    done: z.array(z.string()),
    again: z.array(z.string()),
    attempts: z.array(
      z.object({ id: z.int().min(0).max(3), at: z.number(), ok: z.boolean() }),
    ),
  }),
);
export type Study = z.infer<typeof saved>[number];
export type Runner = (message: string, fn: () => Promise<void>) => void;
export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  data: object,
  action = "local",
  callerSignal?: AbortSignal,
): Promise<T> {
  const pdf = data instanceof File;
  const limit = pdf ? 25000 : "op" in data && data.op === "kit" ? 120000 : 0;
  const timeoutSignal = limit ? AbortSignal.timeout(limit) : undefined;
  const signal =
    timeoutSignal && callerSignal
      ? AbortSignal.any([timeoutSignal, callerSignal])
      : timeoutSignal || callerSignal;
  const r = await fetch("/api", {
    signal,
    method: "POST",
    headers: {
      "x-studyfold": action,
      "Content-Type": pdf ? "application/pdf" : "application/json",
    },
    body: pdf ? data : JSON.stringify(data),
  }).catch(() => {
    if (callerSignal?.aborted)
      throw Error("Cancelled. Edit your selection or retry whenever ready.");
    if (timeoutSignal?.aborted)
      throw Error(
        pdf
          ? "PDF extraction timed out. Try a smaller PDF or paste text."
          : "Kit generation timed out. Check Ollama and try a shorter selection.",
      );
    throw Error(
      "Cannot reach the app. Check the laptop server and your connection, then retry.",
    );
  });
  const type = r.headers.get("content-type")?.split(";")[0].trim();
  const result =
    type === "application/json" ? await r.json().catch(() => null) : null;
  if (result === null || typeof result !== "object") {
    throw Error(
      "App request failed (HTTP " +
        r.status +
        "). " +
        (r.status === 403
          ? "Check the approved demo address."
          : "Check the app URL and laptop server. Reload and retry."),
    );
  }
  if (!r.ok) {
    if (result.code === "SESSION_REQUIRED" && action === "local")
      window.dispatchEvent(new Event("studyfold-login"));
    throw new ApiError(
      typeof result.error === "string"
        ? result.error
        : "Request failed. Try again.",
      result.code,
    );
  }
  return result;
}
export function Cards({
  cards,
  start = 0,
  onReview,
}: {
  cards: Card[];
  start?: number;
  onReview?: (index: number, card: Card) => void;
}) {
  const [i, set] = useState(start),
    [back, flip] = useState(false),
    [reviewed, markReviewed] = useState<Record<number, boolean>>({});
  function move(n: number) {
    set((i + n + cards.length) % cards.length);
    flip(false);
  }
  return (
    <>
      <button className="card" onClick={() => flip(!back)}>
        <small>
          {back ? "Answer" : "Recall"} · {i + 1} / {cards.length}
        </small>
        {back ? cards[i].back : cards[i].front}
        <small>
          <RefreshCw size={15} /> Flip card
        </small>
      </button>
      <div className="row spread">
        <button onClick={() => move(-1)}>
          <ArrowLeft /> Previous
        </button>
        {onReview && (
          <button
            className={reviewed[i] ? "active" : "primary"}
            disabled={!!reviewed[i]}
            onClick={() => {
              markReviewed((prev) => ({ ...prev, [i]: true }));
              onReview(i, cards[i]);
            }}
          >
            {reviewed[i] ? "Reviewed ✓" : "Mark reviewed"}
          </button>
        )}
        <button onClick={() => move(1)}>
          Next <ArrowRight />
        </button>
      </div>
    </>
  );
}
export function Plane() {
  return (
    <svg viewBox="0 0 350 200" className="plane" aria-hidden="true" fill="none">
      <path
        d="M4 171C75 125 155 206 144 142C133 84 68 143 136 155Q189 165 221 92"
        stroke="#3764dd"
        strokeWidth="2.4"
        strokeDasharray="7 7"
      />
      <g stroke="#193883" strokeWidth="3.5" strokeLinejoin="round">
        <path d="M174 63L322 17L271 139L235 106L208 126L211 87Z" fill="white" />
        <path d="M211 87L322 17L224 96L208 126Z" fill="#6793ff" />
        <path d="M208 126L224 96L235 106Z" fill="#244fc4" />
      </g>
      <path
        d="M62 49v28m-14-14h28M310 150v18m-9-9h18"
        stroke="#f2af20"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M129 26v16m-8-8h16"
        stroke="#4069db"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
