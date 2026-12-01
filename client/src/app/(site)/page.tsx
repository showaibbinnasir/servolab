import Link from "next/link";
import { serverGet } from "@/lib/server-api";
import type {
  GuideCard as GuideCardT,
  Project,
  SiteSettings,
} from "@/lib/types";
import { GuideCard, ProjectCard, EmptyState } from "@/components/site/Cards";
import { RobotArm } from "@/components/site/RobotArm";
import { HeroVideo } from "@/components/site/HeroVideo";
import { MoonScape } from "@/components/site/MoonScape";
import { Icon } from "@/components/Icon";

const STEPS = [
  {
    n: "01",
    title: "Pick a robot",
    text: "Soccer bot, line follower, robotic arm — start from what you want to build.",
  },
  {
    n: "02",
    title: "Choose your parts",
    text: "Tell us your board, motor driver, motors and remote. We find the build that matches.",
  },
  {
    n: "03",
    title: "Follow the steps",
    text: "Wiring tables, tested code you can copy, photos and videos for every step.",
  },
  {
    n: "04",
    title: "Missing? Ask for it",
    text: "No guide for your parts yet? Request it — the most-wanted builds get written first.",
  },
];

export default async function HomePage() {
  const [projectsRes, guidesRes, settingsRes] = await Promise.all([
    serverGet<{ projects: Project[] }>("/projects"),
    serverGet<{ guides: GuideCardT[] }>("/guides?limit=6"),
    serverGet<{ settings: SiteSettings }>("/settings"),
  ]);
  const hero = settingsRes?.settings;
  const projects = projectsRes?.projects || [];
  const guides = guidesRes?.guides || [];

  return (
    <>
      <section className="relative isolate flex min-h-[calc(100svh-4rem)] items-center lg:min-h-[min(860px,calc(100svh-4rem))]">
        <MoonScape />
        <div className="container-x grid items-center gap-12 pt-14 pb-52 lg:grid-cols-2 lg:pt-16 lg:pb-56">
          <div className="flex flex-col gap-6">
            <span className="eyebrow">{"// module 00 — boot sequence"}</span>
            <h1 className="text-5xl leading-[1.02] font-bold tracking-tight sm:text-6xl">
              Build the robot with the parts{" "}
              <span className="text-accent-dark">you already have.</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-[#c9cfdd]">
              Every guide is written for one exact set of components. Pick your
              board, motor driver and motors — get the wiring, the code and the
              fixes for common problems.
            </p>
            <form
              action="/guides"
              role="search"
              className="flex max-w-xl flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="hero-q" className="sr-only">
                Search by robot or component
              </label>
              <input
                id="hero-q"
                name="q"
                className="input min-h-12 flex-1"
                placeholder="e.g. soccer robot arduino uno l298n"
              />
              <button className="btn-primary min-h-12 px-6">
                <Icon name="search" size={16} /> Find my build
              </button>
            </form>
            <div className="flex flex-wrap gap-2 font-mono text-xs text-muted">
              Popular:
              {["arduino uno", "esp32", "l298n", "hc-05"].map((t) => (
                <Link
                  key={t}
                  href={`/guides?q=${encodeURIComponent(t)}`}
                  className="chip border-line bg-white hover:border-ink"
                >
                  {t}
                </Link>
              ))}
            </div>
          </div>
          {hero?.heroVideo?.url ? (
            <HeroVideo
              src={hero.heroVideo.url}
              poster={hero.heroVideo.posterUrl}
              label={hero.heroLabel}
            />
          ) : (
            <RobotArm />
          )}
        </div>
      </section>

      <section className="container-x py-16" aria-labelledby="projects-h">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow">{"// 01 — projects"}</span>
            <h2
              id="projects-h"
              className="mt-2 text-4xl font-bold tracking-tight"
            >
              What do you want to build?
            </h2>
          </div>
          <Link
            href="/projects"
            className="border-b-2 border-accent font-semibold"
          >
            All projects
          </Link>
        </div>
        {projects.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 6).map((p) => (
              <ProjectCard key={p._id} project={p} />
            ))}
          </div>
        ) : (
          <EmptyState title="No projects yet">
            Add your first project from the admin panel.
          </EmptyState>
        )}
      </section>

      <section
        className="border-y border-edge bg-night/70 text-[#e9e7e0] backdrop-blur-[2px]"
        aria-labelledby="how-h"
      >
        <div className="container-x py-16">
          <span className="font-mono text-xs tracking-wider text-[#ff8a5c] uppercase">
            {"// 02 — how it works"}
          </span>
          <h2
            id="how-h"
            className="mt-2 mb-10 text-4xl font-bold tracking-tight text-white"
          >
            From a box of parts to a moving machine.
          </h2>
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li
                key={s.n}
                className={`border-t-[3px] pt-5 ${i === 0 ? "border-accent" : "border-edge"}`}
              >
                <span
                  className={`font-mono text-4xl ${i === 0 ? "text-accent" : "text-soft"}`}
                >
                  {s.n}
                </span>
                <h3 className="mt-2 mb-2 text-xl font-bold text-white">
                  {s.title}
                </h3>
                <p className="leading-relaxed text-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-x py-16" aria-labelledby="latest-h">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow">{"// 03 — latest builds"}</span>
            <h2
              id="latest-h"
              className="mt-2 text-4xl font-bold tracking-tight"
            >
              Fresh from the workbench
            </h2>
          </div>
          <Link
            href="/guides"
            className="border-b-2 border-accent font-semibold"
          >
            Browse all guides
          </Link>
        </div>
        {guides.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g) => (
              <GuideCard key={g._id} guide={g} />
            ))}
          </div>
        ) : (
          <EmptyState title="No guides published yet" />
        )}
      </section>

      <section className="container-x">
        <div className="card flex flex-wrap items-center justify-between gap-6 bg-accent p-8 sm:p-12">
          <div className="max-w-xl">
            <span className="font-mono text-xs tracking-wider uppercase">
              {"// 04 — your parts, your guide"}
            </span>
            <h2 className="mt-2 mb-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Have a different board or driver?
            </h2>
            <p className="text-lg leading-relaxed">
              Tell us which parts you have. Requests with the most votes are
              written first, and we email you when it&apos;s live.
            </p>
          </div>
          <Link href="/request" className="btn-dark min-h-12 px-6">
            Request a guide <Icon name="arrow" size={16} />
          </Link>
        </div>
      </section>
    </>
  );
}
