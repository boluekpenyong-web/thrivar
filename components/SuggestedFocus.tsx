"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Draft = { dimension: string; from: string; to: string; why: string; commitment: string };

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";
const KEY = "thrivar-focus-suggestion";

// THRIVAR reads her map and proposes one focus. She accepts it, or goes and writes her own.
export default function SuggestedFocus({ labelOf }: { labelOf: Record<string, string> }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed" | "saving">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const cached = window.sessionStorage.getItem(KEY);
        if (cached) {
          setDraft(JSON.parse(cached) as Draft);
          setState("ready");
          return;
        }
      } catch {
        // storage is optional
      }
      try {
        const res = await fetch("/api/transformation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "draft" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!live) return;
        if (res.ok && data.draft) {
          setDraft(data.draft as Draft);
          setState("ready");
          try {
            window.sessionStorage.setItem(KEY, JSON.stringify(data.draft));
          } catch {
            // ignore
          }
        } else {
          setError(data.error ?? "");
          setState("failed");
        }
      } catch {
        if (live) setState("failed");
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  async function accept() {
    if (!draft) return;
    setState("saving");
    setError("");
    try {
      const res = await fetch("/api/transformation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", ...draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        try {
          window.sessionStorage.removeItem(KEY);
        } catch {
          // ignore
        }
        router.refresh();
      } else {
        setError(data.error ?? "Could not save. Try again.");
        setState("ready");
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setState("ready");
    }
  }

  if (state === "loading") {
    return <p className="mt-3 text-[15px] text-mineral-deep">Reading your map to suggest where to start&hellip;</p>;
  }

  if (state === "failed" || !draft) {
    return (
      <div className="mt-3">
        <p className="text-[15px] leading-relaxed text-midnight/85">
          Choose the one thing you want to change. Your steps, assessments and coach will all work from it.
        </p>
        <Link
          href="/focus"
          className={`mt-4 inline-block rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum ${focusRing}`}
        >
          Choose your focus
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-3">
      <p className="text-xs text-mineral-deep">
        Suggested from your map{draft.dimension ? ` · ${labelOf[draft.dimension] ?? draft.dimension}` : ""}
      </p>
      <h2 className="mt-2 font-display text-2xl leading-snug text-midnight sm:text-[28px]">{draft.to}</h2>
      <p className="mt-3 text-sm leading-relaxed text-midnight/75">From: {draft.from}</p>
      {draft.commitment && (
        <p className="mt-1 text-sm leading-relaxed text-midnight/75">First step: {draft.commitment}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          onClick={accept}
          disabled={state === "saving"}
          className={`rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum disabled:bg-mineral disabled:text-ivory ${focusRing}`}
        >
          {state === "saving" ? "Saving…" : "Make this my focus"}
        </button>
        <Link href="/focus" className={`text-sm text-midnight underline underline-offset-4 ${focusRing}`}>
          Edit or write my own
        </Link>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
