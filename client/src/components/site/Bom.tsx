"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, cld, cx, formatBDT, formatDate } from "@/lib/format";
import type { ComponentUse } from "@/lib/types";
import { Icon } from "@/components/Icon";

type Saved = { have: string[]; qty: Record<string, number> };

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * Bill of materials with Bangladesh prices. Learners tick parts they already
 * own (pre-ticked from the part picker via ?have=id,id) and change quantities;
 * the "to buy" total updates. Export as CSV, print/PDF or plain text.
 */
export function Bom({
  slug,
  title,
  rows,
}: {
  slug: string;
  title: string;
  rows: ComponentUse[];
}) {
  const parts = useMemo(() => rows.filter((r) => r.component), [rows]);
  const storageKey = `servolab:bom:${slug}`;
  const [have, setHave] = useState<Set<string>>(new Set());
  const [qty, setQty] = useState<Record<string, number>>({});
  const [fromPicker, setFromPicker] = useState(false);
  const [copied, setCopied] = useState(false);

  // Restore: parts picked in the configurator (URL) win over what was saved last time
  useEffect(() => {
    const ids = new Set(parts.map((p) => p.component._id));
    const fromUrl = new URLSearchParams(window.location.search).get("have");
    if (fromUrl) {
      setHave(new Set(fromUrl.split(",").filter((id) => ids.has(id))));
      setFromPicker(true);
      return;
    }
    try {
      const saved: Saved = JSON.parse(
        localStorage.getItem(storageKey) || "null",
      );
      if (saved) {
        setHave(new Set(saved.have.filter((id) => ids.has(id))));
        setQty(saved.qty || {});
      }
    } catch {
      /* nothing saved */
    }
  }, [parts, storageKey]);

  const persist = (nextHave: Set<string>, nextQty: Record<string, number>) => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ have: [...nextHave], qty: nextQty }),
      );
    } catch {
      /* private mode */
    }
  };
  const toggle = (id: string) => {
    const next = new Set(have);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setHave(next);
    persist(next, qty);
  };
  const setQuantity = (id: string, n: number) => {
    const next = { ...qty, [id]: Math.max(1, Math.min(999, n || 1)) };
    setQty(next);
    persist(have, next);
  };
  const reset = () => {
    setHave(new Set());
    setQty({});
    setFromPicker(false);
    persist(new Set(), {});
  };

  const lines = parts.map((r) => {
    const c = r.component;
    const q = qty[c._id] ?? r.quantity;
    const owned = have.has(c._id);
    const subtotal = typeof c.price === "number" ? c.price * q : null;
    return { r, c, q, owned, subtotal };
  });
  const toBuy = lines.filter((l) => !l.owned);
  const buyTotal = toBuy.reduce((s, l) => s + (l.subtotal || 0), 0);
  const ownedTotal = lines
    .filter((l) => l.owned)
    .reduce((s, l) => s + (l.subtotal || 0), 0);
  const unpriced = toBuy.filter((l) => l.subtotal === null).length;
  const updated = parts
    .map((p) => p.component.priceUpdatedAt)
    .filter(Boolean)
    .sort()
    .pop();

  function downloadCsv() {
    const head = [
      "Component",
      "Type",
      "Qty",
      "Unit price (BDT)",
      "Subtotal (BDT)",
      "Already have",
      "Note",
      "Where to buy",
    ];
    const body = lines.map((l) => [
      l.c.name,
      CATEGORY_LABELS[l.c.category] || l.c.category,
      l.q,
      l.c.price ?? "",
      l.subtotal ?? "",
      l.owned ? "yes" : "no",
      [l.r.note, l.c.priceNote].filter(Boolean).join(" / "),
      l.c.buyLinks?.[0]?.url || "",
    ]);
    const csv = [
      head,
      ...body,
      [],
      ["To buy total (BDT)", "", "", "", buyTotal],
    ]
      .map((r) => r.map(csvCell).join(","))
      .join("\n");
    const url = URL.createObjectURL(
      new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `${slug}-parts-list.csv`,
    });
    a.click();
    URL.revokeObjectURL(url);
  }

  function printList() {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    const rowsHtml = lines
      .map(
        (l) =>
          `<tr class="${l.owned ? "own" : ""}"><td>${l.owned ? "✓" : "☐"}</td><td>${esc(l.c.name)}${l.r.note ? `<br><small>${esc(l.r.note)}</small>` : ""}</td><td>${l.q}</td><td>${l.c.price != null ? formatBDT(l.c.price) : "—"}</td><td>${l.subtotal != null ? formatBDT(l.subtotal) : "—"}</td></tr>`,
      )
      .join("");
    w.document
      .write(`<!doctype html><html><head><meta charset="utf-8"><title>Parts list — ${esc(title)}</title><style>
      body{font:14px system-ui,sans-serif;margin:32px;color:#14161b}h1{font-size:20px;margin:0 0 4px}p{color:#4a4f5c;margin:0 0 16px}
      table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ccc;padding:8px;text-align:left}th{background:#eee}
      td:nth-child(n+3),th:nth-child(n+3){text-align:right}.own td{color:#888;text-decoration:line-through}.own td:first-child{text-decoration:none}
      tfoot td{font-weight:bold;border:0}</style></head><body>
      <h1>Parts list — ${esc(title)}</h1><p>✓ = already have. Prices are typical Bangladesh market prices${updated ? `, updated ${formatDate(updated)}` : ""}.</p>
      <table><thead><tr><th></th><th>Component</th><th>Qty</th><th>Unit</th><th>Subtotal</th></tr></thead><tbody>${rowsHtml}</tbody>
      <tfoot><tr><td></td><td>To buy</td><td></td><td></td><td>${formatBDT(buyTotal)}${unpriced ? "+" : ""}</td></tr></tfoot></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  }

  async function copyText() {
    const text = [
      `Parts list — ${title}`,
      ...toBuy.map(
        (l) =>
          `• ${l.q} × ${l.c.name}${l.subtotal != null ? ` — ${formatBDT(l.subtotal)}` : ""}`,
      ),
      `To buy: ${formatBDT(buyTotal)}${unpriced ? " (+ unpriced parts)" : ""}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {fromPicker && have.size > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md bg-ok-soft px-3 py-2 text-sm text-ok"
        >
          <Icon name="check" size={16} /> Parts you picked in the part picker
          are ticked as already owned. Untick any you still need to buy.
        </p>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-[15px]">
          <caption className="sr-only">
            Parts list with Bangladesh prices
          </caption>
          <thead className="bg-grid font-mono text-xs uppercase">
            <tr>
              <th className="w-14 px-3 py-3 text-center">Have</th>
              <th className="px-3 py-3">Component</th>
              <th className="w-20 px-3 py-3 text-right">Qty</th>
              <th className="px-3 py-3 text-right">Unit price</th>
              <th className="px-3 py-3 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ r, c, q, owned, subtotal }) => (
              <tr
                key={c._id}
                className={cx(
                  "border-t border-grid align-top",
                  owned && "bg-paper",
                )}
              >
                <td className="px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={owned}
                    onChange={() => toggle(c._id)}
                    aria-label={`I already have ${c.name}`}
                    className="h-5 w-5 accent-[var(--color-ok)]"
                  />
                </td>
                <td className={cx("px-3 py-3", owned && "text-muted")}>
                  <div className="flex gap-3">
                    <PartThumb c={c} size={64} dim={owned} />
                    <div className="min-w-0">
                      <b className={cx(owned && "line-through")}>{c.name}</b>
                      <span className="block font-mono text-[11px] text-muted">
                        {CATEGORY_LABELS[c.category] || c.category}
                      </span>
                      {(r.note || c.priceNote) && (
                        <span className="block text-sm text-muted">
                          {[r.note, c.priceNote].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {(!!c.buyLinks?.length || !!c.datasheetUrl) && (
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                          {c.datasheetUrl && (
                            <a
                              href={c.datasheetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-edge px-1.5 py-0.5 font-mono text-[11px] tracking-wide text-ink uppercase hover:border-accent hover:text-accent-dark"
                            >
                              <Icon name="book" size={12} />
                              Datasheet
                              <span className="sr-only">for {c.name} (opens in a new tab)</span>
                            </a>
                          )}
                          {(c.buyLinks || []).map((l) => (
                            <a
                              key={l.url}
                              href={l.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-accent-dark underline"
                            >
                              {l.label}{" "}
                              <span className="sr-only">
                                (opens in a new tab)
                              </span>
                            </a>
                          ))}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-right">
                  <label className="sr-only" htmlFor={`bom-q-${c._id}`}>
                    Quantity of {c.name}
                  </label>
                  <input
                    id={`bom-q-${c._id}`}
                    type="number"
                    min={1}
                    max={999}
                    value={q}
                    onChange={(e) => setQuantity(c._id, Number(e.target.value))}
                    className="w-16 rounded border border-line bg-white px-2 py-1 text-right font-mono"
                  />
                </td>
                <td className="px-3 py-3 text-right font-mono">
                  {c.price != null ? (
                    formatBDT(c.price)
                  ) : (
                    <span className="text-muted">not priced</span>
                  )}
                </td>
                <td
                  className={cx(
                    "px-3 py-3 text-right font-mono",
                    owned && "text-muted line-through",
                  )}
                >
                  {subtotal != null ? formatBDT(subtotal) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-[1.5px] border-ink font-mono">
            {ownedTotal > 0 && (
              <tr>
                <td />
                <td
                  colSpan={3}
                  className="px-3 pt-3 text-right text-sm text-muted"
                >
                  Already have
                </td>
                <td className="px-3 pt-3 text-right text-sm text-muted">
                  −{formatBDT(ownedTotal)}
                </td>
              </tr>
            )}
            <tr>
              <td />
              <td
                colSpan={3}
                className="px-3 py-3 text-right font-sans font-bold"
              >
                To buy ({toBuy.length} part{toBuy.length === 1 ? "" : "s"})
              </td>
              <td className="px-3 py-3 text-right text-lg font-bold">
                {formatBDT(buyTotal)}
                {unpriced > 0 && "+"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-dark btn-sm" onClick={downloadCsv}>
          <Icon name="download" size={14} /> Download CSV
        </button>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={printList}
        >
          Print / save PDF
        </button>
        <button type="button" className="btn-outline btn-sm" onClick={copyText}>
          {copied ? "Copied ✓" : "Copy shopping list"}
        </button>
        {(have.size > 0 || Object.keys(qty).length > 0) && (
          <button type="button" className="btn-ghost btn-sm" onClick={reset}>
            Reset
          </button>
        )}
      </div>
      <p className="text-xs text-muted">
        Prices are typical Bangladesh market prices
        {updated ? `, last updated ${formatDate(updated)}` : ""} and can vary by
        shop.
        {unpriced > 0 &&
          ` ${unpriced} part${unpriced === 1 ? " has" : "s have"} no price yet, so the total is a minimum.`}
      </p>
    </div>
  );
}

/** Small photo of a part (or a chip placeholder when it has none). */
export function PartThumb({
  c,
  size = 56,
  dim = false,
}: {
  c: { name: string; image?: { url?: string } };
  size?: number;
  dim?: boolean;
}) {
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-edge bg-graphite",
        dim && "opacity-50 grayscale",
      )}
      style={{ width: size, height: size }}
    >
      {c.image?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cld(c.image.url, size * 2)}
          alt={c.name}
          loading="lazy"
          className="h-full w-full object-contain p-1"
        />
      ) : (
        <Icon
          name="chip"
          size={Math.round(size * 0.45)}
          strokeWidth={1.3}
          className="text-[#3a4670]"
        />
      )}
    </span>
  );
}
