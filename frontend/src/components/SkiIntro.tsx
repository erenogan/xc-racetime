import { useEffect, useRef, useState } from "react";

// Opening animation: a real clip of a skier carving towards the camera and spraying
// snow over the lens. When the snow covers the screen, the snowy frame slides down
// like falling snow and reveals the page. Click, tap or any key skips it.
// Not shown for users who prefer reduced motion, or if the video cannot play.

// public/ski-intro.mp4 (H.264) with a WebM fallback: 3.8 s, 720p, no sound
const VIDEO_MP4 = "ski-intro.mp4";
const VIDEO_WEBM = "ski-intro.webm";
const REVEAL_AT = 2.85; // seconds into the clip: snow covers the lens
const REVEAL_MS = 1100; // slide-away duration
const LOAD_TIMEOUT = 2500; // give up if the video has not started by then

type Flake = { x: number; y: number; vy: number; vx: number; r: number; a: number };

function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export default function SkiIntro() {
  const [show, setShow] = useState(() => !reducedMotion());
  const [revealing, setRevealing] = useState(false);
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // video playback, timing and skipping
  useEffect(() => {
    if (!show) return;
    const video = videoRef.current;
    if (!video) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let done = false;
    let revealTimer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      setShow(false);
    };
    const reveal = () => {
      if (revealTimer) return;
      setRevealing(true);
      revealTimer = window.setTimeout(finish, REVEAL_MS + 50);
    };

    const loadTimer = window.setTimeout(() => {
      if (video.currentTime === 0) finish();
    }, LOAD_TIMEOUT);
    const onTime = () => {
      if (video.currentTime > 0) setStarted(true);
      if (video.currentTime >= REVEAL_AT) reveal();
    };
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("ended", reveal);
    video.addEventListener("error", finish);
    const lastSource = video.querySelector("source:last-of-type");
    lastSource?.addEventListener("error", finish); // no source could be played
    video.play().catch(finish); // autoplay refused (e.g. power saving): skip the intro

    const skip = () => finish();
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.clearTimeout(loadTimer);
      window.clearTimeout(revealTimer);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("ended", reveal);
      video.removeEventListener("error", finish);
      lastSource?.removeEventListener("error", finish);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      document.body.style.overflow = prevOverflow;
    };
  }, [show]);

  // snow flakes falling off the edge of the sliding snow layer
  useEffect(() => {
    if (!revealing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const flakes: Flake[] = [];
    const start = performance.now();
    let last = start;
    let raf = 0;
    const easeIn = (t: number) => t * t * t;

    const frame = (now: number) => {
      const t = Math.min((now - start) / REVEAL_MS, 1);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const edge = easeIn(t) * h * 1.05; // top edge of the sliding snow layer
      if (t < 1) {
        for (let i = 0; i < 18; i++) {
          flakes.push({
            x: Math.random() * w, y: edge - Math.random() * h * 0.12,
            vx: (Math.random() - 0.5) * 60, vy: 200 + Math.random() * 500,
            r: 1 + Math.random() * 3.5, a: 0.6 + Math.random() * 0.4,
          });
        }
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.vy += 1400 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.a -= 0.9 * dt;
        if (f.y > h + 10 || f.a <= 0) {
          flakes.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(255,255,255,${f.a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t < 1 || flakes.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [revealing]);

  if (!show) return null;
  return (
    <div
      className={`fixed inset-0 z-[100] cursor-pointer overflow-hidden ${revealing ? "" : "bg-[#dfe8f2]"}`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0"
        style={{
          transform: revealing ? "translateY(108%)" : "translateY(0)",
          filter: revealing ? "blur(3px)" : "none",
          transition: `transform ${REVEAL_MS}ms cubic-bezier(.55,0,.85,.35), filter ${REVEAL_MS}ms ease-in`,
        }}
      >
        {/* soft, snowy top edge that trails the layer as it slides down */}
        <div
          className="absolute inset-x-0 bottom-full h-[28vh]"
          style={{ background: "linear-gradient(to bottom, rgba(238,238,232,0), rgba(238,238,232,.85) 70%, rgba(238,238,232,1))" }}
        />
        <video
          ref={videoRef}
          className={`h-full w-full object-cover object-[42%_50%] transition-opacity duration-300 ${started ? "opacity-100" : "opacity-0"}`}
          muted
          playsInline
          preload="auto"
        >
          <source src={VIDEO_MP4} type="video/mp4" />
          <source src={VIDEO_WEBM} type="video/webm" />
        </video>
      </div>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {!revealing && (
        <span className="absolute bottom-4 right-5 rounded-full bg-black/25 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur">
          Click to skip
        </span>
      )}
    </div>
  );
}
