import type { createClient } from "@/lib/supabase/server";

// How much of THRIVAR is free, and how much a member gets.
// Change the numbers here and nothing else needs to change.
// Free limits are for the lifetime of the account. Member limits reset each calendar month.
export type Kind = "map" | "draft" | "week_plan" | "coach" | "brief";

export const FREE_LIMITS: Record<Kind, number> = {
  map: 2, // Transformation Maps written by the AI
  draft: 3, // suggested focuses
  week_plan: 1, // weekly plans (steps for a week)
  coach: 10, // coach messages
  brief: 2, // "What THRIVAR notices" briefs
};

export const MEMBER_LIMITS: Record<Kind, number> = {
  map: 3,
  draft: 10,
  week_plan: 5,
  coach: 300,
  brief: 30,
};

export const KIND_LABEL: Record<Kind, string> = {
  map: "Transformation Maps",
  draft: "suggested focuses",
  week_plan: "weekly plans",
  coach: "coach messages",
  brief: "briefs",
};

type Db = ReturnType<typeof createClient>;
export type Plan = "free" | "member";

// A member is a person with an unexpired row in `entitlements`. Only the owner can add one, in Supabase.
export async function getPlan(db: Db, userId: string): Promise<Plan> {
  const { data, error } = await db
    .from("entitlements")
    .select("plan, expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return "free";
  const expired = data.expires_at && new Date(String(data.expires_at)).getTime() < Date.now();
  return data.plan === "member" && !expired ? "member" : "free";
}

function windowStart(plan: Plan): string | null {
  if (plan === "free") return null; // lifetime
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}

export async function usageCount(db: Db, userId: string, kind: Kind, plan: Plan): Promise<number | null> {
  let q = db.from("usage_events").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", kind);
  const since = windowStart(plan);
  if (since) q = q.gte("created_at", since);
  const { count, error } = await q;
  return error ? null : count ?? 0;
}

// Call before doing the work. If she is within her allowance, this records one use and says ok.
// If the limit tables are not set up yet, it lets the request through so the app keeps working.
export async function useAllowance(
  db: Db,
  userId: string,
  kind: Kind
): Promise<{ ok: true; plan: Plan } | { ok: false; message: string }> {
  const plan = await getPlan(db, userId);
  const used = await usageCount(db, userId, kind, plan);
  if (used === null) return { ok: true, plan };

  const limit = (plan === "member" ? MEMBER_LIMITS : FREE_LIMITS)[kind];
  if (used >= limit) {
    const message =
      plan === "member"
        ? `You have used this month's ${KIND_LABEL[kind]} (${limit}). It resets at the start of next month.`
        : `You have used your ${limit} free ${KIND_LABEL[kind]}. Open Account to see how to become a member and continue.`;
    return { ok: false, message };
  }

  await db.from("usage_events").insert({ user_id: userId, kind });
  return { ok: true, plan };
}
