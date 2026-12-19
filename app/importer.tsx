"use client";
import { useState } from "react";
import {
  ArrowRight,
  Camera,
  FileText,
  NotebookPen,
  ScanLine,
  Upload,
} from "lucide-react";
import { demo, type Kit, type Page } from "../lib/domain";
import { api, type Runner, type Study } from "./ui";

export function Importer({
  library,
  select,
  run,
  busy,
  onOpenLens,
}: {
  library: Study[];
  select: (s: Study) => void;
  run: Runner;
  busy: boolean;
  onOpenLens?: () => void;
}) {
  const [source, preview] = useState<Page[]>([]);
  const [name, title] = useState("");
  const [paste, edit] = useState(false);
  const [draft, type] = useState("");
  const [from, first] = useState(1);
  const [to, last] = useState(1);

  const empty = { minutes: 10, exam: "", attempts: [], done: [], again: [] };
  const activeStep = source.length || draft.length >= 80 ? 2 : 1;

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
    run("Reading PDF…", async () => {
      if (f.size > 10000000)
        throw Error("Choose a PDF under 10 MB, or paste the chapter.");
      const pages = await api<Page[]>(f);
      if (!pages.some((p) => p.text.trim())) {
        edit(true);
        throw Error("No readable text. Paste the chapter instead.");
      }
      title(f.name);
      preview(pages);
      first(1);
      last(1);
      edit(false);
    });
  }

  const selected = paste
    ? [{ n: 1, text: draft.trim() }]
    : source.filter((p) => p.n >= from && p.n <= to);
  const count = selected.reduce((n, p) => n + p.text.length, 0);

  function create() {
    run(
      "Qwen is building your study kit. This can take a few minutes…",
      async () => {
        if (
          !paste &&
          (!Number.isInteger(from) ||
            !Number.isInteger(to) ||
            from < 1 ||
            to > source.length ||
            from > to)
        )
          throw Error("Check your page range.");
        if (count < 80 || selected.some((p) => !p.text.trim()))
          throw Error("Choose readable pages or paste at least 80 characters.");
        if (count > 7000)
          throw Error("Shorten the excerpt to 7,000 characters.");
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
        select(
          library.find((x) => x.id === id) || {
            ...src,
            ...empty,
            id,
            kit: await api<Kit>({ op: "kit", pages: selected }),
          },
        );
      },
    );
  }

  return (
    <div className="dash-stack">
      {/* Sky Blue Lens Banner */}
      <section className="unit-banner is-sky">
        <div className="unit-banner-copy">
          <p className="unit-kicker">Importer &amp; Lens Scanner</p>
          <h1>Turn Pages into Flashcards</h1>
          <p className="unit-sub">
            Scan a textbook photo or upload a PDF in 3 quick steps
          </p>
        </div>
        <ScanLine size={36} />
      </section>

      {/* 3-Step Wizard Bar */}
      <div className="wizard-tabs">
        <button
          type="button"
          className={`wizard-tab ${activeStep === 1 ? "is-active" : ""}`}
          onClick={() => edit(false)}
        >
          1. Upload / Scan
        </button>
        <button
          type="button"
          className={`wizard-tab ${activeStep === 2 ? "is-active" : ""}`}
        >
          2. Review Pages
        </button>
        <button
          type="button"
          className="wizard-tab"
          onClick={backup}
        >
          3. 1-Min Warm-up
        </button>
      </div>

      {/* Upload / Paste Card */}
      <section className="tactile-card dash-stack-sm">
        <div className="card-head">
          <h2>Camera &amp; Document Frame</h2>
          <span className="status-pill is-sky">PDF · Text · Lens</span>
        </div>

        <div className="mode-toggle-row">
          <button
            type="button"
            className={`btn-tactile btn-sm ${!paste ? "btn-sky" : "btn-surface"}`}
            onClick={() => edit(false)}
          >
            <Upload size={15} /> Upload PDF
          </button>
          <button
            type="button"
            className={`btn-tactile btn-sm ${paste ? "btn-sky" : "btn-surface"}`}
            onClick={() => edit(true)}
          >
            <FileText size={15} /> Paste text
          </button>
          {onOpenLens && (
            <button
              type="button"
              className="btn-tactile btn-sm btn-green"
              onClick={onOpenLens}
            >
              <Camera size={15} /> Simbi Lens
            </button>
          )}
        </div>

        {paste ? (
          <textarea
            autoFocus
            rows={7}
            className="tactile-textarea"
            placeholder="Paste a chapter or a short excerpt here (80–7,000 characters)…"
            value={draft}
            onChange={(e) => type(e.target.value)}
          />
        ) : !source.length ? (
          <label
            className="drop-frame"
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
            <div className="drop-icon-circle">
              <FileText size={28} />
            </div>
            <strong>Drop your PDF here</strong>
            <small>Text-based PDF up to 10 MB · extracts notes, flashcards &amp; quiz</small>
            <span className="btn-tactile btn-green">
              Choose PDF <ArrowRight size={15} />
            </span>
          </label>
        ) : (
          <div className="dash-stack-sm">
            <div className="card-head">
              <strong>{name}</strong>
              <button
                type="button"
                className="btn-tactile btn-sm btn-surface"
                onClick={() => preview([])}
              >
                Change file
              </button>
            </div>
            <p className="dash-empty">
              Select PDF viewer pages 1–{source.length}, excluding contents and the next chapter.
            </p>
            <div className="plan-inputs">
              <label className="field-label">
                <span>From page</span>
                <input
                  type="number"
                  className="tactile-input"
                  value={from}
                  onChange={(e) => first(+e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Through page</span>
                <input
                  type="number"
                  className="tactile-input"
                  value={to}
                  onChange={(e) => last(+e.target.value)}
                />
              </label>
            </div>
            <div className="preview-box">
              {selected.map((p) => (
                <p key={p.n}>
                  <span className="mono-pill">Page {p.n}</span>{" "}
                  {p.text || "No text available. Paste this page instead."}
                </p>
              ))}
            </div>
          </div>
        )}

        {(paste || source.length > 0) && (
          <div className="card-head">
            <small className="kicker-mono tabular">{count} / 7,000 characters</small>
            <button
              type="button"
              className="btn-tactile btn-green"
              disabled={busy}
              onClick={create}
            >
              Build study kit <ArrowRight size={15} />
            </button>
          </div>
        )}
      </section>

      {/* Preloaded Demo Chapter Card */}
      <section className="tactile-card demo-row">
        <span className="demo-icon-wrap">
          <NotebookPen size={22} />
        </span>
        <div className="demo-copy">
          <strong>Forces and Motion</strong>
          <small>Preloaded demo · 4 quiz questions &amp; flashcards</small>
        </div>
        <button
          type="button"
          className="btn-tactile btn-sm btn-surface"
          disabled={busy}
          onClick={backup}
        >
          Open demo <ArrowRight size={14} />
        </button>
      </section>

      {/* Saved Kits */}
      {library.length > 0 && (
        <section className="dash-stack-xs">
          <h3 className="plan-group-title">Saved kits</h3>
          <div className="dash-stack-xs">
            {library.map((k) => (
              <button
                key={k.id}
                type="button"
                disabled={busy}
                className="saved-kit-row"
                onClick={() => select(k)}
              >
                <strong>{k.kit.title}</strong>
                <span className="status-pill is-sky">{k.kind}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
