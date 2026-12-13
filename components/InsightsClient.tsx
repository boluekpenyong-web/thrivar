"use client";

import { useState } from "react";

export type Insight = { id: string; body: string; source: string; dimension: string | null; created_at: string };

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";
const SOURCE: Record<string, string> = { coach: "From your coach", journal: "From your journal", assessment: "From a review", manual: "Written by you" };

function when(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function InsightsClient({ initial }: { initial: Insight[] }) {
  const [items, setItems] = useState<Insight[]>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, source: "manual" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.insight) {
        setItems((l) => [data.insight as Insight, ...l]);
        setText("");
      } else setError(data.error ?? "Could not keep that. Try again.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      const res = await fetch(`/api/insights?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) setItems((l) => l.filter((i) => i.id !== id));
      else setError("Could not remove it. Try again.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    }
  }

  return (
    <div>
      <label htmlFor="new-insight" className="sr-only">
        Write something you want to keep
      </label>
      <textarea
        id="new-insight"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        maxLength={1500}
        placeholder="Something you realised, in your own words"
        className="w-full rounded-md border border-midnight/20 bg-white px-4 py-3 text-base text-midnight placeholder:text-mineral-deep focus:border-midnight focus:outline-none focus:ring-1 focus:ring-midnight"
      />
      <button
        type="button"
        onClick={add}
        disabled={busy || !text.trim()}
        className={`mt-2 rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum disabled:bg-mineral disabled:text-ivory disabled:hover:bg-mineral ${focusRing}`}
      >
        Keep this
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-6 text-sm leading-relaxed text-midnight/75">
          Nothing kept yet. When your coach says something worth holding on to, choose &ldquo;Keep this&rdquo; under that
          reply, or write your own above.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((i) => (
            <li key={i.id} className="border-l-2 border-champagne pl-4">
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-midnight">{i.body}</p>
              <p className="mt-1 flex items-center gap-3 text-xs text-mineral-deep">
                <span>
                  {SOURCE[i.source] ?? "Kept"} · {when(i.created_at)}
                </span>
                <button
                  type="button"
                  onClick={() => remove(i.id)}
                  aria-label="Remove this insight"
                  className={`underline underline-offset-4 hover:text-midnight ${focusRing}`}
                >
                  Remove
                </button>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
