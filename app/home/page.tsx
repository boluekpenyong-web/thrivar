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

const FEATURES = [
  { href: "/week", title: "Weekly Assessment", body: "Review your week and set the next one." },
  { href: "/coach", title: "Coach", body: "Think through a decision or a change." },
  { href: "/journal", title: "Journal", body: "Capture what you notice and discover." },
  { href: "/dashboard", title: "Pillars", body: "Your six dimensions and your full map." },
];

const STATUS_WORD: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Done",
};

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

  return (
    <main className="mx-auto max-w-[1040px] px-5 pb-20 pt-10 text-midnight sm:pt-14">
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[1.05fr_1fr] lg:items-start">
        <div>
          <h1 className="font-display text-3xl text-midnight sm:text-4xl">Welcome back</h1>
          <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />

          {/* The transformation, in three plain parts */}
          <div className="mt-8">
            <p className={label}>What we&rsquo;re changing</p>
            {focus ? (
              <div className="mt-2">
                <h2 className="font-display text-2xl leading-snug text-midnight">{focus.to_state}</h2>
                <p className="mt-2 text-sm leading-relaxed text-midnight/80">
                  <span className="font-medium text-midnight">From:</span> {focus.from_state}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  {focus.dimension && (
                    <span className="rounded-full border border-champagne px-3 py-0.5 text-xs text-mineral-deep">
                      {labelOf[focus.dimension] ?? focus.dimension}
                    </span>
                  )}
                  <Link href="/focus" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
                    Edit
                  </Link>
                </p>
              </div>
            ) : (
              <p className="mt-2 text-midnight/85">
                {hasMap ? "Nothing chosen yet. Your map shows where you are; a focus says what you will do about it." : "Start with your map."}
              </p>
            )}
          </div>

          <div className="mt-8 border-t border-champagne pt-6">
            <p className={label}>What we&rsquo;re doing now</p>
            {thisWeek.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {thisWeek.slice(0, 3).map((r, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-4 text-sm text-midnight/90">
                    <span>{String(r.title)}</span>
                    <span className="shrink-0 text-xs text-mineral-deep">{STATUS_WORD[String(r.status)] ?? ""}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-midnight/85">No steps for this week yet.</p>
            )}
          </div>

          <div className="mt-8 border-t border-champagne pt-6">
            <p className={label}>Where you are</p>
            <div className="mt-4">
              <StageTracker done={done} current={current} />
            </div>
            <p className="mt-5 text-sm leading-relaxed text-midnight/85">{nextMove.text}</p>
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
          <div>
            <p className={label}>Your six dimensions</p>
            <div className="mt-3">
              <TransformationVisual dimensions={dimensions} priorities={priorities} previous={previousScores} />
            </div>
            {hasMap && (
              <p className="mt-4 text-sm">
                <Link href="/dashboard" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
                  Read your full Transformation Map
                </Link>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-14">
        <IntelligenceCard />
      </div>

      <section className="mt-16 border-t border-champagne pt-10">
        <h2 className="font-display text-2xl text-midnight">Continue your work</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                className={`block h-full rounded-md border border-champagne p-5 transition-colors hover:border-midnight/50 hover:bg-tonal ${focusRing}`}
              >
                <span className="font-display text-lg text-midnight">{f.title}</span>
                <span className="mt-2 block text-sm leading-relaxed text-midnight/75">{f.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10">
        <Link href="/assessment" className="text-sm text-mineral-deep underline underline-offset-4 hover:text-midnight">
          Retake the assessment
        </Link>
      </p>
    </main>
  );
}
