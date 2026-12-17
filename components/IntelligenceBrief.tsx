"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Brief = { noticed: { text: string; evidence: string }[]; adjustment: string; question: string };

const label = "text-xs uppercase tracking-[0.14em] text-mineral-deep";
const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";

// Generated once a day and kept for the session. Reads her record; never her journal text.
export default function IntelligenceBrief() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [limitMsg, setLimitMsg] = useState("");

  async function load(force: boolean) {
    const key = `thrivar-brief-${new Date().toISOString().slice(0, 10)}`;
    if (!force) {
      try {
        const cached = window.sessionStorage.getItem(key);
        if (cached) {
          setBrief(JSON.parse(cached) as Brief);
          setState("ready");
          return;
        }
      } catch {
        // storage is optional
      }
    }
    setState("loading");
    try {
      const res = await fetch("/api/intelligence", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.brief) {
        setBrief(data.brief as Brief);
        setState("ready");
        try {
          window.sessionStorage.setItem(key, JSON.stringify(data.brief));
        } catch {
          // ignore
        }
      } else {
        setLimitMsg(data.limit ? String(data.error ?? "") : "");
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  }

  useEffect(() => {
    load(false);
  }, []);

  return (
    <section className="mt-10 border-t border-champagne pt-8" aria-labelledby="notice-h">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="notice-h" className={label}>
          What THRIVAR notices
        </h2>
        {state === "ready" && (
          <button
            type="button"
            onClick={() => load(true)}
            className={`text-xs text-mineral-deep underline underline-offset-4 hover:text-midnight ${focusRing}`}
          >
            Refresh
          </button>
        )}
      </div>

      {state === "loading" && <p className="mt-3 text-[15px] text-mineral-deep">Reading across your work&hellip;</p>}

      {state === "failed" && limitMsg && (
        <p className="mt-3 text-sm leading-relaxed text-midnight/75">
          {limitMsg}{" "}
          <Link href="/account" className={`underline underline-offset-4 ${focusRing}`}>
            Account
          </Link>
        </p>
      )}

      {state === "failed" && !limitMsg && (
        <p className="mt-3 text-sm text-midnight/75">
          Could not read your record just now.{" "}
          <button type="button" onClick={() => load(true)} className={`underline underline-offset-4 ${focusRing}`}>
            Try again
          </button>
        </p>
      )}

      {state === "ready" && brief && (
        <div className="mt-4 space-y-6">
          {brief.noticed.length > 0 && (
            <ul className="space-y-4">
              {brief.noticed.map((n, i) => (
                <li key={i} className="border-l-2 border-champagne pl-4">
                  <p className="text-[15px] leading-relaxed text-midnight">{n.text}</p>
                  {n.evidence && <p className="mt-1 text-xs text-mineral-deep">Based on: {n.evidence}</p>}
                </li>
              ))}
            </ul>
          )}
          {brief.adjustment && (
            <div>
              <p className="text-xs text-mineral-deep">Try this next</p>
              <p className="mt-1 text-[15px] leading-relaxed text-midnight">{brief.adjustment}</p>
            </div>
          )}
          {brief.question && (
            <div>
              <p className="text-xs text-mineral-deep">Ask yourself</p>
              <p className="mt-1 font-display text-xl leading-snug text-midnight">{brief.question}</p>
              <Link href="/coach" className={`mt-2 inline-block text-sm underline underline-offset-4 ${focusRing}`}>
                Talk it through with your coach
              </Link>
            </div>
          )}
          <p className="text-xs leading-relaxed text-mineral-deep">
            Built from your map, focus, steps, Weekly Assessments and what you chose to keep. Your journal entries are
            never read.
          </p>
        </div>
      )}
    </section>
  );
}
