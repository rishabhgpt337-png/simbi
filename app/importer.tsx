import { useState, useEffect, useRef } from "react";
import { Upload, FileText, ArrowRight, Plus, NotebookPen } from "lucide-react";
import { demo, type Kit, type Page } from "../lib/domain";
import { api, Plane, type Runner, type Study } from "./ui";
export function Importer({
  library,
  select,
  run,
  busy,
}: {
  library: Study[];
  select: (s: Study) => void;
  run: Runner;
  busy: boolean;
}) {
  const [source, preview] = useState<Page[]>([]),
    [name, title] = useState(""),
    [paste, edit] = useState(false),
    [draft, type] = useState(""),
    [from, first] = useState(1),
    [to, last] = useState(1);
  const [stage, setStage] = useState("");
  const [seconds, setSeconds] = useState(0);
  const jobRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  function cancel() {
    jobRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setStage("");
  }
  useEffect(() => {
    if (!stage) return;
    const start = Date.now();
    setSeconds(0);
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [stage]);
  const empty = { minutes: 10, exam: "", attempts: [], done: [], again: [] };
  function backup() {
    select(
      library.find((x) => x.id === "demo") || {
        ...empty,
        kit: demo,
        name: "Forces and Motion",
        pages: [],
        kind: "Preloaded demo",
        id: "demo",
      },
    );
  }
  function upload(f?: File) {
    if (!f || busy) return;
    const jobId = ++jobRef.current;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    run("Reading PDF…", async () => {
      if (f.size > 10000000)
        throw Error("Choose a PDF under 10 MB, or paste the chapter.");
      setStage("Extracting PDF text");
      const pages = await api<Page[]>(f, "local", ac.signal).finally(() => {
        if (jobRef.current === jobId) setStage("");
      });
      if (jobRef.current !== jobId) return;
      if (!pages.some((p) => p.text.trim())) {
        edit(true);
        throw Error(
          "No readable text in this PDF (it may be scanned). Paste the chapter or use Scan and learn.",
        );
      }
      title(f.name);
      preview(pages);
      first(1);
      last(
        pages.length <= 100 &&
          pages.reduce((n, p) => n + p.text.length, 0) <= 200000
          ? pages.length
          : 1,
      );
      edit(false);
    });
  }
  const selected = paste
    ? [{ n: 1, text: draft.trim() }]
    : source.filter((p) => p.n >= from && p.n <= to);
  const count = selected.reduce((n, p) => n + p.text.length, 0);
  function create() {
    const jobId = ++jobRef.current;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    run("Building four topics from the selected text…", async () => {
      if (
        !paste &&
        (!Number.isInteger(from) ||
          !Number.isInteger(to) ||
          from < 1 ||
          to > source.length ||
          from > to)
      )
        throw Error("Check your page range.");
      if (count < 80 || !selected.some((p) => p.text.trim()))
        throw Error("Choose readable pages or paste at least 80 characters.");
      if (
        count > 200000 ||
        selected.length > 100 ||
        selected.some((p) => p.text.length > 14000)
      )
        throw Error(
          "Select up to 100 pages and 200,000 characters, with at most 14,000 characters per page or paste.",
        );
      setStage("Preparing the selected text");
      try {
        const src = {
          name: paste ? "Pasted chapter" : name,
          kind: paste ? "Excerpt" : "PDF",
          pages: selected,
        };
        const id = Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(JSON.stringify(src)),
            ),
          ),
        ).join("-");
        setStage("Generating four topics with local Qwen");
        const existing = library.find((x) => x.id === id);
        const kit =
          existing?.kit ??
          (await api<Kit>({ op: "kit", pages: selected }, "local", ac.signal));
        if (jobRef.current !== jobId) return;
        select(existing || { ...src, ...empty, id, kit });
      } finally {
        if (jobRef.current === jobId) setStage("");
      }
    });
  }
  return (
    <>
      <section className="intro">
        <div>
          <h1>Build a study kit</h1>
          <p>
            Turn a chapter into notes, flashcards, a quiz and a revision plan.
          </p>
        </div>
        <Plane />
      </section>
      <section className="sheet">
        <div className="row tabs">
          <button
            className={!paste ? "active" : ""}
            onClick={() => edit(false)}
          >
            <Upload /> Upload PDF
          </button>
          <button className={paste ? "active" : ""} onClick={() => edit(true)}>
            <FileText /> Paste text
          </button>
        </div>
        {paste ? (
          <textarea
            autoFocus
            rows={8}
            placeholder="Paste a chapter or a short excerpt here…"
            value={draft}
            onChange={(e) => type(e.target.value)}
          />
        ) : !source.length ? (
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files[0]);
            }}
          >
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => upload(e.target.files?.[0])}
            />
            <div className="file">
              <FileText size={34} />
              <Plus size={16} />
            </div>
            <strong>Drop your PDF here</strong>
            <small>Text-based PDF up to 10 MB</small>
            <span className="primary">
              Choose PDF <ArrowRight />
            </span>
          </label>
        ) : (
          <>
            <div className="row spread">
              <strong>{name}</strong>
              <button onClick={() => preview([])}>Change file</button>
            </div>
            <p>
              Check the chapter title and edition. Select PDF viewer pages 1–
              {source.length}, excluding contents and the next chapter.
            </p>
            <div className="row">
              <label>
                From{" "}
                <input
                  type="number"
                  value={from}
                  onChange={(e) => first(+e.target.value)}
                />
              </label>
              <label>
                Through{" "}
                <input
                  type="number"
                  value={to}
                  onChange={(e) => last(+e.target.value)}
                />
              </label>
            </div>
            <div className="preview">
              {selected.map((p) => (
                <p key={p.n}>
                  <b>Page {p.n}</b>{" "}
                  {p.text || "No text available. Paste this page instead."}
                </p>
              ))}
            </div>
          </>
        )}
        {(paste || source.length > 0) && (
          <div className="row spread">
            <small>
              {count.toLocaleString()} characters · {selected.length}{" "}
              {paste ? "excerpt" : "page(s)"}
            </small>
            <button className="primary" disabled={busy} onClick={create}>
              Build study kit <ArrowRight />
            </button>
          </div>
        )}
        {count > 1000 && (
          <p>
            Check the range before building. Simbi samples four parts across
            your selection, including the end. Blank pages are skipped.
          </p>
        )}
        {stage && (
          <div className="row spread" role="status">
            <small>
              {stage} · {seconds}s
              {seconds >= 35
                ? " · Still waiting for a validated response. The request stops automatically after two minutes."
                : ""}
            </small>
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          </div>
        )}
      </section>
      <section className="sample row">
        <span className="icon">
          <NotebookPen />
        </span>
        <div>
          <strong>Forces and Motion</strong>
          <small>Preloaded demo · 4 questions</small>
        </div>
        <button disabled={busy} onClick={backup}>
          Open demo chapter <ArrowRight />
        </button>
      </section>
      {library.length > 0 && (
        <>
          <h2>Saved kits</h2>
          {library.map((k) => (
            <button key={k.id} disabled={busy} onClick={() => select(k)}>
              {k.kit.title} · {k.kind}
            </button>
          ))}
        </>
      )}
    </>
  );
}
