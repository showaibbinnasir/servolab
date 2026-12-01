"use client";

import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  ph: number;
  vx: number;
  vy: number;
  warm: boolean;
  z: number;
  px: number;
  py: number;
};

const REACH = 190; // px around the cursor where stars wake up
const LINK = 135; // max distance between two stars joined by a line
const MAX_LINKED = 14;

/**
 * Starry background for the whole site. A fixed canvas behind everything:
 * stars twinkle and drift; near the mouse they brighten and join up into
 * constellations. Pauses in background tabs; static (but still interactive)
 * for people who prefer reduced motion. Purely decorative: aria-hidden.
 */
export function StarField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let raf = 0;
    let scroll = window.scrollY;
    let shown = scroll;
    const mouse = {
      x: -9999,
      y: -9999,
      tx: -9999,
      ty: -9999,
      strength: 0,
      target: 0,
    };

    function build() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(90, Math.min(420, Math.round((w * h) / 4200)));
      stars = Array.from({ length: count }, () => {
        const big = Math.random() < 0.08;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: big ? 1.3 + Math.random() * 0.9 : 0.4 + Math.random() * 0.8,
          a: 0.35 + Math.random() * 0.55,
          tw: 0.4 + Math.random() * 1.6,
          ph: Math.random() * Math.PI * 2,
          vx: (Math.random() - 0.5) * 0.04,
          vy: (Math.random() - 0.5) * 0.04,
          warm: Math.random() < 0.18,
          z: big ? 0.6 + Math.random() * 0.4 : 0.1 + Math.random() * 0.5, // depth: near stars move more on scroll
          px: 0,
          py: 0,
        };
      });
    }

    function draw(t: number) {
      ctx!.clearRect(0, 0, w, h);
      // Ease the cursor and the effect strength so it feels smooth
      mouse.x += (mouse.tx - mouse.x) * 0.18;
      mouse.y += (mouse.ty - mouse.y) * 0.18;
      mouse.strength += (mouse.target - mouse.strength) * 0.08;
      shown += (scroll - shown) * (reduced ? 1 : 0.12);

      const near: { s: Star; d: number }[] = [];
      for (const s of stars) {
        if (!reduced) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < -5) s.x = w + 5;
          else if (s.x > w + 5) s.x = -5;
          if (s.y < -5) s.y = h + 5;
          else if (s.y > h + 5) s.y = -5;
        }
        // scroll parallax: each star slides up by an amount that depends on its depth
        s.px = s.x;
        s.py =
          ((((s.y - shown * 0.18 * s.z) % (h + 10)) + h + 10) % (h + 10)) - 5;
        const twinkle = reduced
          ? 1
          : 0.75 + 0.25 * Math.sin(t * 0.001 * s.tw + s.ph);
        const d = Math.hypot(s.px - mouse.x, s.py - mouse.y);
        const boost = d < REACH ? (1 - d / REACH) * mouse.strength : 0;
        if (boost > 0.02) near.push({ s, d });

        const alpha = Math.min(1, s.a * twinkle + boost * 0.8);
        const r = s.r * (1 + boost * 1.4);
        if (boost > 0.05) {
          ctx!.fillStyle = s.warm
            ? `rgba(255,140,90,${0.18 * boost})`
            : `rgba(150,180,255,${0.2 * boost})`;
          ctx!.beginPath();
          ctx!.arc(s.px, s.py, r * 4, 0, Math.PI * 2);
          ctx!.fill();
        }
        ctx!.fillStyle = s.warm
          ? `rgba(255,214,190,${alpha})`
          : `rgba(226,234,255,${alpha})`;
        ctx!.beginPath();
        ctx!.arc(s.px, s.py, r, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Constellation lines between the stars closest to the cursor
      if (near.length > 1) {
        near.sort((a, b) => a.d - b.d);
        const pick = near.slice(0, MAX_LINKED);
        ctx!.lineWidth = 1;
        for (let i = 0; i < pick.length; i++) {
          for (let j = i + 1; j < pick.length; j++) {
            const a = pick[i].s;
            const b = pick[j].s;
            const dd = Math.hypot(a.px - b.px, a.py - b.py);
            if (dd > LINK) continue;
            const fade =
              (1 - dd / LINK) *
              (1 - Math.max(pick[i].d, pick[j].d) / REACH) *
              mouse.strength;
            if (fade < 0.02) continue;
            ctx!.strokeStyle = `rgba(180,205,255,${0.85 * fade})`;
            ctx!.beginPath();
            ctx!.moveTo(a.px, a.py);
            ctx!.lineTo(b.px, b.py);
            ctx!.stroke();
          }
        }
        // Faint threads from the cursor to the three nearest stars
        ctx!.strokeStyle = `rgba(255,140,90,${0.55 * mouse.strength})`;
        for (const { s, d } of pick.slice(0, 3)) {
          ctx!.globalAlpha = 1 - d / REACH;
          ctx!.beginPath();
          ctx!.moveTo(mouse.x, mouse.y);
          ctx!.lineTo(s.px, s.py);
          ctx!.stroke();
        }
        ctx!.globalAlpha = 1;
      }
    }

    function loop(t: number) {
      draw(t);
      // Reduced motion: stop once the hover glow has settled
      if (
        !reduced ||
        Math.abs(scroll - shown) > 0.5 ||
        Math.abs(mouse.target - mouse.strength) > 0.01 ||
        Math.hypot(mouse.tx - mouse.x, mouse.ty - mouse.y) > 0.5
      ) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = 0;
      }
    }
    const start = () => {
      if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      if (mouse.target === 0) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      }
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
      mouse.target = 1;
      start();
    };
    const onLeave = () => {
      mouse.target = 0;
      start();
    };
    const onScroll = () => {
      scroll = window.scrollY;
      start();
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else start();
    };
    let resizeTimer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        build();
        if (reduced) draw(0);
        start();
      }, 150);
    };

    build();
    draw(0);
    start();
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
