"use client";

import { useState } from "react";
import Link from "next/link";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";

export default function AccountClient({ email }: { email: string }) {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { accountRemoved: boolean }>(null);

  async function del() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDone({ accountRemoved: !!data.accountRemoved });
      else setError(data.error ?? "Could not delete. Try again.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className="mt-10 border-t border-champagne pt-8">
        <h2 className="font-display text-2xl text-midnight">Your data has been deleted</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-midnight/85">
          Everything you saved in THRIVAR has been removed, and you have been signed out.
          {done.accountRemoved
            ? " Your account has been removed too."
            : " Your sign-in email may remain until we finish removing it. Contact us if you want it removed right away."}
        </p>
        <Link href="/" className={`mt-5 inline-block text-sm underline underline-offset-4 ${focusRing}`}>
          Back to the start
        </Link>
      </section>
    );
  }

  return (
    <>
      <section className="mt-10 border-t border-champagne pt-8">
        <h2 className="text-xs uppercase tracking-[0.14em] text-mineral-deep">Your data</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-midnight/85">
          Download everything THRIVAR holds about you as one file: your assessments, map, focus, steps, journal,
          coach conversations and kept insights.
        </p>
        <a
          href="/api/account/export"
          className={`mt-4 inline-block rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum ${focusRing}`}
        >
          Download my data
        </a>
      </section>

      <section className="mt-10 border-t border-champagne pt-8">
        <h2 className="text-xs uppercase tracking-[0.14em] text-mineral-deep">Delete my account</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-midnight/85">
          This permanently removes everything you saved in THRIVAR. It cannot be undone. Download your data first if
          you want to keep a copy.
        </p>
        <label htmlFor="confirm" className="mt-4 block text-sm text-midnight/80">
          Type DELETE to confirm
        </label>
        <input
          id="confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          className="mt-1 w-full max-w-[240px] rounded-md border border-midnight/30 bg-white px-3 py-2 text-base text-midnight focus:border-midnight focus:outline-none focus:ring-1 focus:ring-midnight"
        />
        <div>
          <button
            type="button"
            onClick={del}
            disabled={busy || confirm !== "DELETE"}
            className={`mt-4 rounded-md border border-midnight px-5 py-2.5 text-sm text-midnight transition-colors hover:bg-midnight hover:text-ivory disabled:border-mineral disabled:bg-mineral disabled:text-ivory ${focusRing}`}
          >
            {busy ? "Deleting…" : "Delete my account"}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      <p className="mt-12 text-sm text-mineral-deep">
        Signed in as {email}
        {" · "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-midnight">
          Privacy Policy
        </Link>
        {" · "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-midnight">
          Terms of Use
        </Link>
      </p>
    </>
  );
}
