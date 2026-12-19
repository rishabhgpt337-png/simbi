import { hint } from "../../lib/hint";
import { authorize, failure } from "../../lib/access";
import { execFile } from "node:child_process";
import { z } from "zod";
import { ask, generate, type Timings } from "../../lib/model";
import { page, card } from "../../lib/domain";
const text = z.string().trim().min(1).max(1200);
const input = z.object({
  op: z.enum(["kit", "scan", "lookup", "chapters", "cards", "book", "ask"]),
  q: text.optional(),
  chapter: z.string().max(10).optional(),
  mode: z.enum(["Hint", "Explain simply", "Direct answer"]).optional(),
  pages: z.array(page).max(100).optional(),
  image: z
    .string()
    .max(4200000)
    .regex(/^[A-Za-z0-9+/=]+$/)
    .optional(),
});
type Passage = { scan_page: number; text: string };
function read(data: Buffer, pdf = false) {
  return new Promise<unknown>((resolve, reject) => {
    const proc = execFile(
      "python",
      ["-I", "source.py", pdf ? "pdf" : "book"],
      { windowsHide: true, timeout: 15000, maxBuffer: 8000000 },
      (error, out) => {
        try {
          if (error) throw error;
          resolve(JSON.parse(out));
        } catch {
          reject(
            Error(
              pdf
                ? "Cannot read PDF. Use an unlocked PDF under 401 pages or paste text."
                : "Cannot open the local index. Check BOOK1_DIR and Python.",
            ),
          );
        }
      },
    );
    proc.stdin?.on("error", () => {});
    proc.stdin?.end(data);
  });
}
async function handle(req: Request, times: Timings) {
  const pdf = req.headers.get("content-type") === "application/pdf";
  const size = Number(req.headers.get("content-length"));
  if (!size || size > (pdf ? 10000000 : 4500000))
    throw Error("File too large. Limit PDF to 10 MB and photo to 3 MB.");
  const bytes = Buffer.from(await req.arrayBuffer());
  if (pdf) {
    const start = performance.now();
    try {
      return await read(bytes, true);
    } finally {
      times.extract = performance.now() - start;
    }
  }
  const data = input.parse(JSON.parse(bytes.toString()));
  const { op, q, mode, chapter, pages, image } = data;
  if (op === "kit" && pages?.length) {
    return generate(pages, times, req.signal);
  }
  if (op === "scan" && image)
    return ask(
      z.object({ transcript: z.string().max(1200) }),
      "Transcribe only the complete visible question. Ignore partially cropped lines at the edges. Do not solve it. Return empty transcript if unclear.",
      {},
      110,
      image,
    );
  if (op === "chapters" || (op === "lookup" && chapter && q))
    return read(bytes);
  if (op === "cards" && chapter) {
    const sources = (await read(bytes)) as Passage[];
    if (!sources.length) throw Error("No lesson passages available.");
    return ask(
      z.object({ cards: z.array(card).length(4) }),
      "Write four simple flashcards, one per lesson excerpt, covering distinct concepts. Ignore scan errors.",
      sources,
      650,
    );
  }
  if ((op === "book" || op === "ask") && q) {
    const sources: Passage[] = chapter
      ? ((await read(bytes)) as Passage[])
      : [];
    if (
      op === "book" &&
      (!sources.length ||
        /diagram|circuit drawing|draw |write (a )?(program|code)/i.test(q))
    )
      throw Error(
        "Please check the original page or correct the wording. Insufficient reliable lesson evidence.",
      );
    const context =
      pages?.map((p) => ({ scan_page: p.n, text: p.text })) ?? sources;
    if (op === "ask" && !mode) throw Error("Choose how you would like help.");
    if (op === "ask" && mode === "Hint") return hint(q, context, chapter);
    if (!context.length) {
      const general = await ask(
        z.object({ answer: text }),
        mode === "Explain simply"
          ? "Explain the student question from general knowledge as if teaching a 5-to-6-year-old kid: use simple everyday words, no jargon, and one concrete everyday example in 3 short sentences. Reply in the same language as the question."
          : "Answer the student question directly from general knowledge in 2 short sentences. Reply in the same language as the question.",
        { question: q },
        mode === "Explain simply" ? 115 : 85,
      );
      return { ...general, refs: [] };
    }
    const schema = z.object({
      answer: text,
      supported: z.boolean(),
      ...(op === "book" ? { idea: text, term: text, meaning: text } : {}),
    });
    const r = await ask(
      schema,
      "Set supported true only if provided passages directly answer the question. " +
        (op === "book"
          ? "Use only the passages. Give a brief two-sentence answer, one key idea, one hard term and plain meaning."
          : "If unsupported answer from general knowledge. Reply in the same language as the question. " +
            (mode === "Explain simply"
              ? "Explain as if teaching a 5-to-6-year-old kid using simple everyday words, no jargon, and one concrete everyday example in 3 short sentences."
              : "Give a direct answer in 2 short sentences.")),
      { question: q, passages: context },
      op === "book" ? 350 : mode === "Explain simply" ? 115 : 85,
    );
    if (op === "book" && !r.supported)
      throw Error(
        "The lesson excerpts do not support this answer. Correct the text or try another exercise.",
      );
    return {
      ...r,
      refs: r.supported ? [...new Set(context.map((p) => p.scan_page))] : [],
    };
  }
  throw Error("Check your input.");
}
let running = 0;
export async function POST(req: Request) {
  const times: Timings = {};
  const start = performance.now();
  const response = await respond(req, times);
  times.total = performance.now() - start;
  response.headers.set(
    "Server-Timing",
    Object.entries(times)
      .map(([name, ms]) =>
        name === "attempts"
          ? 'attempts;desc="' + ms + '"'
          : name + ";dur=" + ms.toFixed(1),
      )
      .join(", "),
  );
  return response;
}
async function respond(req: Request, times: Timings) {
  const denied = await authorize(req);
  if (denied) return denied;
  if (running >= 4)
    return failure(
      429,
      "BUSY",
      "The demo is busy. Wait for the current answer and retry.",
    );
  running++;
  try {
    return Response.json(await handle(req, times), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return failure(
        400,
        "INVALID_INPUT",
        "Check the input format and length.",
      );
    if (!(e instanceof Error))
      return failure(500, "SERVER_ERROR", "Restart the app and retry.");
    const message = e.message;
    if (message.startsWith("Qwen is busy"))
      return failure(429, "MODEL_BUSY", message);
    if (/^(Local Qwen|Ollama|Qwen returned)/.test(message))
      return failure(502, "MODEL_ERROR", message);
    if (message.startsWith("Cannot open the local index"))
      return failure(503, "BOOK_INDEX", message);
    return failure(400, "REQUEST_ERROR", message);
  } finally {
    running--;
  }
}
