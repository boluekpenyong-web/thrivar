"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type Focus = {
  id: string;
  dimension: string | null;
  from_state: string;
  to_state: string;
  why: string | null;
  commitment: string | null;
  status: string;
  created_at: string;
  completed_at: string | null;
};

type Draft = { dimension: string; from: string; to: string; why: string; commitment: string };
const EMPTY: Draft = { dimension: "", from: "", to: "", why: "", commitment: "" };

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";
const buttonBase = `rounded-md px-5 py-2.5 text-sm transition-colors disabled:opacity-50 ${focusRing}`;
const primary = `${buttonBase} bg-midnight text-ivory hover:bg-plum`;
const outline = `${buttonBase} border border-midnight/30 text-midnight hover:bg-tonal`;
const textarea =
  "w-full rounded-md border border-midnight/20 bg-white px-4 py-3 text-base text-midnight placeholder:text-mineral-deep focus:border-midnight focus:outline-none focus:ring-1 focus:ring-midnight";
const label = "text-xs uppercase tracking-[0.14em] text-mineral-deep";

export default function FocusClient({
  hasMap,
  dimensions,
  active,
  past,
}: {
  hasMap: boolean;
  dimensions: { key: string; label: string }[];
  active: Focus | null;
  past: Focus[];
}) {
  const router = useRouter();
  const names = Object.fromEntries(dimensions.map((d) => [d.key, d.label]));

  // Editing starts closed if she already has a focus, and open if she does not.
  const [editing, setEditing] = useState<boolean>(!active);
  const [draft, setDraft] = useState<Draft>(
    active
      ? {
          dimension: active.dimension ?? "",
          from: active.from_state,
          to: active.to_state,
          why: active.why ?? "",
          commitment: active.commitment ?? "",
        }
      : EMPTY
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [suggested, setSuggested] = useState(false);

  const set = (k: keyof Draft, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  async function call(body: Record<string, unknown>) {
    const res = await fetch("/api/transformation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }

  async function suggest() {
    setBusy("draft");
    setError("");
    try {
      const { ok, data } = await call({ action: "draft" });
      if (!ok) setError(data.error ?? "Could not suggest a focus. Try again.");
      else {
        setDraft(data.draft);
        setSuggested(true);
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setError("");
    try {
      const { ok, data } = await call({ action: "save", id: active?.id ?? "", ...draft });
      if (!ok) setError(data.error ?? "Could not save. Try again.");
      else {
        setEditing(false);
        router.refresh();
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function complete() {
    if (!active) return;
    if (!window.confirm("Mark this focus as complete? It stays in your history.")) return;
    setBusy("complete");
    setError("");
    try {
      const { ok, data } = await call({ action: "complete", id: active.id });
      if (!ok) setError(data.error ?? "Could not update. Try again.");
      else {
        setDraft(EMPTY);
        setEditing(true);
        router.refresh();
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  function startNew() {
    setDraft(EMPTY);
    setSuggested(false);
    setEditing(true);
  }

  return (
    <div>
      {active && !editing && (
        <section className="rounded-md border border-champagne p-6" aria-labelledby="current-focus">
          <p id="current-focus" className={label}>
            Your focus now{active.dimension ? ` · ${names[active.dimension] ?? active.dimension}` : ""}
          </p>
          <h2 className="mt-3 font-display text-2xl leading-snug text-midnight">{active.to_state}</h2>
          <p className="mt-3 text-sm leading-relaxed text-midnight/80">
            <span className="font-medium text-midnight">Where I am now:</span> {active.from_state}
          </p>
          {active.why && (
            <p className="mt-2 text-sm leading-relaxed text-midnight/80">
              <span className="font-medium text-midnight">Why it matters:</span> {active.why}
            </p>
          )}
          {active.commitment && (
            <p className="mt-2 text-sm leading-relaxed text-midnight/80">
              <span className="font-medium text-midnight">First commitment:</span> {active.commitment}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => setEditing(true)} className={outline}>
              Edit
            </button>
            <button type="button" onClick={complete} disabled={busy === "complete"} className={outline}>
              Mark as complete
            </button>
            <button type="button" onClick={startNew} className={outline}>
              Choose a different focus
            </button>
          </div>
        </section>
      )}

      {editing && (
        <section aria-labelledby="focus-form">
          <h2 id="focus-form" className="font-display text-2xl text-midnight">
            {active ? "Edit your focus" : "Choose your focus"}
          </h2>

          {hasMap && !active && (
            <div className="mt-4">
              <button type="button" onClick={suggest} disabled={busy === "draft"} className={outline}>
                {busy === "draft" ? "Reading your map..." : "Suggest one from my map"}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-mineral-deep">
                A suggestion to start from. Change anything that is not true for you.
              </p>
            </div>
          )}
          {suggested && (
            <p className="mt-4 text-sm text-midnight/80">Here is a draft. Edit it until it sounds like you.</p>
          )}

          <fieldset className="mt-6">
            <legend className="block text-sm font-medium text-midnight">Which dimension does this belong to?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {dimensions.map((d) => {
                const on = draft.dimension === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("dimension", on ? "" : d.key)}
                    className={`${buttonBase} border ${
                      on ? "border-midnight bg-midnight text-ivory" : "border-midnight/25 text-midnight hover:bg-tonal"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="f-from" className="block text-sm font-medium text-midnight">
                Where I am with this now
              </label>
              <textarea
                id="f-from"
                rows={2}
                value={draft.from}
                onChange={(e) => set("from", e.target.value)}
                placeholder="A pattern you notice, in your own words."
                className={`${textarea} mt-1`}
              />
            </div>
            <div>
              <label htmlFor="f-to" className="block text-sm font-medium text-midnight">
                What I want to move toward
              </label>
              <textarea
                id="f-to"
                rows={2}
                value={draft.to}
                onChange={(e) => set("to", e.target.value)}
                placeholder="Something realistic for the next few months."
                className={`${textarea} mt-1`}
              />
            </div>
            <div>
              <label htmlFor="f-why" className="block text-sm font-medium text-midnight">
                Why it matters to me <span className="font-normal text-mineral-deep">(optional)</span>
              </label>
              <textarea
                id="f-why"
                rows={2}
                value={draft.why}
                onChange={(e) => set("why", e.target.value)}
                className={`${textarea} mt-1`}
              />
            </div>
            <div>
              <label htmlFor="f-commit" className="block text-sm font-medium text-midnight">
                My first small commitment <span className="font-normal text-mineral-deep">(optional)</span>
              </label>
              <textarea
                id="f-commit"
                rows={2}
                value={draft.commitment}
                onChange={(e) => set("commitment", e.target.value)}
                className={`${textarea} mt-1`}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={save} disabled={busy === "save"} className={primary}>
              {busy === "save" ? "Saving..." : active ? "Save changes" : "Save my focus"}
            </button>
            {active && (
              <button type="button" onClick={() => setEditing(false)} className={outline}>
                Cancel
              </button>
            )}
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-6 text-sm text-red-700">
          {error}
        </p>
      )}

      {past.length > 0 && (
        <section className="mt-14 border-t border-champagne pt-10" aria-labelledby="past-focus">
          <h2 id="past-focus" className="font-display text-2xl text-midnight">
            Earlier focuses
          </h2>
          <ul className="mt-5 divide-y divide-midnight/10 border-y border-midnight/10">
            {past.map((p) => (
              <li key={p.id} className="py-4">
                <p className="text-sm text-midnight">{p.to_state}</p>
                <p className="mt-1 text-xs text-mineral-deep">
                  {p.dimension ? `${names[p.dimension] ?? p.dimension} · ` : ""}
                  {p.status === "completed" ? "Completed" : "Set aside"} ·{" "}
                  {new Date(p.completed_at ?? p.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
