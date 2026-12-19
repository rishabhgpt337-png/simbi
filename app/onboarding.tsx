"use client";
import { useRef, useState } from "react";
import { Check, ChevronRight, Sparkles, BookOpen, Flame } from "lucide-react";

const SLIDES = [
  {
    title: "Thrilled to Join Your Learning Journey!",
    subtitle:
      "Excited to join your journey, making learning easy and fun as we reach goals together.",
    badge: "3D Smart Study Workspace",
    icon: BookOpen,
  },
  {
    title: "Build Daily Streaks & Master Weak Topics",
    subtitle:
      "Every completed quiz and flashcard review powers your Asia/Kolkata streak and personal revision plan.",
    badge: "Real-Time Streak & Revision",
    icon: Flame,
  },
  {
    title: "Grounded Answers from Your Own Books",
    subtitle:
      "Upload PDFs, flip flashcards, and ask Book 1 with verified page references.",
    badge: "Ready to Begin",
    icon: Sparkles,
  },
];

export function Onboarding({ onDismiss }: { onDismiss: () => void }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [dragPct, setDragPct] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef<number | null>(null);
  const movedRef = useRef(false);

  const current = SLIDES[slideIdx];
  const Icon = current.icon;

  function handleHeroMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 16, ry: x * 18 });
  }

  function completeUnlock() {
    if (unlocked) return;
    setUnlocked(true);
    setDragPct(100);
    window.setTimeout(() => {
      onDismiss();
    }, 260);
  }

  function onThumbDown(e: React.PointerEvent<HTMLDivElement>) {
    if (unlocked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startXRef.current = e.clientX;
    movedRef.current = false;
    setDragging(true);
  }

  function onThumbMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || startXRef.current === null || !trackRef.current) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 4) movedRef.current = true;
    const maxTravel = Math.max(1, trackRef.current.clientWidth - 62);
    const pct = Math.max(0, Math.min(100, (dx / maxTravel) * 100));
    setDragPct(pct);
    if (pct >= 84) {
      setDragging(false);
      startXRef.current = null;
      completeUnlock();
    }
  }

  function onThumbUp() {
    if (!dragging) return;
    setDragging(false);
    startXRef.current = null;
    if (!movedRef.current) {
      // Single click/tap also smoothly slides & unlocks
      completeUnlock();
      return;
    }
    if (dragPct < 84) {
      setDragPct(0);
    }
  }

  return (
    <div className="welcome-gate" role="dialog" aria-modal="true" aria-label="Welcome to Simbi StudyFold">
      <div className="welcome-phone">
        {/* Top 3D Scene with Concentric Pastel Arcs */}
        <div
          className="welcome-stage"
          onPointerMove={handleHeroMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
        >
          <div className="welcome-arcs" aria-hidden="true">
            <span className="arc arc-1" />
            <span className="arc arc-2" />
            <span className="arc arc-3" />
          </div>

          <div
            className="welcome-3d-scene"
            style={{
              transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }}
          >
            <div className="cube-float cube-top-left" aria-hidden="true" />
            <div className="cube-float cube-bottom-right" aria-hidden="true" />
            <div className="book-3d">
              <div className="book-3d-spine" />
              <div className="book-3d-cover">
                <div className="book-3d-badge">
                  <Icon size={28} />
                </div>
                <span className="book-3d-brand">Simbi</span>
                <small className="book-3d-tag">{current.badge}</small>
              </div>
              <div className="book-3d-pages" />
            </div>
          </div>
        </div>

        {/* Overlapping Rounded White Bottom Sheet */}
        <div className="welcome-sheet">
          <div className="welcome-dots" role="tablist" aria-label="Welcome slides">
            {SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={slideIdx === idx}
                aria-label={`Slide ${idx + 1}`}
                className={`welcome-dot ${slideIdx === idx ? "is-active" : ""}`}
                onClick={() => setSlideIdx(idx)}
              />
            ))}
          </div>

          <h1>{current.title}</h1>
          <p>{current.subtitle}</p>

          {/* Interactive Slide-to-Continue Control */}
          <div
            ref={trackRef}
            className={`slide-track ${unlocked ? "is-unlocked" : ""}`}
            onClick={(e) => {
              if (e.target === trackRef.current) completeUnlock();
            }}
          >
            <div
              className="slide-fill"
              style={{ width: `calc(${dragPct}% + 54px)` }}
              aria-hidden="true"
            />
            <div
              role="button"
              tabIndex={0}
              aria-label="Slide or click to continue to app"
              className={`slide-thumb ${dragging ? "is-dragging" : ""}`}
              style={{
                transform: `translateX(${(dragPct / 100) * 210}px)`,
              }}
              onPointerDown={onThumbDown}
              onPointerMove={onThumbMove}
              onPointerUp={onThumbUp}
              onPointerCancel={onThumbUp}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  completeUnlock();
                }
              }}
            >
              <Check size={20} strokeWidth={2.5} />
            </div>

            <span className="slide-label" onClick={completeUnlock}>
              {unlocked ? "Entering…" : "Continue"}
            </span>

            <span className="slide-chevrons" aria-hidden="true" onClick={completeUnlock}>
              <ChevronRight size={16} className="chev-1" />
              <ChevronRight size={16} className="chev-2" />
              <ChevronRight size={16} className="chev-3" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
