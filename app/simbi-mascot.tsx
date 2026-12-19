"use client";

import { useState } from "react";

export type SimbiState =
  | "idle"
  | "thinking"
  | "celebrate"
  | "encourage"
  | "speaking";

export function playSimbiChime(kind: "greet" | "scan" | "reply" = "reply") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      kind === "greet"
        ? [523.25, 659.25]
        : kind === "scan"
          ? [587.33, 783.99, 987.77]
          : [659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const t0 = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.09);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.08, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay or AudioContext restrictions
  }
}

export function speakSimbi(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.12;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore unsupported speech synthesis
  }
}

export function SimbiMascot({
  size = 48,
  state = "idle",
  interactive = false,
  variant = "circle",
}: {
  size?: number;
  state?: SimbiState;
  interactive?: boolean;
  variant?: "circle" | "tile";
}) {
  const [hop, setHop] = useState(false);
  const resolved = state === "speaking" ? "celebrate" : state;

  const auraFill =
    resolved === "thinking"
      ? "#DDF4FF"
      : resolved === "celebrate"
        ? "#D7FFB8"
        : resolved === "encourage"
          ? "#FFF4CC"
          : "#F7F7F7";

  return (
    <span
      className={`simbi-figure simbi-${resolved} ${hop ? "simbi-hop" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden={!interactive}
      onClick={
        interactive
          ? () => {
              setHop(true);
              playSimbiChime("greet");
              setTimeout(() => setHop(false), 550);
            }
          : undefined
      }
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        {variant === "tile" ? (
          <>
            <rect width="40" height="40" rx="12" fill="#58CC02" />
            <ellipse cx="20" cy="22" rx="13" ry="12" fill="#2F8500" />
          </>
        ) : (
          <>
            <circle cx="20" cy="20" r="19" fill={auraFill} />
            <ellipse cx="20" cy="22" rx="13" ry="12" fill="#58CC02" />
          </>
        )}

        {resolved === "celebrate" ? (
          <>
            <path
              d="M11.5 19C12.5 16.5 17.5 16.5 18.5 19"
              stroke="#122600"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M21.5 19C22.5 16.5 27.5 16.5 28.5 19"
              stroke="#122600"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path d="M17 23L20 27.5L23 23H17Z" fill="#FFC800" />
          </>
        ) : resolved === "thinking" ? (
          <>
            <circle cx="15" cy="19" r="4.5" fill="#FFFFFF" />
            <circle cx="25" cy="19" r="4.5" fill="#FFFFFF" />
            <circle
              className="simbi-pupil"
              cx="16.5"
              cy="17.5"
              r="2.2"
              fill="#122600"
            />
            <circle
              className="simbi-pupil"
              cx="26.5"
              cy="17.5"
              r="2.2"
              fill="#122600"
            />
            <path d="M17.5 24L20 26L22.5 24H17.5Z" fill="#FFC800" />
          </>
        ) : resolved === "encourage" ? (
          <>
            <circle cx="15" cy="19.5" r="4.5" fill="#FFFFFF" />
            <circle cx="25" cy="19.5" r="4.5" fill="#FFFFFF" />
            <circle cx="15.5" cy="20" r="2.2" fill="#122600" />
            <circle cx="24.5" cy="20" r="2.2" fill="#122600" />
            <path
              d="M18 24.5C19.2 23.5 20.8 23.5 22 24.5"
              stroke="#3C2800"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <circle cx="15" cy="19" r="4.5" fill="#FFFFFF" />
            <circle cx="25" cy="19" r="4.5" fill="#FFFFFF" />
            <circle cx="15.5" cy="19" r="2.2" fill="#122600" />
            <circle cx="24.5" cy="19" r="2.2" fill="#122600" />
            <path d="M17.5 23.5L20 27L22.5 23.5H17.5Z" fill="#FFC800" />
          </>
        )}
      </svg>
    </span>
  );
}
