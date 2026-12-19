"use client";

import { useState } from "react";

export type SimbiState = "idle" | "thinking" | "speaking";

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
        ? [392.0, 493.88]
        : kind === "scan"
          ? [392.0, 493.88, 587.33]
          : [440.0, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      overtone.type = "triangle";
      const t0 = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      overtone.frequency.setValueAtTime(freq * 2, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.038, t0 + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.18, t0);
      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + 0.44);
      overtone.stop(t0 + 0.44);
    });
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore autoplay or AudioContext restrictions
  }
}

export function speakSimbi(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const isHindi = /[\u0900-\u097F]/.test(text);
    const preferred = isHindi
      ? voices.find((v) => /hi[-_]IN/i.test(v.lang))
      : voices.find((v) =>
          /natural|neural|aria|jenny|samantha|google.*english|zira|hazel/i.test(
            v.name,
          ),
        ) || voices.find((v) => /^en/i.test(v.lang));
    if (preferred) u.voice = preferred;
    u.rate = 0.94;
    u.pitch = 1.02;
    u.volume = 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore unsupported speech synthesis
  }
}

export function SimbiMascot({
  size = 48,
  state = "idle",
  interactive = false,
}: {
  size?: number;
  state?: SimbiState;
  interactive?: boolean;
}) {
  const [hop, setHop] = useState(false);

  return (
    <span
      className={`simbi-figure simbi-${state} ${hop ? "simbi-hop" : ""}`}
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
      <span className="simbi-aura" />
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none">
        <defs>
          <linearGradient id="simbiFeather" x1="20" y1="10" x2="60" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="55%" stopColor="#245bff" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id="simbiWing" x1="0" y1="28" x2="0" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
          <radialGradient id="simbiChest" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#dbeafe" />
          </radialGradient>
        </defs>

        {/* Celebratory sparkles when speaking */}
        <path
          className="simbi-spark s1"
          d="M11 16 L13 11 L15 16 L20 18 L15 20 L13 25 L11 20 L6 18 Z"
          fill="#f59e0b"
        />
        <path
          className="simbi-spark s2"
          d="M67 14 L68.5 10 L70 14 L74 15.5 L70 17 L68.5 21 L67 17 L63 15.5 Z"
          fill="#38bdf8"
        />

        {/* Animated wings */}
        <path
          className="simbi-wing-l"
          d="M17 37 C7 40, 6 56, 16 60 C21 62, 24 53, 22 42 Z"
          fill="url(#simbiWing)"
        />
        <path
          className="simbi-wing-r"
          d="M63 37 C73 40, 74 56, 64 60 C59 62, 56 53, 58 42 Z"
          fill="url(#simbiWing)"
        />

        {/* Feet */}
        <ellipse cx="31" cy="70" rx="6.5" ry="3.2" fill="#f59e0b" />
        <ellipse cx="49" cy="70" rx="6.5" ry="3.2" fill="#f59e0b" />

        {/* Expressive head tufts */}
        <path d="M22 22 C16 9, 28 8, 32 18 Z" fill="#1d4ed8" />
        <path d="M58 22 C64 9, 52 8, 48 18 Z" fill="#1d4ed8" />
        <path d="M36 16 C39 9, 43 9, 44 16 Z" fill="#60a5fa" />

        {/* Main rounded Duolingo-like body */}
        <rect x="16" y="16" width="48" height="52" rx="24" fill="url(#simbiFeather)" />

        {/* Soft chest patch */}
        <ellipse cx="40" cy="52" rx="15" ry="13" fill="url(#simbiChest)" />

        {/* Face mask */}
        <circle cx="30.5" cy="34" r="10.5" fill="#eff6ff" />
        <circle cx="49.5" cy="34" r="10.5" fill="#eff6ff" />

        {/* Glossy eyes */}
        <g className="simbi-eyes">
          <circle cx="30.5" cy="34" r="7.4" fill="#ffffff" />
          <circle cx="49.5" cy="34" r="7.4" fill="#ffffff" />
          <circle className="simbi-pupil" cx="31.5" cy="34" r="4.1" fill="#0f172a" />
          <circle className="simbi-pupil" cx="50.5" cy="34" r="4.1" fill="#0f172a" />
          <circle cx="33.2" cy="32" r="1.6" fill="#ffffff" />
          <circle cx="52.2" cy="32" r="1.6" fill="#ffffff" />
        </g>

        {/* Expressive brows */}
        <path className="simbi-brow-l" d="M23 24 Q30 20 36 24" stroke="#1e3a8a" strokeWidth="2.8" strokeLinecap="round" />
        <path className="simbi-brow-r" d="M44 24 Q50 20 57 24" stroke="#1e3a8a" strokeWidth="2.8" strokeLinecap="round" />

        {/* Rosy cheeks */}
        <ellipse cx="22.5" cy="40.5" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.45" />
        <ellipse cx="57.5" cy="40.5" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.45" />

        {/* Beak */}
        <path d="M35.5 38.5 Q40 36 44.5 38.5 L40 45.5 Z" fill="#f59e0b" />
        <path className="simbi-mouth" d="M37.5 41.5 Q40 44.5 42.5 41.5 Z" fill="#b45309" />

        {/* ChatGPT-style pulsing core badge */}
        <circle className="simbi-dot" cx="40" cy="54" r="4.2" fill="#245bff" />
      </svg>
    </span>
  );
}
