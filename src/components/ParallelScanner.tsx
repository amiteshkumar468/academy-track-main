"use client";

import { useState, useCallback, useRef, useEffect, memo, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQRFromVideo } from "@/hooks/useQRFromVideo";
import { useCameraDevices } from "@/hooks/useCameraDevices";
import CameraSelector from "./CameraSelector";
import {
  markAttendance,
  markAttendanceInstant,
  uploadAndLinkFaceImage,
  preWarmCaches,
} from "@/lib/supabaseStore";
import { Button } from "@/components/ui/button";

// ─── Constants ────────────────────────────────────────────────────────────────
const DUPLICATE_COOLDOWN_MS = 800; // Reduced from 1000
const FACE_CAPTURE_QUALITY = 0.85; // Reduced from 0.92 for speed
const FACE_CAPTURE_FORMAT = "image/jpeg";
const QR_PROCESS_INTERVAL = 5; // Reduced from 10ms for faster detection

// ─── HIGH-SPEED Worker Pool for async face capture ──────────────────────────
class FastFaceCapturePool {
  constructor(poolSize = 2) {
    this.queue = [];
    this.processing = 0;
    this.maxConcurrent = poolSize;
  }

  async capture(videoEl, canvasEl, ctxRef) {
    return new Promise((resolve) => {
      this.queue.push({ videoEl, canvasEl, ctxRef, resolve });
      this._processQueue();
    });
  }

  async _processQueue() {
    if (this.processing >= this.maxConcurrent || this.queue.length === 0)
      return;

    this.processing++;
    const { videoEl, canvasEl, ctxRef, resolve } = this.queue.shift();

    try {
      if (!videoEl || !canvasEl || !ctxRef.current || videoEl.readyState < 2) {
        return resolve({ dataUrl: undefined, blob: undefined });
      }

      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;

      if (canvasEl.width !== vw) canvasEl.width = vw;
      if (canvasEl.height !== vh) canvasEl.height = vh;

      ctxRef.current.drawImage(videoEl, 0, 0, vw, vh);

      // Non-blocking toBlob with minimal quality loss
      canvasEl.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ dataUrl: undefined, blob: undefined });
          } else {
            const dataUrl = URL.createObjectURL(blob);
            resolve({ dataUrl, blob });
          }
          this.processing--;
          this._processQueue();
        },
        FACE_CAPTURE_FORMAT,
        FACE_CAPTURE_QUALITY,
      );
    } catch (_) {
      resolve({ dataUrl: undefined, blob: undefined });
      this.processing--;
      this._processQueue();
    }
  }
}

const capturePool = new FastFaceCapturePool(2);

// ─── Types ────────────────────────────────────────────────────────────────────
/**
 * @typedef {{ name: string; message: string; image?: string; course?: string;
 *   studentId?: string; phone?: string; email?: string;
 *   success: boolean; timestamp: number; }} Result
 */

// ─────────────────────────────────────────────────────────────────────────────
// ULTRA-FAST Audio Notification — Web Audio pooling
// ─────────────────────────────────────────────────────────────────────────────
class FastAudioNotificationSystem {
  constructor() {
    this._ctx = null;
    this._ready = false;
    this._oscPool = [];
    this._gainPool = [];
  }

  _init() {
    if (this._ready) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this._ctx = new Ctx();
      this._ready = true;
      this._ctx.resume();
    } catch (_) {}
  }

  _play(freqSteps, duration) {
    this._init();
    if (!this._ctx) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.connect(gain);
    gain.connect(ctx.destination);

    freqSteps.forEach(([t, f]) => osc.frequency.setValueAtTime(f, now + t));
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.start(now);
    osc.stop(now + duration);
  }

  playSuccess() {
    this._play(
      [
        [0, 800],
        [0.08, 1100],
      ],
      0.15,
    );
  }

  playError() {
    this._play([[0, 350]], 0.1);
  }
}

const audio = new FastAudioNotificationSystem();

// ─────────────────────────────────────────────────────────────────────────────
// ULTRA-FAST QRDetectionOptimizer — single-pass, aggressive
// ─────────────────────────────────────────────────────────────────────────────
class FastQRDetectionOptimizer {
  constructor() {
    this._useOffscreen = typeof OffscreenCanvas !== "undefined";
    this._canvas = this._makeCanvas(640, 480);
  }

  _makeCanvas(w, h) {
    if (this._useOffscreen) {
      return new OffscreenCanvas(w, h);
    }
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  _resizeCanvas(canvas, w, h) {
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  /**
   * Single aggressive pass for maximum speed
   */
  processFrame(video, decodeFn) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    // Resize once
    this._resizeCanvas(this._canvas, vw, vh);
    const ctx = this._canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(video, 0, 0);

    try {
      return decodeFn(this._canvas);
    } catch (_) {
      return null;
    }
  }

  dispose() {
    this._canvas = null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// IDCardOverlay — ultra-optimized rendering
// ─────────────────────────────────────────────────────────────────────────────
const IDCardOverlay = memo(function IDCardOverlay({ result }) {
  const ok = result?.success ?? false;
  const cardRef = useRef(null);
  const lanyardRef = useRef(null);
  const glareRef = useRef(null);
  const containerRef = useRef(null);

  // Memoize name split to avoid recalc
  const { firstName, lastName } = useMemo(() => {
    const nameParts = (result?.name ?? "").split(" ");
    return {
      firstName: nameParts[0] ?? "",
      lastName: nameParts.slice(1).join(" "),
    };
  }, [result?.name]);

  const handleMouseMove = useCallback((e) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cx = rect.width / 2,
      cy = rect.height / 2;
    const rotX = ((y - cy) / cy) * -12;
    const rotY = ((x - cx) / cx) * 12;
    if (cardRef.current)
      cardRef.current.style.transform = `translateZ(10px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.02,1.02,1.02)`;
    if (lanyardRef.current)
      lanyardRef.current.style.transform = `translateX(-50%) rotateX(${rotX * 0.5}deg) rotateY(${rotY * 0.5}deg) translateZ(-10px)`;
    const angle = Math.atan2(y - cy, x - cx) * (180 / Math.PI) - 90;
    if (glareRef.current) {
      glareRef.current.style.opacity = "1";
      glareRef.current.style.background = `linear-gradient(${angle}deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0) 60%)`;
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (cardRef.current)
      cardRef.current.style.transform = `translateZ(0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)`;
    if (lanyardRef.current)
      lanyardRef.current.style.transform = `translateX(-50%) rotateX(0deg) rotateY(0deg) translateZ(0)`;
    if (glareRef.current) glareRef.current.style.opacity = "0";
  }, []);

  return (
    <AnimatePresence mode="wait">
      {result && (
        <motion.div
          key={result.timestamp}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.08 }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(5,5,7,0.97)",
            backdropFilter: "blur(28px)",
          }}
        >
          {/* ── Status Badge (Bottom Center) ── */}
          <motion.div
            initial={{ y: 80, opacity: 0, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{
              type: "spring",
              stiffness: 320,
              damping: 20,
              mass: 0.6,
            }}
            style={{
              position: "absolute",
              bottom: "32px",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 55,
            }}
          >
            <motion.div
              initial={{ filter: "blur(20px)", opacity: 0 }}
              animate={{ filter: "blur(0px)", opacity: 1 }}
              transition={{ duration: 0.18 }}
              whileHover={{ scale: 1.06 }}
              style={{
                padding: "12px 28px",
                borderRadius: "9999px",
                fontSize: "14px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                background: ok
                  ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                  : "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                color: "#ffffff",
                boxShadow: ok
                  ? "0 12px 32px -8px rgba(16,185,129,0.5), 0 0 20px rgba(16,185,129,0.4), inset 0 1px 0 rgba(255,255,255,0.2)"
                  : "0 12px 32px -8px rgba(239,68,68,0.5), 0 0 20px rgba(239,68,68,0.4), inset 0 1px 0 rgba(255,255,255,0.15)",
                border: ok
                  ? "1px solid rgba(16,185,129,0.4)"
                  : "1px solid rgba(239,68,68,0.4)",
                backdropFilter: "blur(12px)",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <motion.span
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 450,
                  damping: 12,
                  delay: 0.08,
                }}
                style={{ fontSize: "18px" }}
              >
                {ok ? "✓" : "✕"}
              </motion.span>

              <motion.span
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
              >
                {ok ? "ENTRY GRANTED" : "ENTRY DENIED"}
              </motion.span>

              <motion.div
                animate={{
                  opacity: [0.4, 1, 0.4],
                  scale: [1, 1.2, 1],
                }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                }}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "9999px",
                  background: ok
                    ? "rgba(16,185,129,0.25)"
                    : "rgba(239,68,68,0.25)",
                  zIndex: -1,
                  filter: "blur(18px)",
                }}
              />
            </motion.div>
          </motion.div>

          {/* ── Card container (handles tilt) ── */}
          <div
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
              position: "relative",
              cursor: "pointer",
              padding: "80px 60px 60px",
              perspective: "1400px",
            }}
          >
            {/* ── Lanyard ── */}
            <div
              ref={lanyardRef}
              style={{
                position: "absolute",
                top: "-148px",
                left: "50%",
                transform: "translateX(-50%)",
                width: "58px",
                height: "278px",
                background: "#18181b",
                borderRadius: "0 0 20px 20px",
                boxShadow:
                  "inset 0 0 20px rgba(0,0,0,1), 0 14px 28px rgba(0,0,0,0.45)",
                zIndex: 0,
                display: "flex",
                justifyContent: "center",
                overflow: "hidden",
                transition: "transform 0.3s ease-out",
                willChange: "transform",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 0.28,
                  background:
                    "repeating-linear-gradient(0deg,transparent,transparent 2px,#0a0a0a 2px,#0a0a0a 4px)",
                  pointerEvents: "none",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "6px",
                  width: "2px",
                  height: "100%",
                  background: "rgba(255,255,255,0.06)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  right: "6px",
                  width: "2px",
                  height: "100%",
                  background: "rgba(255,255,255,0.06)",
                }}
              />
            </div>

            {/* ── Card ── */}
            <div
              ref={cardRef}
              style={{
                position: "relative",
                width: "440px",
                height: "660px",
                background:
                  "linear-gradient(140deg, #9140e8 0%, #7030d0 45%, #5a1fb8 100%)",
                borderRadius: "32px",
                zIndex: 10,
                transformStyle: "preserve-3d",
                transition: "transform 0.3s ease-out, box-shadow 0.3s ease-out",
                boxShadow:
                  "0 32px 64px -12px rgba(104,36,198,0.6)," +
                  "0 8px 24px -4px rgba(80,20,160,0.4)," +
                  "inset 0 1px 0 rgba(255,255,255,0.25)," +
                  "inset 0 -1px 0 rgba(0,0,0,0.2)",
                border: "1px solid rgba(255,255,255,0.14)",
                overflow: "hidden",
                willChange: "transform",
              }}
            >
              {/* Glare */}
              <div
                ref={glareRef}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "32px",
                  pointerEvents: "none",
                  zIndex: 60,
                  opacity: 0,
                  transition: "opacity 0.25s ease-out",
                  mixBlendMode: "overlay",
                  willChange: "opacity",
                }}
              />

              {/* Noise texture */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 0.035,
                  mixBlendMode: "overlay",
                  pointerEvents: "none",
                  borderRadius: "32px",
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                }}
              />

              {/* Top shine line */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "10%",
                  right: "10%",
                  height: "1px",
                  background:
                    "linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)",
                  zIndex: 20,
                }}
              />

              {/* Hole punch */}
              <div
                style={{
                  position: "absolute",
                  top: "24px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: "84px",
                  height: "18px",
                  background: "rgba(5,5,7,0.97)",
                  borderRadius: "9999px",
                  zIndex: 25,
                  boxShadow:
                    "inset 0 4px 8px rgba(0,0,0,0.7)," +
                    "inset 0 -1px 2px rgba(255,255,255,0.15)," +
                    "0 1px 0 rgba(255,255,255,0.1)",
                }}
              />

              {/* Year label */}
              <span
                style={{
                  position: "absolute",
                  top: "132px",
                  right: "34px",
                  transform: "rotate(90deg)",
                  transformOrigin: "top right",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.45)",
                  letterSpacing: "0.32em",
                  zIndex: 30,
                  textTransform: "uppercase",
                }}
              >
                2024
              </span>

              {/* ── Inner content ── */}
              <div
                style={{
                  position: "relative",
                  zIndex: 30,
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  padding: "68px 32px 32px 32px",
                  transform: "translateZ(18px)",
                }}
              >
                {/* Name + role */}
                <div style={{ flexShrink: 0 }}>
                  <div
                    style={{
                      fontSize: "48px",
                      fontWeight: 800,
                      color: "#fff",
                      letterSpacing: "-0.03em",
                      lineHeight: 1.0,
                      textShadow: "0 2px 12px rgba(0,0,0,0.25)",
                    }}
                  >
                    {firstName}
                  </div>
                  <div
                    style={{
                      fontSize: "48px",
                      fontWeight: 800,
                      color: "rgba(255,255,255,0.78)",
                      letterSpacing: "-0.03em",
                      lineHeight: 1.0,
                    }}
                  >
                    {lastName}
                  </div>
                  <p
                    style={{
                      marginTop: "1px",
                      fontSize: "25px",
                      fontWeight: 700,
                      color: "black",
                      letterSpacing: "0.28em",
                      textTransform: "uppercase",
                    }}
                  >
                    {result.course ?? "JEE / NEET"}
                  </p>
                </div>

                {/* Profile photo */}
                <div
                  style={{
                    marginTop: "20px",
                    flexShrink: 0,
                    width: "100%",
                    height: "286px",
                    borderRadius: "22px",
                    overflow: "hidden",
                    position: "relative",
                    boxShadow:
                      "0 16px 40px -8px rgba(0,0,0,0.6)," +
                      "inset 0 0 0 1px rgba(255,255,255,0.16)",
                    background: "rgba(255,255,255,0.04)",
                  }}
                >
                  {result.image ? (
                    <img
                      src={result.image}
                      alt="Student"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition: "center top",
                        display: "block",
                      }}
                      loading="eager"
                      decoding="sync"
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: "#1a1a2e",
                      }}
                    />
                  )}
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      pointerEvents: "none",
                      background:
                        "linear-gradient(to bottom, transparent 55%, rgba(60,20,120,0.45) 100%)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      pointerEvents: "none",
                      boxShadow: "inset 0 8px 24px rgba(0,0,0,0.3)",
                      borderRadius: "22px",
                    }}
                  />
                </div>

                {/* Logo footer */}
                <div
                  style={{
                    marginTop: "auto",
                    paddingTop: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    height: "90px",
                  }}
                >
                  <img
                    src="https://res.cloudinary.com/dhcjo8ibo/image/upload/q_100,f_auto/v1774797947/image-removebg-preview_r3daa1.png"
                    alt="Team Excellent Logo"
                    style={{
                      height: "230px",
                      width: "fit",
                      marginBottom: "5px",
                      objectFit: "contain",
                      filter: "brightness(0) invert(1)",
                      opacity: 0.9,
                    }}
                    loading="eager"
                    decoding="sync"
                  />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
IDCardOverlay.displayName = "IDCardOverlay";

// ─────────────────────────────────────────────────────────────────────────────
// Camera stream helper — optimized for speed
// ─────────────────────────────────────────────────────────────────────────────
async function startCameraStream(deviceId, videoEl, isQR = false) {
  if (!deviceId || !videoEl) return null;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      deviceId: { exact: deviceId },
      width: { ideal: isQR ? 1280 : 640, max: isQR ? 1920 : 800 },
      height: { ideal: isQR ? 720 : 480, max: isQR ? 1080 : 600 },
      frameRate: { ideal: 60, max: 60 },
      ...(isQR ? { focusMode: "continuous" } : {}),
    },
  });
  videoEl.srcObject = stream;
  await videoEl.play();
  return stream;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component — Ultra-Optimized
// ─────────────────────────────────────────────────────────────────────────────
export function ParallelScanner() {
  const {
    devices,
    faceCameraId,
    setFaceCameraId,
    qrCameraId,
    setQrCameraId,
    isSameCamera,
    error: deviceError,
    refresh,
  } = useCameraDevices();

  // Video elements
  const qrVideoRef = useRef(null);
  const faceVideoRef = useRef(null);

  // Streams
  const qrStreamRef = useRef(null);
  const faceStreamRef = useRef(null);

  // Face capture canvas (pre-allocated)
  const faceCanvasRef = useRef(null);
  const faceCtxRef = useRef(null);

  // Performance refs
  const lastIdRef = useRef("");
  const lastTimeRef = useRef(0);
  const processingRef = useRef(false);
  const rafRef = useRef(null);
  const optimizerRef = useRef(null);

  // UI state (minimal)
  const [qrReady, setQrReady] = useState(false);
  const [faceReady, setFaceReady] = useState(false);
  const [activeResult, setActiveResult] = useState(null);
  const [latencyMs, setLatencyMs] = useState(0);
  const [cachesReady, setCachesReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const { detectedPayload, reset: resetQR } = useQRFromVideo({
    videoRef: qrVideoRef,
    enabled: qrReady,
    intervalMs: QR_PROCESS_INTERVAL,
  });

  // ── Init on mount ──
  useEffect(() => {
    faceCanvasRef.current = document.createElement("canvas");
    faceCtxRef.current = faceCanvasRef.current.getContext("2d", {
      alpha: false,
      desynchronized: true,
      willReadFrequently: false,
    });

    optimizerRef.current = new FastQRDetectionOptimizer();

    // Pre-warm aggressively
    preWarmCaches()
      .then(() => setCachesReady(true))
      .catch(() => setCachesReady(true));

    return () => {
      optimizerRef.current?.dispose();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // ── Stream management ──
  const launchStream = useCallback(
    async (deviceId, videoEl, streamRef, setReady, isQR) => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setReady(false);
      if (!deviceId || !videoEl) return;
      try {
        const stream = await startCameraStream(deviceId, videoEl, isQR);
        streamRef.current = stream;
        setReady(true);
      } catch (err) {
        setErrorMsg(err?.message ?? "Camera error");
      }
    },
    [],
  );

  useEffect(() => {
    launchStream(qrCameraId, qrVideoRef.current, qrStreamRef, setQrReady, true);
    return () => qrStreamRef.current?.getTracks().forEach((t) => t.stop());
  }, [qrCameraId, launchStream]);

  useEffect(() => {
    launchStream(
      faceCameraId,
      faceVideoRef.current,
      faceStreamRef,
      setFaceReady,
      false,
    );
    return () => faceStreamRef.current?.getTracks().forEach((t) => t.stop());
  }, [faceCameraId, launchStream]);

  // ── CRITICAL PATH: Ultra-fast QR detection & result rendering ──
  useEffect(() => {
    if (!qrReady || !cachesReady || !detectedPayload) return;

    const now = Date.now();
    const sid = detectedPayload.studentId ?? "";

    // Dedup guard
    if (
      sid === lastIdRef.current &&
      now - lastTimeRef.current < DUPLICATE_COOLDOWN_MS
    )
      return;

    if (processingRef.current) return;

    // ── BEGIN: Synchronous phase (< 5ms) ──
    const t0 = performance.now();
    processingRef.current = true;
    lastIdRef.current = sid;
    lastTimeRef.current = now;

    // 1. INSTANT cache-backed mark
    const ar = markAttendanceInstant(detectedPayload);
    const needsRetry = !ar.student && !ar.success;

    // 2. INSTANT result build
    const result = {
      name: ar.student?.name ?? detectedPayload.studentName ?? "Unknown",
      message: needsRetry ? "Resolving student..." : ar.message,
      image: undefined,
      course: ar.student?.course ?? detectedPayload.course,
      studentId: ar.student?.id ?? detectedPayload.studentId,
      phone: ar.student?.parentPhone,
      email: ar.student?.email,
      success: ar.success,
      timestamp: now,
    };

    // 3. INSTANT UI (no batch, direct setState)
    setActiveResult({ ...result });
    setErrorMsg(ar.success ? null : ar.message);
    setLatencyMs(Math.round(performance.now() - t0));

    const attendancePromise = needsRetry
      ? markAttendance(detectedPayload).catch(() => ar)
      : Promise.resolve(ar);

    // 4. ASYNC face capture + DB fallback resolution
    Promise.all([
      attendancePromise,
      capturePool.capture(faceVideoRef.current, faceCanvasRef.current, faceCtxRef),
    ])
      .then(([finalAttendance, { dataUrl, blob }]) => {
        setActiveResult((prev) =>
          prev?.timestamp === now
            ? {
                ...prev,
                name: finalAttendance.student?.name ?? detectedPayload.studentName ?? prev.name,
                message: finalAttendance.message,
                course: finalAttendance.student?.course ?? detectedPayload.course ?? prev.course,
                studentId: finalAttendance.student?.id ?? detectedPayload.studentId ?? prev.studentId,
                phone: finalAttendance.student?.parentPhone,
                email: finalAttendance.student?.email,
                success: finalAttendance.success,
                image: dataUrl ?? prev.image,
              }
            : prev,
        );

        setErrorMsg(finalAttendance.success ? null : finalAttendance.message);
        finalAttendance.success ? audio.playSuccess() : audio.playError();

        if (dataUrl) {
          setActiveResult((prev) =>
            prev?.timestamp === now ? { ...prev, image: dataUrl } : prev,
          );
        }

        // 5. BACKGROUND upload (fire-and-forget)
        if (finalAttendance.success && finalAttendance.record && blob) {
          const upload = () =>
            uploadAndLinkFaceImage(blob, finalAttendance.record.id).catch(() => {});
          if (typeof requestIdleCallback !== "undefined") {
            requestIdleCallback(upload, { timeout: 2000 });
          } else {
            setTimeout(upload, 100);
          }
        }

        processingRef.current = false;
      })
      .catch(() => {
        processingRef.current = false;
      });

    resetQR();
  }, [detectedPayload, qrReady, cachesReady, resetQR]);

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="w-full max-w-5xl mx-auto relative">
      {/* Header */}
      <div className="text-center mb-6 mt-10">
        <h1 className="text-2xl font-bold tracking-tight">
          Team Excellent Attendance System
        </h1>
      </div>

      {deviceError && (
        <div className="mb-4 text-center">
          <Button onClick={refresh} size="sm" variant="outline">
            Retry Cameras
          </Button>
        </div>
      )}

      {/* Camera grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* QR camera */}
        <div className="space-y-2">
          <CameraSelector
            label="QR Camera — 1280×720 HD · 60fps · Ultra-Fast"
            devices={devices}
            value={qrCameraId}
            onChange={setQrCameraId}
            conflict={isSameCamera}
          />
          <CameraPreview
            videoRef={qrVideoRef}
            ready={qrReady}
            badge={qrReady ? "⚡ SCANNING · TURBO" : null}
            badgeColor="bg-green-600/90"
          />
        </div>

        {/* Face camera */}
        <div className="space-y-2">
          <CameraSelector
            label="Face Camera — Async Pool · Pool×2"
            devices={devices}
            value={faceCameraId}
            onChange={setFaceCameraId}
            conflict={isSameCamera}
          />
          <CameraPreview
            videoRef={faceVideoRef}
            ready={faceReady}
            badge={faceReady ? "📸 READY · INSTANT" : null}
            badgeColor="bg-blue-600/90"
          />
        </div>
      </div>

      {/* Cache warm-up indicator */}
      {!cachesReady && (
        <div className="text-center mt-4 text-sm flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="animate-spin" size={14} />
          Priming…
        </div>
      )}

      {/* Last scan status bar */}
      {activeResult && (
        <div className="mt-5 p-4 rounded-xl bg-slate-900/70 border border-slate-700/60 text-center space-y-1">
          <p className="text-xs text-slate-400 uppercase tracking-widest">
            Last Scan
          </p>
          <p className="text-base font-bold text-white">{activeResult.name}</p>
          <div className="flex justify-center gap-4 flex-wrap text-xs font-mono mt-1">
            <span
              className={
                activeResult.success ? "text-emerald-400" : "text-red-400"
              }
            >
              {activeResult.success ? "✓ GRANTED" : "✗ DENIED"}
            </span>
            <span className="text-cyan-400">⏱ {latencyMs}ms</span>
            <span className="text-violet-400">🔊 Audio</span>
            <span className="text-amber-400">⚡ Pool</span>
          </div>
          {!activeResult.success && activeResult.message && (
            <p className="text-xs text-red-300 mt-1">{activeResult.message}</p>
          )}
        </div>
      )}

      {/* Full-screen ID card overlay */}
      <IDCardOverlay result={activeResult} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CameraPreview — memoised, ultra-light
// ─────────────────────────────────────────────────────────────────────────────
const CameraPreview = memo(function CameraPreview({
  videoRef,
  ready,
  badge,
  badgeColor,
}) {
  return (
    <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
      />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <Loader2 className="animate-spin text-white/60" size={22} />
        </div>
      )}
      {ready && badge && (
        <div
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-md
            text-[11px] font-mono font-semibold text-white ${badgeColor}`}
        >
          {badge}
        </div>
      )}
    </div>
  );
});
CameraPreview.displayName = "CameraPreview";
