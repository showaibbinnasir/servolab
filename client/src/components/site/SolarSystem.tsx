"use client";

import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ *
 * Scroll-driven 3D fly-through of the solar system.
 * Pure CSS 3D transforms (GPU-composited) — no WebGL, no 3D library.
 * Each planet sits further along the z-axis; scrolling moves the camera
 * forward, with a short "hold" at every planet while its details rise in.
 * ------------------------------------------------------------------ */

type Kind = "sun" | "rocky" | "earth" | "gas" | "ice";
interface Body {
  name: string;
  tag: string;
  kind: Kind;
  size: number; // fraction of min(viewport w, h)
  colors: string[];
  glow?: string;
  rings?: boolean;
  stats: [string, string][];
  text: string;
  robots: string[];
}

const BODIES: Body[] = [
  {
    name: "Sun",
    tag: "Our star",
    kind: "sun",
    size: 0.78,
    colors: ["#fff4c2", "#ffc94a", "#ff8a1f", "#e2500f"],
    glow: "#ff8a1f",
    stats: [
      ["Diameter", "1.39 million km"],
      ["Surface", "≈ 5,500 °C"],
      ["Age", "4.6 billion yrs"],
      ["Mass", "99.8% of the system"],
    ],
    text: "A ball of hot plasma that holds almost all the mass of the solar system. Parker Solar Probe flies through its outer atmosphere, the corona — closer than any machine has ever been.",
    robots: ["Parker Solar Probe", "Solar Orbiter", "SOHO"],
  },
  {
    name: "Mercury",
    tag: "Planet 1 · rocky",
    kind: "rocky",
    size: 0.2,
    colors: ["#8d8781", "#6f6a65", "#a8a29b", "#585450"],
    stats: [
      ["From the Sun", "58 million km"],
      ["Day", "176 Earth days"],
      ["Year", "88 days"],
      ["Moons", "0"],
    ],
    text: "The smallest planet. With almost no air to hold heat, it swings from about 430 °C in the day to −180 °C at night.",
    robots: ["Mariner 10", "MESSENGER", "BepiColombo"],
  },
  {
    name: "Venus",
    tag: "Planet 2 · rocky",
    kind: "rocky",
    size: 0.29,
    colors: ["#e9d3a1", "#d6b676", "#f2e2bb", "#c49b5a"],
    glow: "#f3d79a",
    stats: [
      ["From the Sun", "108 million km"],
      ["Spins once in", "243 Earth days"],
      ["Year", "225 days"],
      ["Moons", "0"],
    ],
    text: "The hottest planet, at about 465 °C, under thick clouds of sulphuric acid. Venera 13 survived 127 minutes on the surface before the heat and pressure won.",
    robots: ["Venera 13", "Magellan", "Akatsuki"],
  },
  {
    name: "Earth",
    tag: "Planet 3 · home",
    kind: "earth",
    size: 0.31,
    colors: ["#1d4f91", "#3f7a3a", "#a08a5a", "#ffffff"],
    glow: "#5aa7ff",
    stats: [
      ["From the Sun", "150 million km"],
      ["Day", "24 hours"],
      ["Year", "365.25 days"],
      ["Moons", "1"],
    ],
    text: "The only place we know with life — and the workshop where every robot on this page was built. Including the one you are about to build.",
    robots: ["Canadarm2 on the ISS", "Your next build"],
  },
  {
    name: "Mars",
    tag: "Planet 4 · rocky",
    kind: "rocky",
    size: 0.25,
    colors: ["#c1440e", "#9c3a12", "#d9773a", "#6e2a10"],
    glow: "#e0703a",
    stats: [
      ["From the Sun", "228 million km"],
      ["Day", "24 h 37 min"],
      ["Year", "687 days"],
      ["Moons", "2"],
    ],
    text: "The robot planet. Radio signals take between 3 and 22 minutes each way, so its rovers have to steer around rocks by themselves — the same idea as an obstacle-avoiding bot.",
    robots: [
      "Sojourner",
      "Spirit",
      "Opportunity",
      "Curiosity",
      "Perseverance",
      "Ingenuity",
      "Zhurong",
    ],
  },
  {
    name: "Jupiter",
    tag: "Planet 5 · gas giant",
    kind: "gas",
    size: 0.62,
    colors: ["#d8c3a0", "#b07f52", "#efe2c9", "#8f5b38", "#c99f74"],
    stats: [
      ["From the Sun", "778 million km"],
      ["Day", "9 h 56 min"],
      ["Year", "11.9 years"],
      ["Moons", "95+"],
    ],
    text: "The largest planet — more than 1,300 Earths would fit inside. Its Great Red Spot is a storm wider than Earth that has been raging for centuries.",
    robots: ["Pioneer 10", "Galileo", "Juno", "JUICE"],
  },
  {
    name: "Saturn",
    tag: "Planet 6 · gas giant",
    kind: "gas",
    size: 0.46,
    colors: ["#e8d7a8", "#c9a86a", "#f3e8c8", "#b08f55", "#dcc38c"],
    rings: true,
    stats: [
      ["From the Sun", "1.43 billion km"],
      ["Day", "10 h 34 min"],
      ["Year", "29.4 years"],
      ["Moons", "270+"],
    ],
    text: "Its rings are mostly chunks of water ice. In 2005 the Huygens probe parachuted onto its moon Titan — the most distant landing ever made.",
    robots: ["Pioneer 11", "Voyager 1 & 2", "Cassini", "Huygens"],
  },
  {
    name: "Uranus",
    tag: "Planet 7 · ice giant",
    kind: "ice",
    size: 0.4,
    colors: ["#a6e1e6", "#8fd3db", "#c4eef0"],
    glow: "#9fe3ea",
    stats: [
      ["From the Sun", "2.87 billion km"],
      ["Day", "17 h 14 min"],
      ["Year", "84 years"],
      ["Moons", "28+"],
    ],
    text: "Tipped over by about 98°, it rolls around the Sun on its side. Only one spacecraft has ever visited, flying past in 1986.",
    robots: ["Voyager 2"],
  },
  {
    name: "Neptune",
    tag: "Planet 8 · ice giant",
    kind: "ice",
    size: 0.39,
    colors: ["#3f63d6", "#2f4fb8", "#5a82ee", "#1f3a8f"],
    glow: "#4d74ff",
    stats: [
      ["From the Sun", "4.5 billion km"],
      ["Day", "16 h 6 min"],
      ["Year", "165 years"],
      ["Moons", "16"],
    ],
    text: "The windiest planet, with gusts near 2,000 km/h. Sunlight takes about four hours to get there — and so does every command sent to a spacecraft.",
    robots: ["Voyager 2"],
  },
];

const N = BODIES.length;
const DEPTH = 1700; // px between planets along the z-axis
const STEP_VH = 75; // scroll length per planet

/* ---------- procedural, horizontally seamless planet textures ---------- */

function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixc(a: number[], b: number[], t: number) {
  return a.map((v, i) => v + (b[i] - v) * t);
}
function makeNoise(seed: number) {
  const r = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  // value noise, periodic in x with period P
  const vn = (x: number, y: number, P: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      fx = x - i,
      fy = y - j;
    const ux = fx * fx * (3 - 2 * fx),
      uy = fy * fy * (3 - 2 * fy);
    const m = (k: number) => ((k % P) + P) % P;
    const a = r(m(i), j),
      b = r(m(i + 1), j),
      c = r(m(i), j + 1),
      d = r(m(i + 1), j + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  return (u: number, v: number, base: number, oct: number) => {
    let s = 0,
      a = 0.5,
      P = base;
    for (let o = 0; o < oct; o++) {
      s += a * vn(u * P, v * P, P);
      P *= 2;
      a *= 0.5;
    }
    return s;
  };
}

function texture(b: Body, idx: number): string {
  const W = 512,
    H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const fbm = makeNoise(idx + 1);
  const C = b.colors.map(hex);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let col: number[];
      if (b.kind === "sun") {
        const n = fbm(u, v * 0.5, 16, 5);
        col =
          n > 0.55
            ? mixc(C[0], C[1], (n - 0.55) * 2.2)
            : mixc(C[2], C[1], n / 0.55);
      } else if (b.kind === "earth") {
        const land = fbm(u, v * 0.5, 4, 5);
        const cloud = fbm(u + 0.37, v * 0.5 + 0.2, 6, 4);
        const lat = Math.abs(v - 0.5) * 2;
        col =
          land > 0.52
            ? mixc(C[1], C[2], Math.min(1, (land - 0.52) * 5))
            : mixc(C[0], [10, 40, 90], (0.52 - land) * 1.6);
        if (lat > 0.84) col = mixc(col, C[3], Math.min(1, (lat - 0.84) * 8));
        if (cloud > 0.55)
          col = mixc(col, C[3], Math.min(0.85, (cloud - 0.55) * 3.5));
      } else if (b.kind === "gas") {
        const t = v * 9 + (fbm(u, v * 0.5, 6, 4) - 0.5) * 1.4;
        const k = ((Math.floor(t) % C.length) + C.length) % C.length;
        col = mixc(C[k], C[(k + 1) % C.length], t - Math.floor(t));
        if (b.name === "Jupiter") {
          const dx =
              Math.min(Math.abs(u - 0.62), 1 - Math.abs(u - 0.62)) / 0.075,
            dy = (v - 0.66) / 0.05;
          const d = dx * dx + dy * dy;
          if (d < 1) col = mixc(col, [176, 72, 48], (1 - d) * 0.9);
        }
      } else if (b.kind === "ice") {
        const t = v * 4 + (fbm(u, v * 0.5, 4, 3) - 0.5) * 0.4;
        col = mixc(C[0], C[1 % C.length], (Math.sin(t * Math.PI) + 1) / 2);
        col = mixc(col, C[2 % C.length], fbm(u, v * 0.5, 8, 3) * 0.35);
        if (b.name === "Neptune") {
          const dx = Math.min(Math.abs(u - 0.3), 1 - Math.abs(u - 0.3)) / 0.06,
            dy = (v - 0.62) / 0.04;
          if (dx * dx + dy * dy < 1) col = mixc(col, C[3], 0.8);
        }
      } else {
        const n = fbm(u, v * 0.5, 5, 6);
        const n2 = fbm(u + 0.5, v * 0.5, 14, 3);
        col = mixc(
          mixc(C[0], C[1], n),
          mixc(C[2], C[3], n2),
          b.name === "Venus" ? 0.25 + 0.3 * Math.sin(v * 18 + n * 6) : n2 * 0.6,
        );
        if (b.name === "Mars") {
          const cap = Math.abs(v - 0.5) * 2 - 0.86 - (n2 - 0.5) * 0.12;
          if (cap > 0) col = mixc(col, [236, 230, 222], Math.min(0.85, cap * 12));
        }
      }
      const p = (y * W + x) * 4;
      img.data[p] = col[0];
      img.data[p + 1] = col[1];
      img.data[p + 2] = col[2];
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL("image/jpeg", 0.85);
}

/* ---------------------------- component ---------------------------- */

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
// hold on each planet for the middle of its scroll range
function settle(p: number) {
  const i = Math.floor(p),
    f = p - i;
  const t = clamp((f - 0.2) / 0.6, 0, 1);
  return i + t * t * (3 - 2 * t);
}

export function SolarSystem() {
  const section = useRef<HTMLElement>(null);
  const planets = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [tex, setTex] = useState<string[]>([]);
  const [unit, setUnit] = useState(800);

  // Textures are made lazily, once the section gets near the viewport
  useEffect(() => {
    const el = section.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const out: string[] = [];
        let i = 0;
        const next = () => {
          out.push(texture(BODIES[i], i));
          i++;
          setTex([...out]);
          if (i < N) setTimeout(next, 0);
        };
        next();
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    let lastActive = -1;
    const update = () => {
      raf = 0;
      const el = section.current;
      if (!el) return;
      const vw = window.innerWidth,
        vh = window.innerHeight;
      const r = el.getBoundingClientRect();
      const prog = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
      const p = settle(prog * (N - 1));
      const wide = vw >= 1024;
      const baseX = wide ? vw * 0.17 : 0;
      const baseY = wide ? 0 : -vh * 0.16;
      planets.current.forEach((node, i) => {
        if (!node) return;
        const rel = (p - i) * DEPTH; // > 0: flying past the camera
        const side = i % 2 ? -1 : 1;
        const x = baseX + side * (rel > 0 ? rel * 0.9 : -rel * 0.45);
        const y = baseY + (rel > 0 ? -rel * 0.15 : rel * 0.06);
        const visible = rel < 850 && rel > -DEPTH * 2.4;
        const op =
          rel > 0
            ? clamp(1 - (rel - 200) / 600, 0, 1)
            : clamp(1 + (rel + DEPTH * 0.3) / (DEPTH * 2.1), 0, 1) ** 1.5;
        node.style.visibility = visible ? "visible" : "hidden";
        node.style.opacity = String(op);
        node.style.zIndex = String(Math.round(5000 + rel / 4)); // nearer planets on top
        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${rel.toFixed(1)}px)`;
        node.dataset.spin = Math.abs(p - i) < 1.2 ? "on" : "off";
      });
      if (bar.current) bar.current.style.transform = `scaleY(${prog})`;
      const a = Math.round(p);
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onResize = () => {
      setUnit(
        Math.min(
          window.innerWidth * (window.innerWidth >= 1024 ? 0.62 : 1),
          window.innerHeight,
        ),
      );
      onScroll();
    };
    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const goTo = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: top + (span * i) / (N - 1),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const b = BODIES[active];
  return (
    <section
      ref={section}
      aria-labelledby="solar-h"
      className="relative"
      style={{ height: `${(N - 1) * STEP_VH + 100}svh` }}
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* 3D stage */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ perspective: "1000px", perspectiveOrigin: "50% 50%" }}
        >
          {BODIES.map((body, i) => {
            const s = Math.round(body.size * unit);
            return (
              <div
                key={body.name}
                ref={(n) => {
                  planets.current[i] = n;
                }}
                className="planet absolute top-1/2 left-1/2 will-change-transform"
                style={{
                  width: s,
                  height: s,
                  marginLeft: -s / 2,
                  marginTop: -s / 2,
                  visibility: "hidden",
                  ["--s" as string]: `${s}px`,
                }}
              >
                <Planet body={body} tex={tex[i]} size={s} />
              </div>
            );
          })}
        </div>

        {/* Details */}
        <div className="container-x pointer-events-none relative flex h-full flex-col justify-end pb-8 lg:justify-center lg:pb-0">
          <div className="pointer-events-auto max-w-md">
            <span className="eyebrow">{"// field trip — scroll to fly"}</span>
            <h2 id="solar-h" className="sr-only">
              Robots across the solar system
            </h2>
            <div
              key={b.name}
              className="solar-info mt-3 rounded-xl border border-edge/70 bg-space/70 p-5 backdrop-blur-md sm:p-6"
            >
              <p
                className="font-mono text-xs text-muted"
                style={{ animationDelay: "0ms" }}
              >
                {String(active + 1).padStart(2, "0")} /{" "}
                {String(N).padStart(2, "0")} · {b.tag}
              </p>
              <h3
                className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl"
                style={{ animationDelay: "60ms" }}
              >
                {b.name}
              </h3>
              <dl
                className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3"
                style={{ animationDelay: "120ms" }}
              >
                {b.stats.map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-mono text-[10px] tracking-wider text-muted uppercase">
                      {k}
                    </dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p
                className="mt-4 hidden text-[15px] leading-relaxed text-[#c9cfdd] sm:block"
                style={{ animationDelay: "180ms" }}
              >
                {b.text}
              </p>
              <div className="mt-4" style={{ animationDelay: "240ms" }}>
                <p className="font-mono text-[10px] tracking-wider text-accent-dark uppercase">
                  Robots that went there
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {b.robots.map((r) => (
                    <li
                      key={r}
                      className="rounded border border-edge bg-night/80 px-2 py-0.5 font-mono text-[11px]"
                    >
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Progress rail */}
        <nav
          aria-label="Planets"
          className="absolute top-1/2 right-3 hidden -translate-y-1/2 sm:block lg:right-6"
        >
          <div className="relative flex flex-col gap-3 pl-3">
            <span className="absolute top-1 bottom-1 left-0 w-px bg-edge" />
            <div
              ref={bar}
              className="absolute top-1 bottom-1 left-0 w-px origin-top bg-accent"
              style={{ transform: "scaleY(0)" }}
            />
            {BODIES.map((x, i) => (
              <button
                key={x.name}
                onClick={() => goTo(i)}
                aria-current={i === active ? "step" : undefined}
                className={`text-left font-mono text-[11px] tracking-wider uppercase transition-colors ${i === active ? "text-accent-dark" : "text-muted hover:text-ink"}`}
              >
                {x.name}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </section>
  );
}

function Planet({
  body,
  tex,
  size,
}: {
  body: Body;
  tex?: string;
  size: number;
}) {
  const sphere = (
    <>
      {body.glow && (
        <div
          className="absolute rounded-full"
          style={{
            inset: body.kind === "sun" ? -size * 0.35 : -size * 0.08,
            background: `radial-gradient(closest-side, ${body.glow}${body.kind === "sun" ? "aa" : "55"} ${body.kind === "sun" ? 62 : 86}%, transparent 100%)`,
          }}
        />
      )}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: body.kind === "sun" ? "#ffb43a" : body.colors[0],
          clipPath: "circle(50% at 50% 50%)",
        }}
      >
        {tex && (
          <div
            className="planet-tex absolute inset-y-0 left-0"
            style={{
              width: size * 4,
              backgroundImage: `url(${tex})`,
              backgroundSize: `${size * 2}px 100%`,
              backgroundRepeat: "repeat-x",
              animationDuration: `${body.kind === "sun" ? 90 : body.kind === "gas" ? 40 : 60}s`,
            }}
          />
        )}
        {/* lighting: lit from the left, night side on the right, darker limb */}
        {body.kind === "sun" ? (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, transparent 55%, rgba(200,60,0,0.45) 100%)",
            }}
          />
        ) : (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 30% 38%, rgba(255,255,255,0.18) 0%, transparent 38%), radial-gradient(circle at 34% 45%, transparent 42%, rgba(0,0,0,0.55) 72%, rgba(0,0,0,0.92) 100%)",
            }}
          />
        )}
      </div>
    </>
  );
  if (!body.rings) return sphere;
  const ring = (half: "back" | "front") => (
    <div
      className="absolute top-1/2 left-1/2"
      style={{
        width: size * 2.3,
        height: size * 2.3,
        marginLeft: -size * 1.15,
        marginTop: -size * 1.15,
        transform: "rotate(-16deg) scaleY(0.24)",
      }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          clipPath: half === "back" ? "inset(0 0 50% 0)" : "inset(50% 0 0 0)",
          background:
            "radial-gradient(closest-side, transparent 55%, rgba(205,180,130,0.55) 57%, rgba(230,210,165,0.85) 63%, rgba(120,100,70,0.3) 66%, rgba(225,205,160,0.8) 69%, rgba(200,175,125,0.6) 80%, rgba(150,130,95,0.25) 90%, transparent 92%)",
        }}
      />
    </div>
  );
  return (
    <>
      {ring("back")}
      {sphere}
      {ring("front")}
    </>
  );
}
