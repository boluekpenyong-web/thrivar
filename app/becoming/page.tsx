import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PILLARS, isEarlierVersion } from "@/lib/thrivar/model";
import { assessmentIsDone } from "@/lib/thrivar/stages";
import { buildNotices } from "@/lib/thrivar/becoming";
import InsightsClient, { type Insight } from "@/components/InsightsClient";

const label = "text-xs uppercase tracking-[0.14em] text-mineral-deep";
const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight";

function fmt(iso: unknown) {
  const d = new Date(String(iso ?? ""));
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default async function BecomingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const labelOf: Record<string, string> = { ...Object.fromEntries(PILLARS.map((p) => [p.key as string, p.label as string])), direction: "Direction" };

  const { data: profileRows } = await supabase
    .from("profiles")
    .select("id, completed_at, pillar_scores")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: true })
    .limit(20);
  const assessments = (profileRows ?? [])
    .filter((r) => r.pillar_scores && typeof r.pillar_scores === "object")
    .map((r) => ({ when: String(r.completed_at ?? ""), scores: r.pillar_scores as Record<string, number> }));

  const { data: focusRows } = await supabase
    .from("transformations")
    .select("id, dimension, from_state, to_state, status, created_at, completed_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const focuses = focusRows ?? [];

  const { data: stepRows } = await supabase
    .from("weekly_assignments")
    .select("week_number, status")
    .eq("user_id", user.id)
    .limit(400);
  const doneSteps = (stepRows ?? []).filter((r) => r.status === "completed");
  const weeksWithSteps = new Set(doneSteps.map((r) => r.week_number)).size;

  const { data: reviewRows } = await supabase
    .from("weekly_reviews")
    .select("week_number, answers")
    .eq("user_id", user.id)
    .limit(100);
  const weeksReviewed = new Set((reviewRows ?? []).filter((r) => assessmentIsDone(r.answers)).map((r) => r.week_number));

  const now = Date.now();
  const day = 86400000;
  const { data: journalRows } = await supabase
    .from("journal_entries")
    .select("created_at")
    .eq("user_id", user.id)
    .gte("created_at", new Date(now - 60 * day).toISOString())
    .limit(500);
  const journalLast30 = (journalRows ?? []).filter((r) => now - new Date(String(r.created_at)).getTime() <= 30 * day).length;
  const journalPrev30 = (journalRows ?? []).length - journalLast30;

  const { data: insightRows } = await supabase
    .from("insights")
    .select("id, body, source, dimension, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const notices = buildNotices({
    assessments,
    focuses,
    stepsCompleted: doneSteps.length,
    weeksWithSteps,
    weeklyAssessmentsDone: weeksReviewed.size,
    journalLast30,
    journalPrev30,
    labelOf,
  });

  const first = assessments[0];
  const latest = assessments.length > 1 ? assessments[assessments.length - 1] : null;
  const pastFocuses = focuses.filter((f) => f.status !== "active");
  const activeFocus = focuses.find((f) => f.status === "active");

  return (
    <main className="mx-auto max-w-[640px] px-5 pb-16 pt-10 text-midnight">
      <h1 className="font-display text-3xl text-midnight sm:text-4xl">Transformation Log</h1>
      <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />
      <p className="mt-5 leading-relaxed text-midnight/85">
        A running record of your change: what you have done, what has shifted since you started, and what you chose to keep.
      </p>

      <section className="mt-10" aria-labelledby="notice-h">
        <h2 id="notice-h" className={label}>
          What your record shows
        </h2>
        {notices.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-midnight/75">
            This fills in as you work. After your first week of steps, a journal entry or a second assessment, you will
            see simple observations here, drawn only from what you have done.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {notices.map((n, i) => (
              <li key={i} className="border-l-2 border-champagne pl-4 text-[15px] leading-relaxed text-midnight">
                {n.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12 border-t border-champagne pt-8" aria-labelledby="map-h">
        <h2 id="map-h" className={label}>
          Your map over time
        </h2>
        {!first ? (
          <p className="mt-3 text-sm text-midnight/75">Complete the assessment to start your record.</p>
        ) : !latest ? (
          <p className="mt-3 text-sm leading-relaxed text-midnight/75">
            Your first assessment is from {fmt(first.when)}. Retake it in a month or so, and the two will sit side by
            side here. Your answers can move, and that is the point.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Your answers by dimension, first assessment and latest</caption>
              <thead>
                <tr className="text-left text-xs text-mineral-deep">
                  <th scope="col" className="py-2 pr-4 font-normal">
                    Dimension
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {fmt(first.when)}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {fmt(latest.when)}
                  </th>
                  <th scope="col" className="py-2 font-normal">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody>
                {PILLARS.map((p) => {
                  const a = first.scores[p.key];
                  const b = latest.scores[p.key];
                  const ok = typeof a === "number" && typeof b === "number";
                  const d = ok ? Math.round(b - a) : 0;
                  return (
                    <tr key={p.key} className="border-t border-midnight/10">
                      <th scope="row" className="py-2 pr-4 text-left font-normal text-midnight">
                        {p.label}
                      </th>
                      <td className="py-2 pr-4 text-midnight/80">{ok ? Math.round(a) : "–"}</td>
                      <td className="py-2 pr-4 text-midnight/80">{ok ? Math.round(b) : "–"}</td>
                      <td className="py-2 text-midnight/80">{!ok ? "–" : d === 0 ? "No change" : d > 0 ? `Up ${d}` : `Down ${Math.abs(d)}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs leading-relaxed text-mineral-deep">
              These come from how you answered on each day. They show where you were then and now, not who you are.
              {isEarlierVersion(first.scores)
                ? " Your first assessment used the earlier questions, which were sharpened in December 2026 and added Perspective, so compare the older numbers loosely."
                : ""}
            </p>
          </div>
        )}
        <p className="mt-4 text-sm">
          <Link href="/dashboard" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
            Read your Transformation Map
          </Link>
        </p>
      </section>

      <section className="mt-12 border-t border-champagne pt-8" aria-labelledby="focus-h">
        <h2 id="focus-h" className={label}>
          What you have been changing
        </h2>
        {activeFocus && (
          <div className="mt-3">
            <p className="text-xs text-mineral-deep">Now</p>
            <p className="font-display text-xl leading-snug text-midnight">{activeFocus.to_state}</p>
            <p className="mt-1 text-sm text-midnight/75">From: {activeFocus.from_state}</p>
          </div>
        )}
        {pastFocuses.length > 0 && (
          <ul className="mt-4 space-y-3">
            {pastFocuses.map((f) => (
              <li key={f.id} className="border-l-2 border-champagne pl-4">
                <p className="text-[15px] leading-relaxed text-midnight">{f.to_state}</p>
                <p className="text-xs text-mineral-deep">
                  {f.status === "completed" ? `Completed ${fmt(f.completed_at)}` : `Set aside · started ${fmt(f.created_at)}`}
                  {f.dimension ? ` · ${labelOf[f.dimension] ?? f.dimension}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        {!activeFocus && pastFocuses.length === 0 && (
          <p className="mt-3 text-sm leading-relaxed text-midnight/75">
            Nothing chosen yet.{" "}
            <Link href="/focus" className={`text-midnight underline underline-offset-4 ${focusRing}`}>
              Choose your focus
            </Link>
          </p>
        )}
      </section>

      <section className="mt-12 border-t border-champagne pt-8" aria-labelledby="keep-h">
        <h2 id="keep-h" className={label}>
          What you chose to keep
        </h2>
        <div className="mt-4">
          <InsightsClient initial={(insightRows ?? []) as Insight[]} />
        </div>
      </section>
    </main>
  );
}
