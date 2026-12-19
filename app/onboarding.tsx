"use client";
import { useRef, useState } from "react";
import { ArrowRight, Flame, Sparkles, BookOpen, ChevronRight } from "lucide-react";

const SLIDES = [
  {
    badge: "Step 1 of 3 · Smart Study Kits",
    title: "Thrilled to Join Your Learning Journey!",
    subtitle:
      "Turn any PDF chapter or excerpt into concise notes, flashcards, and adaptive quizzes in seconds.",
    cta: "Continue",
    accent: "linear-gradient(135deg, #2555da 0%, #6c47ff 100%)",
    icon: BookOpen,
  },
  {
    badge: "Step 2 of 3 · Daily Streaks",
    title: "Stay Consistent with Daily Study Streaks",
    subtitle:
      "Track every completed quiz and flashcard review in Asia/Kolkata time, spot weak topics, and build momentum.",
    cta: "Next",
    accent: "linear-gradient(135deg, #6c47ff 0%, #d926a9 100%)",
    icon: Flame,
  },
  {
    badge: "Step 3 of 3 · Revision & Book 1",
    title: "Personal Revision & Guided Book Help",
    subtitle:
      "Schedule your exam countdown, review missed concepts first, and ask questions grounded in your textbook.",
    cta: "Start Studying",
    accent: "linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)",
    icon: Sparkles,
  },
];

export function Onboarding({ onDismiss }: { onDismiss: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function goTo(idx: number) {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, idx));
    setActive(clamped);
    const el = trackRef.current;
    if (el) {
      el.scrollTo({
        left: clamped * el.clientWidth,
        behavior: "smooth",
      });
    }
  }

  function handleScroll() {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== active && idx >= 0 && idx < SLIDES.length) {
      setActive(idx);
    }
  }

  return (
    <section className="onboard-wrap" aria-label="Welcome tour">
      <div
        className="onboard-track"
        ref={trackRef}
        onScroll={handleScroll}
      >
        {SLIDES.map((s, i) => {
          const Icon = s.icon;
          const isLast = i === SLIDES.length - 1;
          return (
            <div key={s.title} className="onboard-card">
              <div className="onboard-hero" style={{ background: s.accent }}>
                <div className="onboard-rings" aria-hidden="true" />
                <div className="onboard-icon-badge">
                  <Icon size={34} />
                </div>
                <span className="onboard-pill">{s.badge}</span>
              </div>
              <div className="onboard-body">
                <h2>{s.title}</h2>
                <p>{s.subtitle}</p>
                <div className="onboard-footer">
                  <div className="onboard-dots" role="tablist" aria-label="Slides">
                    {SLIDES.map((dot, di) => (
                      <button
                        key={dot.title}
                        type="button"
                        aria-label={`Slide ${di + 1}`}
                        className={`onboard-dot ${active === di ? "is-active" : ""}`}
                        onClick={() => goTo(di)}
                      />
                    ))}
                  </div>
                  <div className="row">
                    <button
                      type="button"
                      className="onboard-skip"
                      onClick={onDismiss}
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      className="onboard-cta"
                      onClick={() => (isLast ? onDismiss() : goTo(i + 1))}
                    >
                      <span>{s.cta}</span>
                      {isLast ? <ArrowRight size={17} /> : <ChevronRight size={17} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
