import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PILLARS, type PillarKey, readTensions, isEarlierVersion, labelFor } from "@/lib/thrivar/model";
import Link from "next/link";
import { readDimension } from "@/lib/thrivar/reading";
import TransformationVisual from "@/components/TransformationVisual";

const label = "text-xs uppercase tracking-[0.14em] text-mineral-deep mb-2";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(2);

  const profile = profiles?.[0];
  const previousScores = (profiles?.[1]?.pillar_scores ?? null) as Record<string, number> | null;

  if (!profile) {
    redirect("/assessment");
  }

  const scores = (profile.pillar_scores ?? {}) as Record<PillarKey, number>;
  const states = (profile.pillar_states ?? {}) as Record<PillarKey, string>;

  // The saved map is read defensively, so an older or incomplete map never crashes the page.
  const raw = (profile.transformation_map ?? null) as Record<string, unknown> | null;
  const whereYouAre = str(raw?.whereYouAre);
  const vals = PILLARS.map((p) => scores[p.key]).filter((v): v is number => typeof v === "number");
  const flat = vals.length > 0 && Math.max(...vals) - Math.min(...vals) <= 5;
  const hasMap = whereYouAre !== "";
  const strongest = str(raw?.strongestFoundation);
  const strain = str(raw?.primaryStrain);
  const secondary = str(raw?.secondaryTension) || str(raw?.secondaryStrain);
  const focusObj = (raw?.cycleFocus && typeof raw.cycleFocus === "object" ? raw.cycleFocus : {}) as Record<
    string,
    unknown
  >;
  const focusStage = str(focusObj.stage);
  const focusWhy = str(focusObj.why);
  const strengths = strList(raw?.strengths);
  const nextSteps = strList(raw?.nextSteps);
  const priorities = (Array.isArray(raw?.priorities) ? (raw!.priorities as unknown[]) : [])
    .map((p) => {
      const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
      const key = str(o.dimension);
      return {
        key,
        name: labelFor(key),
        why: str(o.why),
      };
    })
    .filter((p) => p.key && p.why);

  const earlier = isEarlierVersion(profile.pillar_scores as Record<string, unknown> | null);
  const tensions = earlier ? [] : readTensions(scores as unknown as Record<string, number>);

  const visual = (
    <TransformationVisual
      dimensions={PILLARS.map((p) => ({
        key: p.key as string,
        label: p.label as string,
        score: typeof scores[p.key] === "number" ? scores[p.key] : 0,
        measured: typeof scores[p.key] === "number",
        state: states[p.key] ?? "",
        definition: p.definition,
        reading: typeof scores[p.key] === "number" ? readDimension(p.key, scores[p.key], (profile as { answers?: Record<string, number> | null }).answers) : "",
        question: p.question,
        belief: p.belief,
      }))}
      priorities={priorities.map((p) => ({ dimension: p.key, why: p.why }))}
      previous={previousScores}
    />
  );

  return (
    <main className="min-h-screen bg-ivory px-5 py-10">
      <div className="max-w-[640px] mx-auto">
        <h1 className="font-display text-4xl text-midnight">Your Transformation Map</h1>
        <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />
        <p className="mt-5 text-[15px] leading-relaxed text-midnight/80">
          Where you are right now, across six dimensions. Tap one to read about it, and the question it asks of you.
        </p>

        {earlier && (
          <div className="mt-6 rounded-md border border-champagne p-5">
            <p className="text-sm leading-relaxed text-midnight/85">
              THRIVAR now reads a sixth dimension, <span className="font-medium">Perspective</span>: how you interpret
              what happens, and how openly you test those interpretations. Your last assessment came before it, so it
              shows five dimensions. Retake the assessment to see all six.
            </p>
            <Link
              href="/assessment"
              className="mt-3 inline-block rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight"
            >
              Retake the assessment
            </Link>
          </div>
        )}

        <div className="mt-8 mb-12">{visual}</div>

        {tensions.length > 0 && (
          <section className="mb-12" aria-labelledby="tensions-h">
            <h2 id="tensions-h" className={label}>
              Tensions worth examining
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-midnight/80">
              A score is easy to argue with. A gap between two of them is harder to ignore. These are patterns in your
              answers right now, to check against your own life, not conclusions about you.
            </p>
            <ul className="mt-4 space-y-4">
              {tensions.map((t) => (
                <li key={t.a + t.b} className="rounded-md border border-champagne p-5">
                  <p className="font-display text-xl leading-snug text-midnight">{t.title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-midnight/85">{t.question}</p>
                  <Link
                    href="/coach"
                    className="mt-3 inline-block text-sm text-midnight underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight"
                  >
                    Work on this with your coach
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasMap && !flat && (
          <>
            <p className="mb-10 text-lg leading-relaxed text-midnight">{whereYouAre}</p>

            {(strongest || strain) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
                {strongest && (
                  <div className="rounded-md p-5 border border-champagne">
                    <p className="text-xs uppercase tracking-[0.14em] text-mineral-deep mb-1">Strongest foundation</p>
                    <p className="text-midnight font-medium">{strongest}</p>
                  </div>
                )}
                {strain && (
                  <div className="rounded-md p-5 border border-champagne">
                    <p className="text-xs uppercase tracking-[0.14em] text-mineral-deep mb-1">Primary strain</p>
                    <p className="text-midnight font-medium">{strain}</p>
                    {secondary && <p className="text-xs text-mineral-deep mt-1">Also: {secondary}</p>}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-md p-6 bg-midnight text-ivory mb-8">
              <p className="text-xs uppercase tracking-[0.14em] text-ivory/70 mb-2">Current Edge</p>
              {profile.primary_edge ? (
                <p className="font-display text-2xl mb-2">{profile.primary_edge}</p>
              ) : (
                <p className="font-display text-xl mb-2">Not enough evidence yet</p>
              )}
              {focusWhy && (
                <p className="text-sm text-ivory/85 leading-relaxed">
                  {focusStage ? `${capitalise(focusStage)}: ` : ""}
                  {focusWhy}
                </p>
              )}
            </div>

            {strengths.length > 0 && (
              <div className="mb-8">
                <p className={label}>Strengths to build on</p>
                <ul className="space-y-1.5">
                  {strengths.map((line, i) => (
                    <li key={i} className="text-midnight/85 text-sm">- {line}</li>
                  ))}
                </ul>
              </div>
            )}

            {priorities.length > 0 && (
              <div className="rounded-md p-6 bg-tonal border-l-2 border-champagne mb-8">
                <p className={label}>Where attention may help</p>
                <ul className="space-y-3">
                  {priorities.map((p) => (
                    <li key={p.key} className="text-sm text-midnight/85 leading-relaxed">
                      <span className="font-medium text-midnight">{p.name}:</span> {p.why}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {nextSteps.length > 0 && (
              <div className="rounded-md p-6 border border-midnight/40 mb-6">
                <p className="text-xs uppercase tracking-[0.14em] text-mineral-deep mb-2">Next steps for this week</p>
                <ul className="space-y-2">
                  {nextSteps.map((line, i) => (
                    <li key={i} className="text-base leading-relaxed text-midnight">{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {!hasMap && (
          <p className="text-sm text-midnight/80 mb-10 leading-relaxed">
            Your written map hasn&apos;t been created yet. You can generate it from Home.
          </p>
        )}

      </div>
    </main>
  );
}
