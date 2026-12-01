"use client";

import { useEffect, useRef } from "react";

/**
 * The whole solar system, quietly orbiting in the site background.
 * A fixed canvas just above the starfield: the Sun and 8 planets on a tilted
 * orbital plane, lit from the Sun, with parallax on scroll and mouse.
 * Hovering a planet shows its name. Purely decorative (aria-hidden).
 */

type P = {
  name: string;
  r: number;
  orbit: number;
  period: number;
  c: [string, string, string];
  phase: number;
  rings?: boolean;
};

// r = radius (px at a 900px viewport), orbit = 0..1 of the outermost orbit, period in Earth years
const PLANETS: P[] = [
  {
    name: "Mercury",
    r: 2.6,
    orbit: 0.16,
    period: 0.24,
    c: ["#d8d2cb", "#8d8781", "#2a2826"],
    phase: 0.6,
  },
  {
    name: "Venus",
    r: 4.4,
    orbit: 0.23,
    period: 0.62,
    c: ["#fbeccc", "#d6b676", "#3d3020"],
    phase: 2.4,
  },
  {
    name: "Earth",
    r: 4.7,
    orbit: 0.31,
    period: 1,
    c: ["#bfe0ff", "#2f6fc0", "#0c1d3a"],
    phase: 4.1,
  },
  {
    name: "Mars",
    r: 3.4,
    orbit: 0.39,
    period: 1.88,
    c: ["#ffb08a", "#c1440e", "#3a1406"],
    phase: 1.2,
  },
  {
    name: "Jupiter",
    r: 11,
    orbit: 0.53,
    period: 11.86,
    c: ["#f6e7cf", "#c49a6c", "#3d2a1a"],
    phase: 3.3,
  },
  {
    name: "Saturn",
    r: 9,
    orbit: 0.68,
    period: 29.46,
    c: ["#fbf0d2", "#d4b373", "#3e3118"],
    phase: 5.4,
    rings: true,
  },
  {
    name: "Uranus",
    r: 6.6,
    orbit: 0.84,
    period: 84,
    c: ["#e6fbfd", "#8fd3db", "#1e3f44"],
    phase: 0.2,
  },
  {
    name: "Neptune",
    r: 6.4,
    orbit: 1,
    period: 164.8,
    c: ["#c4d3ff", "#3f63d6", "#0d1840"],
    phase: 2.9,
  },
];
const EARTH_LAP = 150; // seconds for one Earth year (outer planets are sped up so they visibly move)

export function SolarBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let w = 0,
      h = 0,
      k = 1,
      raf = 0,
      last = performance.now(),
      time = 0;
    let scroll = window.scrollY,
      shown = scroll;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, cx: -1, cy: -1 };
    let hover: string | null = null;
    let spots: { name: string; x: number; y: number; r: number }[] = [];

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      k = 1.55 * Math.max(0.6, Math.min(1.4, Math.min(w, h) / 900));
    }

    function sphere(
      x: number,
      y: number,
      r: number,
      c: P["c"],
      lx: number,
      ly: number,
      glow = 0,
    ) {
      if (glow) {
        const g = ctx!.createRadialGradient(x, y, r, x, y, r * glow);
        g.addColorStop(0, c[1] + "55");
        g.addColorStop(1, c[1] + "00");
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(x, y, r * glow, 0, Math.PI * 2);
        ctx!.fill();
      }
      // lit side faces the Sun (lx, ly = unit vector towards the Sun)
      const g = ctx!.createRadialGradient(
        x + lx * r * 0.55,
        y + ly * r * 0.55,
        r * 0.05,
        x - lx * r * 0.2,
        y - ly * r * 0.2,
        r * 1.15,
      );
      g.addColorStop(0, c[0]);
      g.addColorStop(0.45, c[1]);
      g.addColorStop(1, c[2]);
      ctx!.fillStyle = g;
      ctx!.beginPath();
      ctx!.arc(x, y, r, 0, Math.PI * 2);
      ctx!.fill();
    }

    function ring(
      x: number,
      y: number,
      r: number,
      tilt: number,
      half: "back" | "front",
      alpha: number,
    ) {
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.rotate(-0.38);
      ctx!.beginPath();
      if (half === "back") ctx!.rect(-r * 3, -r * 3, r * 6, r * 3);
      else ctx!.rect(-r * 3, 0, r * 6, r * 3);
      ctx!.clip();
      for (const [rr, a, lw] of [
        [1.55, 0.55, 1.6],
        [1.8, 0.8, 2.6],
        [2.1, 0.45, 1.6],
        [2.3, 0.25, 1],
      ] as const) {
        ctx!.strokeStyle = `rgba(226,205,160,${a * alpha})`;
        ctx!.lineWidth = lw * k;
        ctx!.beginPath();
        ctx!.ellipse(0, 0, r * rr, r * rr * tilt, 0, 0, Math.PI * 2);
        ctx!.stroke();
      }
      ctx!.restore();
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      shown += (scroll - shown) * (reduced ? 1 : 0.1);
      const doc = Math.max(1, document.documentElement.scrollHeight - h);
      const prog = Math.min(1, shown / doc);

      // the plane tips towards you as you scroll down (3D feel), and drifts with the mouse
      const tilt = 0.24 + 0.2 * prog;
      const R = Math.max(w, h) * 0.56;
      const cx = w * (w > 900 ? 0.5 : 0.62) + (mouse.x - 0.5) * -36;
      const cy =
        h * 0.6 - prog * h * 0.22 + (mouse.y - 0.5) * -24;
      const rot = -0.2;
      const cr = Math.cos(rot),
        sr = Math.sin(rot);

      // orbits
      ctx!.lineWidth = 1;
      for (const p of PLANETS) {
        ctx!.strokeStyle =
          p.name === hover
            ? "rgba(255,148,102,0.55)"
            : "rgba(150,172,235,0.13)";
        ctx!.beginPath();
        ctx!.ellipse(
          cx,
          cy,
          R * p.orbit,
          R * p.orbit * tilt,
          rot,
          0,
          Math.PI * 2,
        );
        ctx!.stroke();
      }

      // positions, then draw back-to-front so planets pass behind the Sun
      const bodies = PLANETS.map((p) => {
        const a =
          p.phase +
          (time / (EARTH_LAP * Math.pow(p.period, 0.45))) * Math.PI * 2;
        const ox = Math.cos(a) * R * p.orbit,
          oy = Math.sin(a) * R * p.orbit * tilt;
        const x = cx + ox * cr - oy * sr,
          y = cy + ox * sr + oy * cr;
        const depth = Math.sin(a); // +1 = nearest to the viewer
        return { p, x, y, depth, r: p.r * k * (1 + depth * 0.12) };
      });
      const sunR = 22 * k;
      const order = [...bodies].sort((a, b) => a.depth - b.depth);
      spots = [{ name: "Sun", x: cx, y: cy, r: sunR }];

      const drawBody = (b: (typeof bodies)[number]) => {
        const dx = cx - b.x,
          dy = cy - b.y,
          dl = Math.hypot(dx, dy) || 1;
        const lx = dx / dl,
          ly = dy / dl;
        const isHover = b.p.name === hover;
        if (b.p.rings) ring(b.x, b.y, b.r, 0.38, "back", 1);
        sphere(
          b.x,
          b.y,
          b.r,
          b.p.c,
          lx,
          ly,
          b.p.name === "Earth" ||
            b.p.name === "Neptune" ||
            b.p.name === "Uranus"
            ? 2.2
            : 0,
        );
        if (b.p.name === "Jupiter") {
          ctx!.save();
          ctx!.beginPath();
          ctx!.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx!.clip();
          ctx!.strokeStyle = "rgba(120,70,40,0.35)";
          ctx!.lineWidth = b.r * 0.16;
          for (const f of [-0.45, -0.15, 0.25, 0.55]) {
            ctx!.beginPath();
            ctx!.moveTo(b.x - b.r, b.y + f * b.r);
            ctx!.lineTo(b.x + b.r, b.y + f * b.r);
            ctx!.stroke();
          }
          ctx!.restore();
        }
        if (b.p.rings) ring(b.x, b.y, b.r, 0.38, "front", 1);
        if (isHover) {
          ctx!.strokeStyle = "rgba(255,148,102,0.8)";
          ctx!.lineWidth = 1.2;
          ctx!.beginPath();
          ctx!.arc(b.x, b.y, b.r + 6, 0, Math.PI * 2);
          ctx!.stroke();
        }
        spots.push({
          name: b.p.name,
          x: b.x,
          y: b.y,
          r: Math.max(b.r * (b.p.rings ? 2.2 : 1), 7),
        });
      };

      for (const b of order) if (b.depth < 0) drawBody(b);
      // Sun
      const g = ctx!.createRadialGradient(cx, cy, 0, cx, cy, sunR * 5);
      g.addColorStop(0, "rgba(255,200,110,0.55)");
      g.addColorStop(0.2, "rgba(255,140,50,0.22)");
      g.addColorStop(1, "rgba(255,100,30,0)");
      ctx!.fillStyle = g;
      ctx!.beginPath();
      ctx!.arc(cx, cy, sunR * 5, 0, Math.PI * 2);
      ctx!.fill();
      const s = ctx!.createRadialGradient(
        cx - sunR * 0.2,
        cy - sunR * 0.2,
        sunR * 0.1,
        cx,
        cy,
        sunR,
      );
      s.addColorStop(0, "#fffbe8");
      s.addColorStop(0.5, "#ffd36a");
      s.addColorStop(1, "#ff8a1f");
      ctx!.fillStyle = s;
      ctx!.beginPath();
      ctx!.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx!.fill();
      if (hover === "Sun") {
        ctx!.strokeStyle = "rgba(255,148,102,0.8)";
        ctx!.beginPath();
        ctx!.arc(cx, cy, sunR + 7, 0, Math.PI * 2);
        ctx!.stroke();
      }
      for (const b of order) if (b.depth >= 0) drawBody(b);
      pick();
    }

    // Which planet is under the cursor (works even though the canvas sits behind the page)
    function pick() {
      let found: (typeof spots)[number] | null = null;
      if (mouse.cx >= 0) {
        for (const sp of spots)
          if (Math.hypot(sp.x - mouse.cx, sp.y - mouse.cy) < sp.r + 6)
            found = sp;
      }
      hover = found?.name ?? null;
      const el = tip.current;
      if (!el) return;
      if (found) {
        el.textContent = found.name;
        el.style.transform = `translate(${Math.round(found.x)}px, ${Math.round(found.y - found.r - 30)}px) translateX(-50%)`;
        el.style.opacity = "1";
      } else el.style.opacity = "0";
    }

    function loop(t: number) {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      if (!reduced) time += dt;
      draw();
      raf =
        !reduced ||
        Math.abs(scroll - shown) > 0.5 ||
        Math.abs(mouse.tx - mouse.x) > 0.002
          ? requestAnimationFrame(loop)
          : 0;
    }
    const start = () => {
      if (!raf && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    const onMove = (e: PointerEvent) => {
      mouse.tx = e.clientX / w;
      mouse.ty = e.clientY / h;
      // don't label planets while the pointer is over something you can use or read
      const t = e.target as Element | null;
      const busy = t?.closest?.(
        'a, button, input, textarea, select, label, .card, [role="dialog"], header, footer, p, h1, h2, h3, li',
      );
      mouse.cx = busy || e.pointerType === "touch" ? -1 : e.clientX;
      mouse.cy = e.clientY;
      start();
      if (reduced) {
        draw();
      }
    };
    const onLeave = () => {
      mouse.cx = -1;
      start();
    };
    const onScroll = () => {
      scroll = window.scrollY;
      start();
    };
    const onVis = () =>
      document.hidden ? (cancelAnimationFrame(raf), (raf = 0)) : start();
    const onResize = () => {
      size();
      draw();
    };

    size();
    draw();
    start();
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <>
      <canvas
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-90"
      />
      <div
        ref={tip}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-40 rounded border border-edge bg-space/85 px-2 py-1 font-mono text-[11px] tracking-wider text-ink uppercase opacity-0 shadow-lg backdrop-blur transition-opacity duration-200"
      />
    </>
  );
}
