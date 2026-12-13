import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PILLARS } from "@/lib/thrivar/model";
import FocusClient, { type Focus } from "@/components/FocusClient";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export default async function FocusPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!profile) redirect("/assessment");

  const map = (profile.transformation_map ?? null) as Record<string, unknown> | null;
  const hasMap = str(map?.whereYouAre) !== "";
  const dimensions = PILLARS.map((p) => ({ key: p.key as string, label: p.label as string }));

  const { data: rows } = await supabase
    .from("transformations")
    .select("id, dimension, from_state, to_state, why, commitment, status, created_at, completed_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const all = (rows ?? []) as Focus[];
  const active = all.find((r) => r.status === "active") ?? null;
  const past = all.filter((r) => r.status !== "active");

  return (
    <main className="mx-auto max-w-[640px] px-5 pb-20 pt-10 text-midnight sm:pt-14">
      <h1 className="font-display text-3xl text-midnight sm:text-4xl">What we&rsquo;re changing</h1>
      <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />
      <p className="mt-6 leading-relaxed text-midnight/80">
        Choose one thing to change. Your weekly steps, your assessments and your coach will work from it. It is a
        direction you choose, not a description of who you are, and you can change it whenever you need to.
      </p>

      {!hasMap && !active ? (
        <p className="mt-8 text-sm leading-relaxed text-midnight/80">
          Your focus is chosen from your map.{" "}
          <Link href="/home" className="text-midnight underline underline-offset-4">
            Generate it on Home
          </Link>
          , then come back.
        </p>
      ) : (
        <div className="mt-10">
          <FocusClient hasMap={hasMap} dimensions={dimensions} active={active} past={past} />
        </div>
      )}

      <p className="mt-14 text-sm">
        <Link href="/home" className="text-midnight underline underline-offset-4">
          Back to Home
        </Link>
      </p>
    </main>
  );
}
