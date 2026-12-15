import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PILLARS } from "@/lib/thrivar/model";
import { stageStatus, assessmentIsDone } from "@/lib/thrivar/stages";
import GenerateMapButton from "@/components/GenerateMapButton";
import TransformationVisual from "@/components/TransformationVisual";
import IntelligenceCard from "@/components/IntelligenceCard";
import StageTracker from "@/components/StageTracker";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";
const primaryButton = `inline-block rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum ${focusRing}`;
const label = "text-xs uppercase tracking-[0.14em] text-mineral-deep";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export default async function HomePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  // Newest assessment drives the page; the one before it is the dashed outline on the radar.
  const { data: rows } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(2);

  const profile = rows?.[0] ?? null;
  const previousProfile = rows?.[1] ?? null;
  if (!profile) redirect("/assessment");

  const scores = (profile.pillar_scores ?? null) as Record<string, number> | null;
  const states = (profile.pillar_states ?? null) as Record<string, string> | null;
  const previousScores = (previousProfile?.pillar_scores ?? null) as Record<string, number> | null;
  const map = (profile.transformation_map ?? null) as Record<string, unknown> | null;
  const hasMap = str(map?.whereYouAre) !== "";

  const priorities = (Array.isArray(map?.priorities) ? (map!.priorities as unknown[]) : [])
    .map((p) => {
      const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
      return { dimension: str(o.dimension), why: str(o.why) };
    })
    .filter((p) => p.dimension && p.why);

  const dimensions = scores
    ? PILLARS.map((p) => ({
        key: p.key as string,
        label: p.label as string,
        score: typeof scores[p.key] === "number" ? scores[p.key] : 0,
        state: states?.[p.key] ?? "",
      }))
    : [];
  const labelOf = Object.fromEntries(PILLARS.map((p) => [p.key as string, p.label as string]));

  // What she is changing. If these tables are missing, Home still works.
  const { data: focusRows } = await supabase
    .from("transformations")
    .select("id, dimension, from_state, to_state, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1);
  const focus = focusRows?.[0] ?? null;

  // What she is doing now
  const { data: weekRows } = await supabase
    .from("weekly_assignments")
    .select("week_number, title, status")
    .eq("user_id", user.id)
    .order("week_number", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(8);
  const latestWeek = weekRows?.[0]?.week_number ?? null;
  const thisWeek = (weekRows ?? []).filter((r) => r.week_number === latestWeek);

  let assessmentDone = false;
  if (latestWeek !== null) {
    const { data: rev } = await supabase
      .from("weekly_reviews")
      .select("answers")
      .eq("user_id", user.id)
      .eq("week_number", latestWeek)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    assessmentDone = assessmentIsDone(rev?.answers);
  }

  // Reflection: journal entries and coach conversations
  const { count: journalCount } = await supabase
    .from("journal_entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  const { count: coachCount } = await supabase
    .from("coach_conversations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  const { done, current } = stageStatus({
    hasMap,
    reflections: (journalCount ?? 0) + (coachCount ?? 0),
    hasFocus: !!focus,
    completedSteps: thisWeek.filter((r) => r.status === "completed").length,
    assessmentDone,
  });

  // One clear next move, from where she actually is
  let nextMove: { text: string; href?: string; cta?: string; map?: boolean; second?: { href: string; cta: string } };
  if (current === 0) {
    nextMove = { text: "Turn your assessment into a Transformation Map.", map: true };
  } else if (current === 1) {
    nextMove = {
      text: "Spend a few minutes with what your map shows before you decide what to change.",
      href: "/journal",
      cta: "Write in your journal",
      second: { href: "/coach", cta: "Talk it through with your coach" },
    };
  } else if (current === 2) {
    nextMove = {
      text: "Pick the one thing you want to change. Your steps, assessments and coach will work from it.",
      href: "/focus",
      cta: "Choose your focus",
    };
  } else if (current === 3) {
    nextMove = {
      text: thisWeek.length === 0 ? "Turn your focus into a few small steps for this week." : "Take this week’s steps, one at a time.",
      href: "/week",
      cta: thisWeek.length === 0 ? "Plan my week" : "Open this week’s steps",
    };
  } else if (current === 4) {
    nextMove = {
      text: "Look back on the week in your own words, and set the next one.",
      href: "/week",
      cta: "Complete your Weekly Assessment",
    };
  } else {
    nextMove = {
      text: "This week is complete. Start the next week, or choose a new focus.",
      href: "/week",
      cta: "Start the next week",
      second: { href: "/focus", cta: "Review my focus" },
    };
  }

  // With no focus chosen yet, still say what the map suggests starting with, so this is never empty.
  let suggestion: { label: string; why: string } | null = null;
  if (!focus && hasMap) {
    if (priorities.length > 0) {
      suggestion = { label: labelOf[priorities[0].dimension] ?? priorities[0].dimension, why: priorities[0].why };
    } else if (dimensions.length > 0) {
      const sorted = [...dimensions].sort((a, b) => a.score - b.score);
      if (sorted[0].score !== sorted[sorted.length - 1].score) {
        suggestion = { label: sorted[0].label, why: "This is where your answers were lowest, so it is a natural place to begin." };
      }
    }
  }

  const stepsDone = thisWeek.filter((r) => r.status === "completed").length;

  return (
    <main className="mx-auto max-w-[960px] px-5 pb-16 pt-10 text-midnight sm:pt-14">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <h1 className="font-display text-3xl text-midnight sm:text-4xl">Welcome back</h1>
          <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />

          <div className="mt-8 rounded-md border border-champagne p-6">
            <p className={label}>What we&rsquo;re changing</p>
            {focus ? (
              <>
                <h2 className="mt-3 font-display text-2xl leading-snug text-midnight sm:text-[28px]">{focus.to_state}</h2>
                <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-champagne pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-mineral-deep">Area</dt>
                    <dd className="mt-1 text-midnight">{focus.dimension ? labelOf[focus.dimension] ?? focus.dimension : "Not set"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-mineral-deep">This week</dt>
                    <dd className="mt-1 text-midnight">{thisWeek.length > 0 ? `${stepsDone} of ${thisWeek.length} steps` : "No steps yet"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-mineral-deep">Stage</dt>
                    <dd className="mt-1 text-midnight">{current > 4 ? "Integrate" : ["Understand", "Make sense", "Choose", "Act", "Integrate"][current]}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-sm text-midnight/75">
                  From: {focus.from_state}{" · "}
                  <Link href="/focus" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
                    Edit
                  </Link>
                </p>
              </>
            ) : (
              <p className="mt-3 text-[15px] leading-relaxed text-midnight/85">
                {hasMap
                  ? "You have not chosen what to change yet. One clear focus is what turns your map into a plan."
                  : "Start with your map. It shows where you are, and from there you choose what to change."}
              </p>
            )}
          </div>

          <div className="mt-8">
            <p className={label}>Your next step</p>
            <p className="mt-2 text-[15px] leading-relaxed text-midnight/85">{nextMove.text}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              {nextMove.map ? (
                <GenerateMapButton profileId={profile.id} />
              ) : (
                <Link href={nextMove.href!} className={primaryButton}>
                  {nextMove.cta}
                </Link>
              )}
              {nextMove.second && (
                <Link
                  href={nextMove.second.href}
                  className={`text-sm text-midnight underline underline-offset-4 ${focusRing}`}
                >
                  {nextMove.second.cta}
                </Link>
              )}
            </div>
          </div>
        </div>

        {dimensions.length > 0 && (
          <div className="mx-auto w-full max-w-[360px]">
            <TransformationVisual dimensions={dimensions} priorities={priorities} previous={previousScores} compact />
            <p className="mt-2 text-center text-sm">
              <Link href="/dashboard" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
                See your map and pillars
              </Link>
            </p>
          </div>
        )}
      </div>

      <div className="mt-12 border-t border-champagne pt-6">
        <StageTracker done={done} current={current} />
      </div>

      <div className="mt-10 [&_section]:p-6 sm:[&_section]:p-7 [&_p]:text-lg sm:[&_p]:text-xl">
        <IntelligenceCard />
      </div>

      <p className="mt-8 text-sm text-mineral-deep">
        <Link href="/assessment" className="underline underline-offset-4 hover:text-midnight">
          Retake the assessment
        </Link>
      </p>
    </main>
  );
}
