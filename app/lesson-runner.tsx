"use client";

import { useState } from "react";
import { CheckCircle2, Flame, Heart, X, XCircle } from "lucide-react";
import { SimbiMascot, playSimbiChime } from "./simbi-mascot";

const KEYS = ["A", "B", "C", "D"];

export function LessonRunner({
  unitLabel,
  index,
  total,
  topic,
  question,
  options,
  correct,
  note,
  streak,
  hearts,
  answer,
  onGrade,
  onNext,
  onExit,
  onViewRevision,
}: {
  unitLabel: string;
  index: number;
  total: number;
  topic: string;
  question: string;
  options: string[];
  correct: string;
  note: string;
  streak: number;
  hearts: number;
  answer: string;
  onGrade: (value: string) => void;
  onNext: () => void;
  onExit: () => void;
  onViewRevision: () => void;
}) {
  const [selected, setSelected] = useState("");
  const isGraded = !!answer;
  const isCorrect = isGraded && answer === correct;

  function handleCheck() {
    if (!selected || isGraded) return;
    onGrade(selected);
    if (selected === correct) {
      playSimbiChime("reply");
    }
  }

  return (
    <div className="runner-shell" aria-label="Lesson runner">
      {/* Focused runner top header */}
      <div className="runner-header">
        <button
          type="button"
          className="runner-exit"
          onClick={onExit}
          aria-label="Exit lesson"
        >
          <X size={20} />
        </button>

        <div className="runner-segments" aria-label="Lesson progress">
          {Array.from({ length: total }).map((_, i) => {
            const filled = i < index || (i === index && isGraded);
            return (
              <div
                key={i}
                className={`runner-seg ${filled ? "is-filled" : ""}`}
              />
            );
          })}
        </div>

        <div className="runner-counters">
          <span className="pill-streak-mini">
            <Flame size={15} /> {streak}d
          </span>
          <span className="pill-hearts-mini">
            <Heart size={15} /> {hearts}
          </span>
        </div>
      </div>

      {/* Center exercise stage */}
      <div className="runner-stage">
        <div className="runner-prompt-row">
          <div className="runner-mascot-badge">
            <SimbiMascot
              size={48}
              state={
                !isGraded ? "idle" : isCorrect ? "celebrate" : "encourage"
              }
            />
          </div>
          <div>
            <span className="runner-q-tag">
              {unitLabel} · {topic} ({index + 1} of {total})
            </span>
            <h1 className="runner-q-title">{question}</h1>
          </div>
        </div>

        <div className="runner-options">
          {options.map((opt, idx) => {
            const isPicked = selected === opt && !isGraded;
            const isRight = isGraded && opt === correct;
            const isWrong = isGraded && answer === opt && opt !== correct;
            return (
              <button
                key={opt}
                type="button"
                disabled={isGraded}
                className={`answer-tile ${isPicked ? "is-selected" : ""} ${
                  isRight ? "is-correct" : ""
                } ${isWrong ? "is-wrong" : ""}`}
                onClick={() => setSelected(opt)}
              >
                <span className="tile-key">{KEYS[idx] || idx + 1}</span>
                <span className="tile-text">{opt}</span>
                {isRight && (
                  <CheckCircle2 size={20} className="tile-status-icon" />
                )}
                {isWrong && <XCircle size={20} className="tile-status-icon" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Docked bottom feedback drawer */}
      <footer
        className={`runner-drawer ${
          !isGraded ? "" : isCorrect ? "is-correct" : "is-wrong"
        }`}
        role={isGraded ? "status" : undefined}
      >
        <div className="runner-drawer-inner">
          <div className="runner-fb-content">
            {isGraded && (
              <div className="runner-fb-icon">
                {isCorrect ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
              </div>
            )}
            <div>
              <p className="runner-fb-title">
                {!isGraded
                  ? "Select an answer to check"
                  : isCorrect
                    ? "Spot on! +25 XP"
                    : `${topic} moved to Next Review`}
              </p>
              <p className="runner-fb-sub">
                {!isGraded
                  ? "Earn +25 XP on completion"
                  : note}
              </p>
            </div>
          </div>

          <div className="runner-fb-actions">
            {isGraded ? (
              <>
                <button
                  type="button"
                  className="btn-tactile btn-surface"
                  onClick={onViewRevision}
                >
                  Revision
                </button>
                <button
                  type="button"
                  className={`btn-tactile ${
                    isCorrect ? "btn-green-solid" : "btn-red-solid"
                  }`}
                  onClick={() => {
                    setSelected("");
                    onNext();
                  }}
                >
                  {index + 1 >= total ? "Finish" : "Continue"}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!selected}
                className={`btn-tactile ${
                  selected ? "btn-green" : "btn-disabled"
                }`}
                onClick={handleCheck}
              >
                Check
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
