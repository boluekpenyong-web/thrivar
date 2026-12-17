import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PILLARS, labelFor, readTensions, isEarlierVersion } from "@/lib/thrivar/model";
import { stageStatus, assessmentIsDone } from "@/lib/thrivar/stages";
import GenerateMapButton from "@/components/GenerateMapButton";
import SuggestedFocus from "@/components/SuggestedFocus";
import IntelligenceBrief from "@/components/IntelligenceBrief";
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
  if (!profile) redirect("/assessment");

  const map = (profile.transformation_map ?? null) as Record<string, unknown> | null;
  const hasMap = str(map?.whereYouAre) !== "";

  const labelOf: Record<string, string> = { ...Object.fromEntries(PILLARS.map((p) => [p.key as string, p.label as string])), direction: labelFor("direction") };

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

  // Has she kept an insight? (Table may not exist yet; Home still works.)
  let hasInsight = false;
  {
    const { count } = await supabase
      .from("insights")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    hasInsight = (count ?? 0) > 0;
  }

  const { done, current } = stageStatus({
    hasMap,
    hasInsight,
    hasFocus: !!focus,
    completedSteps: thisWeek.filter((r) => r.status === "completed").length,
    assessmentDone,
  });

  // One clear next move, from where she actually is
  let nextMove: { text: string; href?: string; cta?: string; map?: boolean; second?: { href: string; cta: string } };
  if (current === 0) {
    nextMove = { text: "Turn your assessment into a Transformation Map. It shows where you are right now.", map: true };
  } else if (current === 1) {
    nextMove = {
      text: "Before you choose, test one belief against the evidence. Your coach will push on it with care.",
      href: "/coach",
      cta: "Challenge a belief",
      second: { href: "/focus", cta: "Skip to choosing my focus" },
    };
  } else if (current === 2) {
    nextMove = {
      text: "Choose the one thing to change. Your steps, assessments and coach will work from it.",
      href: "/focus",
      cta: "Choose your focus",
      second: { href: "/dashboard", cta: "Read my map first" },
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

  const stepsDone = thisWeek.filter((r) => r.status === "completed").length;

  const stageName = ["Examine", "Challenge", "Choose", "Act", "Integrate"][Math.min(current, 4)];

  return (
    <main className="mx-auto max-w-[760px] px-5 pb-16 pt-10 text-midnight sm:pt-14">
      <h1 className="font-display text-4xl text-midnight sm:text-5xl">Welcome back</h1>
      <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />

      <div className="mt-8">
        <StageTracker done={done} current={current} />
      </div>

      <section className="mt-8 rounded-md border border-champagne p-6 sm:p-8" aria-labelledby="changing-h">
        <h2 id="changing-h" className={label}>
          What we&rsquo;re changing
        </h2>
        {focus ? (
          <>
            <p className="mt-3 font-display text-3xl leading-snug text-midnight sm:text-[34px]">{focus.to_state}</p>
            <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-champagne pt-5 text-sm">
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
                <dd className="mt-1 text-midnight">{stageName}</dd>
              </div>
            </dl>
            <p className="mt-5 text-sm text-midnight/75">
              From: {focus.from_state}
              {" · "}
              <Link href="/focus" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
                Edit
              </Link>
            </p>
          </>
        ) : hasMap ? (
          <SuggestedFocus labelOf={labelOf} />
        ) : (
          <p className="mt-3 text-[15px] leading-relaxed text-midnight/85">
            Start with your map. It shows where you are, and from there you choose what to change.
          </p>
        )}
      </section>

      {hasMap && !focus && (() => {
        const scores = (profile.pillar_scores ?? {}) as Record<string, number>;
        const earlierVersion = isEarlierVersion(scores);
        const tension = earlierVersion ? null : readTensions(scores)[0];
        const lowest = PILLARS.filter((p) => typeof scores[p.key] === "number").sort((a, b) => scores[a.key] - scores[b.key])[0];
        const prompt = tension
          ? { title: tension.title, body: tension.question }
          : lowest
            ? { title: `A belief worth testing in ${lowest.label}`, body: `“${lowest.belief}” Is it true, or only familiar?` }
            : null;
        return prompt ? (
          <section className="mt-8 rounded-md border border-champagne p-6" aria-labelledby="challenge-h">
            <h2 id="challenge-h" className={label}>
              Worth challenging
            </h2>
            <p className="mt-3 font-display text-2xl leading-snug text-midnight">{prompt.title}</p>
            <p className="mt-2 text-[15px] leading-relaxed text-midnight/85">{prompt.body}</p>
          </section>
        ) : null;
      })()}

      {(focus || !hasMap || current === 1) && (
        <section className="mt-8" aria-labelledby="next-h">
          <h2 id="next-h" className={label}>
            Your next step
          </h2>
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
              <Link href={nextMove.second.href} className={`text-sm text-midnight underline underline-offset-4 ${focusRing}`}>
                {nextMove.second.cta}
              </Link>
            )}
          </div>
        </section>
      )}

      {focus && <IntelligenceBrief />}

      <div className="mt-12 [&_section]:p-6 sm:[&_section]:p-7">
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
