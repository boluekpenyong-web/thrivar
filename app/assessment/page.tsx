"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PILLARS, computeProfile } from "@/lib/thrivar/model";

interface QuestionRef {
  pillarKey: string;
  pillarLabel: string;
  pillarQuestion: string;
  qIndex: number;
  text: string;
}

export default function AssessmentPage() {
  const router = useRouter();
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [val, setVal] = useState(5);
  const [saving, setSaving] = useState(false);
  const [generatingMap, setGeneratingMap] = useState(false);
  const [error, setError] = useState("");

  const allQuestions: QuestionRef[] = useMemo(() => {
    const out: QuestionRef[] = [];
    PILLARS.forEach((p) => {
      p.q.forEach((text, i) => {
        out.push({ pillarKey: p.key, pillarLabel: p.label, pillarQuestion: p.question, qIndex: i, text });
      });
    });
    return out;
  }, []);

  const current = allQuestions[qIndex];
  const pct = (qIndex / allQuestions.length) * 100;

  async function handleContinue() {
    const updated = { ...answers, [`${current.pillarKey}_${current.qIndex}`]: val };
    setAnswers(updated);

    if (qIndex + 1 < allQuestions.length) {
      setQIndex(qIndex + 1);
      setVal(5);
      return;
    }

    setSaving(true);
    setError("");
    const computed = computeProfile(updated);
    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("You need to be logged in to save your results.");
      setSaving(false);
      return;
    }

    const row = {
      user_id: user.id,
      pillar_scores: computed.pillarScores,
      pillar_states: computed.pillarStates,
      primary_edge: computed.primaryEdge,
      secondary_tension: computed.secondaryTension,
    };
    // Save the individual answers too, so the Map can read each layer of Identity.
    // If the `answers` column has not been added yet (supabase/answers.sql), save without it so nothing breaks.
    let { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert({ ...row, answers: updated })
      .select("id")
      .single();
    if (insertError) {
      const retry = await supabase.from("profiles").insert(row).select("id").single();
      inserted = retry.data;
      insertError = retry.error;
    }

    setSaving(false);

    if (insertError || !inserted) {
      setError(insertError?.message || "Something went wrong saving your results.");
      return;
    }

    // Generate the Transformation Map narrative before landing on Home,
    // so it's ready the first time they see it. If this fails for any
    // reason, we still let them through - Home has a "Generate my map"
    // button as a fallback.
    setGeneratingMap(true);
    try {
      await fetch("/api/generate-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: inserted.id }),
      });
    } catch {
      // Non-fatal.
    }
    setGeneratingMap(false);

    router.push("/home");
    router.refresh();
  }

  function handleBack() {
    if (qIndex === 0) return;
    setQIndex(qIndex - 1);
    setVal(5);
  }

  if (generatingMap) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-cream px-6 text-center">
        <div>
          <p className="font-display text-2xl text-cobalt mb-2">Reading your landscape...</p>
          <p className="text-sm text-mineral-deep">This takes a few seconds.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col bg-cream">
      <div className="h-1 bg-sandSoft">
        <div className="h-1 bg-electric transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      <div className="px-7 pt-5">
        <Link href="/home" className="text-sm text-mineral-deep">
          ← Back to Home
        </Link>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-7">
        <div className="max-w-lg w-full">
          <p className="text-sm mb-1 text-cobalt">{current.pillarLabel}</p>
          <p className="text-sm mb-2 text-mineral-deep">
            Question {qIndex + 1} of {allQuestions.length}
          </p>
          <p className="text-sm mb-9 italic text-mineral-deep">{current.pillarQuestion}</p>

          <h2 className="font-display text-3xl mb-12 leading-snug text-ink">{current.text}</h2>

          <div className="mb-3 flex justify-between text-sm text-mineral-deep">
            <span>Not true of me</span>
            <span>Very true of me</span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={val}
            onChange={(e) => setVal(Number(e.target.value))}
            className="w-full h-2 accent-cobalt"
          />

          {error && <p className="text-sm text-red-600 mt-4">{error}</p>}

          <div className="flex justify-between items-center mt-10">
            <button onClick={handleBack} disabled={qIndex === 0 || saving} className="text-sm text-mineral-deep disabled:opacity-0">
              Back
            </button>
            <button
              onClick={handleContinue}
              disabled={saving}
              className="px-7 py-3 rounded-md bg-midnight text-cream text-sm disabled:opacity-60"
            >
              {saving ? "Saving..." : qIndex + 1 === allQuestions.length ? "See my results" : "Continue"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
