import { useState } from "react";
import { exercises } from "../lib/exercises";
import { api, type Study, type Runner } from "./ui";
export function Exercise({
  study,
  run,
  flip,
}: {
  study: Study;
  run: Runner;
  flip: () => void;
}) {
  const [query, search] = useState(""),
    [number, find] = useState(0),
    [draft, type] = useState(""),
    [answer, reply] = useState(""),
    [page, setPage] = useState(0);
  const rows = exercises(study.pages, number);
  function send() {
    run("Checking the selected pages…", async () => {
      const result = await api<{ answer: string; refs: number[] }>({
        op: "ask",
        mode: "Direct answer",
        q: draft,
        pages: study.pages,
      });
      if (!result.refs.length)
        throw Error(
          "These pages do not support a brief answer. Check the question and the selected pages.",
        );
      reply(result.answer);
    });
  }
  return (
    <details className="sheet">
      <summary>Find an exercise in this PDF</summary>
      <p>
        Search numbered exercises on your selected pages. Check the original
        before confirming.
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          find(Number(query.match(/\d+/)?.[0] || -1));
          setPage(0);
          type("");
          reply("");
        }}
      >
        <input
          aria-label="PDF exercise"
          placeholder="Answer exercise question 1 in brief."
          value={query}
          onChange={(e) => {
            search(e.target.value);
            find(0);
            setPage(0);
            type("");
            reply("");
          }}
        />
        <button className="primary">Find exercise</button>
      </form>
      {!!number && !rows.length && (
        <p>
          No numbered exercise found. Check the page range or type the question
          in Ask.
        </p>
      )}
      {rows.map((r, i) => (
        <button
          key={i}
          className="option"
          onClick={() => {
            type(r.text);
            setPage(r.page);
            reply("");
          }}
        >
          {r.section} · PDF page {r.page} · {r.text}
        </button>
      ))}
      {page > 0 && !!rows.length && (
        <>
          <textarea
            aria-label="Exercise wording"
            rows={4}
            value={draft}
            onChange={(e) => {
              type(e.target.value);
              reply("");
            }}
          />
          <button disabled={!draft.trim()} onClick={send}>
            Confirm and answer in brief
          </button>
        </>
      )}
      {answer && (
        <article>
          <small>Qwen generated · Exercise on PDF page {page}</small>
          <p>{answer}</p>
          <button onClick={flip}>Want flashcards from this chapter?</button>
        </article>
      )}
    </details>
  );
}
