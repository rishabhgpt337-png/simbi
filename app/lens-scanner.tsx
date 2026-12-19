"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Images, ScanLine, Sparkles, X } from "lucide-react";
import { api } from "./ui";
import { playSimbiChime } from "./simbi-mascot";

export function LensScanner({
  open,
  busy,
  onClose,
  run,
  onScanned,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: (label: string, fn: () => Promise<void>) => void;
  onScanned: (transcript: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    setCameraReady(false);
    setCameraError("");
    setPreviewUrl("");

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Live camera unavailable here. Choose from Gallery below.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        if (active) {
          setCameraError("Camera access blocked or unavailable. Choose from Gallery below.");
        }
      }
    }

    void startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open]);

  if (!open) return null;

  function scanCanvas(c: HTMLCanvasElement) {
    const dataUrl = c.toDataURL("image/jpeg", 0.72);
    setPreviewUrl(dataUrl);
    run("Scanning question with Simbi…", async () => {
      try {
        const { transcript } = await api<{ transcript: string }>({
          op: "scan",
          image: dataUrl.split(",")[1],
        });
        if (!transcript.trim()) {
          throw Error("Could not read that photo. Try a closer crop or type it.");
        }
        playSimbiChime("scan");
        onScanned(transcript);
        onClose();
      } finally {
        setPreviewUrl("");
      }
    });
  }

  function captureFrame() {
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) return;
    const c = document.createElement("canvas");
    const scale = Math.min(1, 576 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    scanCanvas(c);
  }

  function handleGalleryFile(file?: File) {
    if (!file) return;
    run("Scanning question with Simbi…", async () => {
      if (file.size > 15000000) {
        throw Error("Use a smaller photo or type your question.");
      }
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas");
      const scale = Math.min(1, 576 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      const dataUrl = c.toDataURL("image/jpeg", 0.72);
      setPreviewUrl(dataUrl);
      try {
        const { transcript } = await api<{ transcript: string }>({
          op: "scan",
          image: dataUrl.split(",")[1],
        });
        if (!transcript.trim()) {
          throw Error("Could not read that photo. Try a closer crop or type it.");
        }
        playSimbiChime("scan");
        onScanned(transcript);
        onClose();
      } finally {
        setPreviewUrl("");
      }
    });
  }

  return (
    <div className="lens-backdrop" role="dialog" aria-modal="true" aria-label="Scan and learn">
      <div className="lens-modal">
        <div className="lens-top">
          <span className="lens-badge">
            <Sparkles size={15} /> Simbi Lens
          </span>
          <button type="button" className="lens-close" onClick={onClose} aria-label="Close scanner">
            <X size={18} />
          </button>
        </div>

        <div className={`lens-stage ${busy ? "is-scanning" : ""}`}>
          <video ref={videoRef} playsInline muted className={cameraReady && !previewUrl ? "is-live" : ""} />
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Captured question preview" className="lens-preview" />
          )}
          <div className="lens-reticle" aria-hidden="true">
            <span className="corner tl" />
            <span className="corner tr" />
            <span className="corner bl" />
            <span className="corner br" />
            <span className="lens-beam" />
            <span className="lens-dot d1" />
            <span className="lens-dot d2" />
            <span className="lens-dot d3" />
          </div>
          {!cameraReady && !previewUrl && (
            <div className="lens-fallback-msg">
              <ScanLine size={28} />
              <p>{cameraError || "Starting camera…"}</p>
            </div>
          )}
        </div>

        <p className="lens-tip">
          {busy
            ? "Scanning your question right now…"
            : "Point at one question or pick one from Gallery."}
        </p>

        <div className="lens-actions">
          <label className="lens-upload-btn">
            <Images size={18} /> Gallery
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                handleGalleryFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className="primary lens-shutter"
            disabled={!cameraReady || busy}
            onClick={captureFrame}
          >
            <Camera size={18} /> {busy ? "Scanning…" : "Scan question"}
          </button>
        </div>
      </div>
    </div>
  );
}
