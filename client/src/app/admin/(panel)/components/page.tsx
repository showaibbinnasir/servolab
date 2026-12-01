"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, revalidateSite } from "@/lib/api";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  cld,
  cx,
  formatBDT,
  formatDate,
} from "@/lib/format";
import type { Component, Media } from "@/lib/types";
import { AdminPage, useAdmin } from "@/components/admin/AdminShell";
import { ImageField, TagInput } from "@/components/admin/Fields";
import { Icon } from "@/components/Icon";

type Draft = {
  _id?: string;
  name: string;
  category: string;
  description: string;
  aliases: string[];
  image?: Media;
  specs: { label: string; value: string }[];
  price: string;
  priceNote: string;
  priceUpdatedAt?: string;
  buyLinks: { label: string; url: string }[];
  datasheetUrl: string;
  pinsLeft: string;
  pinsRight: string;
};
const EMPTY: Draft = {
  name: "",
  category: "microcontroller",
  description: "",
  aliases: [],
  specs: [],
  price: "",
  priceNote: "",
  buyLinks: [],
  datasheetUrl: "",
  pinsLeft: "",
  pinsRight: "",
};

const toDraft = (c: Component): Draft => ({
  _id: c._id,
  name: c.name,
  category: c.category,
  description: c.description || "",
  aliases: c.aliases || [],
  image: c.image?.url ? c.image : undefined,
  specs: c.specs || [],
  price: c.price != null ? String(c.price) : "",
  priceNote: c.priceNote || "",
  priceUpdatedAt: c.priceUpdatedAt,
  buyLinks: c.buyLinks || [],
  datasheetUrl: c.datasheetUrl || "",
  pinsLeft: (c.pins || [])
    .filter((p) => p.side === "left")
    .map((p) => p.name)
    .join(", "),
  pinsRight: (c.pins || [])
    .filter((p) => p.side === "right")
    .map((p) => p.name)
    .join(", "),
});

const splitPins = (t: string) =>
  t
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

export default function ComponentsAdminPage() {
  const { toast } = useAdmin();
  const [items, setItems] = useState<Component[] | null>(null);
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<{ components: Component[] }>("/components")
      .then((r) => setItems(r.components))
      .catch((e) => toast(e.message, "error"));
  }, [toast]);
  useEffect(load, [load]);

  const shown = useMemo(
    () =>
      (items || []).filter(
        (c) =>
          (!filter || c.category === filter) &&
          (!q || c.name.toLowerCase().includes(q.toLowerCase())),
      ),
    [items, filter, q],
  );

  const groups = useMemo(() => {
    const m = new Map<string, Component[]>();
    for (const c of [...shown].sort((a, b) => a.name.localeCompare(b.name)))
      m.set(c.category, [...(m.get(c.category) || []), c]);
    return CATEGORIES.filter((c) => m.has(c)).map(
      (c) => [c, m.get(c)!] as const,
    );
  }, [shown]);

  // Lock page scroll while the side panel is open
  const drawerOpen = Boolean(draft);
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => (d ? { ...d, [k]: v } : d));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const { pinsLeft, pinsRight, price, priceUpdatedAt: _p, ...rest } = draft;
      const body = {
        ...rest,
        price: price.trim() === "" ? null : Number(price),
        pins: [
          ...splitPins(pinsLeft).map((name) => ({ name, side: "left" })),
          ...splitPins(pinsRight).map((name) => ({ name, side: "right" })),
        ],
        buyLinks: draft.buyLinks.filter((l) => l.url.trim()),
        datasheetUrl: draft.datasheetUrl.trim(),
      };
      if (draft._id)
        await api(`/components/${draft._id}`, { method: "PUT", body });
      else await api("/components", { body });
      await revalidateSite();
      toast("Component saved");
      setDraft(null);
      load();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(c: Component) {
    if (!window.confirm(`Delete “${c.name}”?`)) return;
    try {
      await api(`/components/${c._id}`, { method: "DELETE" });
      toast("Component deleted");
      load();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  return (
    <AdminPage
      eyebrow="// catalog"
      title="Components"
      actions={
        <button
          className="btn-primary"
          onClick={() => setDraft({ ...EMPTY, specs: [], buyLinks: [] })}
        >
          <Icon name="plus" size={16} /> New component
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <label htmlFor="cq" className="sr-only">
          Search components
        </label>
        <input
          id="cq"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className="input max-w-xs"
        />
        <label htmlFor="cf" className="sr-only">
          Category
        </label>
        <select
          id="cf"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="input w-auto"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </div>
      {items === null ? (
        <p className="font-mono text-sm text-muted">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="card p-10 text-center text-muted">Nothing found.</div>
      ) : (
        <>
          <p className="mb-3 font-mono text-xs text-muted">
            {shown.length} component{shown.length === 1 ? "" : "s"}
          </p>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4">
            {groups
              .flatMap(([, list]) => list)
              .map((c) => (
                <li
                  key={c._id}
                  className="card card-hover group relative flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-[4/3] bg-graphite">
                    {c.image?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cld(c.image.url, 420)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-contain p-3"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1 text-[#3a4670]">
                        <Icon name="chip" size={40} strokeWidth={1.2} />
                        <span className="font-mono text-[10px] text-soft">
                          no photo
                        </span>
                      </div>
                    )}
                    <span className="badge absolute top-2 left-2 bg-night/85 text-muted">
                      {CATEGORY_LABELS[c.category] || c.category}
                    </span>
                    <span
                      className={cx(
                        "badge absolute top-2 right-2",
                        c.price != null
                          ? "bg-night/85 text-ink"
                          : "bg-red-950/80 text-danger",
                      )}
                    >
                      {c.price != null ? formatBDT(c.price) : "no price"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3">
                    <h3 className="leading-snug font-semibold">
                      <button
                        onClick={() => setDraft(toDraft(c))}
                        className="text-left after:absolute after:inset-0 hover:underline focus:outline-none"
                      >
                        {c.name}
                      </button>
                    </h3>
                    {!!c.aliases?.length && (
                      <span
                        className="truncate font-mono text-[11px] text-muted"
                        title={c.aliases.join(", ")}
                      >
                        aka {c.aliases.join(", ")}
                      </span>
                    )}
                    <div className="mt-auto flex items-center gap-3 pt-2 font-mono text-[11px] text-muted">
                      <span
                        title="Pins for wiring diagrams"
                        className={c.pins?.length ? "" : "text-accent-dark"}
                      >
                        {c.pins?.length || 0} pins
                      </span>
                      {c.guideCount != null && (
                        <span>
                          {c.guideCount} guide{c.guideCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => remove(c)}
                    className="absolute top-2 left-2 z-10 rounded-md bg-night/85 p-1.5 text-muted opacity-0 transition group-hover:opacity-100 hover:text-danger focus:opacity-100"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </li>
              ))}
          </ul>
        </>
      )}

      {draft && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-h"
        >
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            className="absolute inset-0 bg-space/70 backdrop-blur-[2px]"
            onClick={() => setDraft(null)}
          />
          <form
            onSubmit={save}
            onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
            className="relative flex h-full w-full max-w-xl flex-col border-l border-edge bg-night shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-edge px-5 py-4">
              <h2 id="drawer-h" className="text-lg font-bold">
                {draft._id
                  ? `Edit ${draft.name || "component"}`
                  : "New component"}
              </h2>
              <button
                type="button"
                className="rounded p-1.5 hover:bg-grid"
                aria-label="Close"
                onClick={() => setDraft(null)}
              >
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <div className="flex flex-col gap-4">
                <ImageField
                  label="Photo"
                  value={draft.image}
                  onChange={(m) => set("image", m)}
                />
                <div>
                  <label htmlFor="c-name" className="label">
                    Name
                  </label>
                  <input
                    id="c-name"
                    required
                    value={draft.name}
                    onChange={(e) => set("name", e.target.value)}
                    className="input"
                    placeholder="Arduino UNO R3"
                  />
                </div>
                <div>
                  <label htmlFor="c-cat" className="label">
                    Category
                  </label>
                  <select
                    id="c-cat"
                    value={draft.category}
                    onChange={(e) => set("category", e.target.value)}
                    className="input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                  <p className="hint">
                    Projects show components by category in their configurator
                    slots.
                  </p>
                </div>
                <div>
                  <label htmlFor="c-alias" className="label">
                    Other names (for search)
                  </label>
                  <TagInput
                    id="c-alias"
                    value={draft.aliases}
                    onChange={(v) => set("aliases", v)}
                    placeholder="uno, uno r3"
                  />
                </div>
                <div>
                  <label htmlFor="c-desc" className="label">
                    Short description
                  </label>
                  <textarea
                    id="c-desc"
                    rows={2}
                    value={draft.description}
                    onChange={(e) => set("description", e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="c-sheet" className="label">
                    Datasheet link
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="c-sheet"
                      type="url"
                      inputMode="url"
                      value={draft.datasheetUrl}
                      onChange={(e) => set("datasheetUrl", e.target.value)}
                      className="input"
                      placeholder="https://… (PDF or product page)"
                    />
                    {/^https?:\/\//.test(draft.datasheetUrl.trim()) && (
                      <a
                        href={draft.datasheetUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-outline shrink-0"
                      >
                        Open
                      </a>
                    )}
                  </div>
                  <p className="hint">
                    Learners see a &ldquo;Datasheet&rdquo; link next to this part in every guide.
                  </p>
                </div>
                <fieldset className="rounded-md border border-line p-3">
                  <legend className="label px-1">Price (Bangladesh)</legend>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="c-price" className="sr-only">
                        Price in taka
                      </label>
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 left-3 -translate-y-1/2 font-mono text-muted"
                        >
                          ৳
                        </span>
                        <input
                          id="c-price"
                          type="number"
                          min={0}
                          step="1"
                          inputMode="decimal"
                          value={draft.price}
                          onChange={(e) => set("price", e.target.value)}
                          className="input pl-7"
                          placeholder="e.g. 750"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="c-pnote" className="sr-only">
                        Price note
                      </label>
                      <input
                        id="c-pnote"
                        value={draft.priceNote}
                        onChange={(e) => set("priceNote", e.target.value)}
                        className="input"
                        placeholder="per pair, approx…"
                      />
                    </div>
                  </div>
                  <p className="hint">
                    Price for one unit. Leave empty if unknown.
                    {draft.priceUpdatedAt &&
                      ` Last changed ${formatDate(draft.priceUpdatedAt)}.`}
                  </p>
                  <span className="label mt-3 text-xs">Where to buy</span>
                  {draft.buyLinks.map((l, i) => (
                    <div key={i} className="mb-2 flex gap-2">
                      <label className="sr-only" htmlFor={`bl-l-${i}`}>
                        Shop name
                      </label>
                      <input
                        id={`bl-l-${i}`}
                        value={l.label}
                        onChange={(e) =>
                          set(
                            "buyLinks",
                            draft.buyLinks.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Shop"
                        className="input w-28 py-1.5 text-sm"
                      />
                      <label className="sr-only" htmlFor={`bl-u-${i}`}>
                        Product link
                      </label>
                      <input
                        id={`bl-u-${i}`}
                        type="url"
                        value={l.url}
                        onChange={(e) =>
                          set(
                            "buyLinks",
                            draft.buyLinks.map((x, j) =>
                              j === i ? { ...x, url: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="https://…"
                        className="input py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        aria-label="Remove link"
                        onClick={() =>
                          set(
                            "buyLinks",
                            draft.buyLinks.filter((_, j) => j !== i),
                          )
                        }
                        className="rounded px-2 text-muted hover:bg-grid hover:text-danger"
                      >
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                  ))}
                  {draft.buyLinks.length < 5 && (
                    <button
                      type="button"
                      className="btn-outline btn-sm border-dashed"
                      onClick={() =>
                        set("buyLinks", [
                          ...draft.buyLinks,
                          { label: "", url: "" },
                        ])
                      }
                    >
                      <Icon name="plus" size={14} /> Add shop link
                    </button>
                  )}
                </fieldset>

                <fieldset className="rounded-md border border-line p-3">
                  <legend className="label px-1">
                    Pins (for wiring diagrams)
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="c-pl" className="label text-xs">
                        Left side
                      </label>
                      <textarea
                        id="c-pl"
                        rows={4}
                        value={draft.pinsLeft}
                        onChange={(e) => set("pinsLeft", e.target.value)}
                        className="input font-mono text-xs"
                        placeholder="VIN, 5V, GND, A0"
                      />
                    </div>
                    <div>
                      <label htmlFor="c-pr" className="label text-xs">
                        Right side
                      </label>
                      <textarea
                        id="c-pr"
                        rows={4}
                        value={draft.pinsRight}
                        onChange={(e) => set("pinsRight", e.target.value)}
                        className="input font-mono text-xs"
                        placeholder="D0, D1, D2"
                      />
                    </div>
                  </div>
                  <p className="hint">
                    Comma separated, top to bottom. Diagrams already drawn keep
                    their own copy, so changing pins here won&apos;t break them.
                  </p>
                </fieldset>

                <fieldset>
                  <legend className="label">Specs</legend>
                  {draft.specs.map((s, i) => (
                    <div key={i} className="mb-2 flex gap-2">
                      <label className="sr-only" htmlFor={`sp-l-${i}`}>
                        Spec name
                      </label>
                      <input
                        id={`sp-l-${i}`}
                        value={s.label}
                        onChange={(e) =>
                          set(
                            "specs",
                            draft.specs.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Logic voltage"
                        className="input py-1.5 text-sm"
                      />
                      <label className="sr-only" htmlFor={`sp-v-${i}`}>
                        Spec value
                      </label>
                      <input
                        id={`sp-v-${i}`}
                        value={s.value}
                        onChange={(e) =>
                          set(
                            "specs",
                            draft.specs.map((x, j) =>
                              j === i ? { ...x, value: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="5 V"
                        className="input py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        aria-label="Remove spec"
                        onClick={() =>
                          set(
                            "specs",
                            draft.specs.filter((_, j) => j !== i),
                          )
                        }
                        className="rounded px-2 text-muted hover:bg-grid hover:text-danger"
                      >
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn-outline btn-sm border-dashed"
                    onClick={() =>
                      set("specs", [...draft.specs, { label: "", value: "" }])
                    }
                  >
                    <Icon name="plus" size={14} /> Add spec
                  </button>
                </fieldset>
              </div>
            </div>
            <div className="flex gap-2 border-t border-edge px-5 py-4">
              <button className="btn-primary flex-1" disabled={saving}>
                {saving ? "Saving…" : "Save component"}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminPage>
  );
}
