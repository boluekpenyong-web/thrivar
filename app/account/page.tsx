import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AccountClient from "@/components/AccountClient";
import { FREE_LIMITS, MEMBER_LIMITS, KIND_LABEL, getPlan, usageCount, type Kind } from "@/lib/thrivar/limits";
import { LEGAL } from "@/lib/thrivar/legal";

export default async function AccountPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const plan = await getPlan(supabase, user.id);
  const limits = plan === "member" ? MEMBER_LIMITS : FREE_LIMITS;
  const kinds = Object.keys(limits) as Kind[];
  const used: Record<string, number | null> = {};
  for (const k of kinds) used[k] = await usageCount(supabase, user.id, k, plan);
  const joinLink = process.env.NEXT_PUBLIC_MEMBERSHIP_LINK ?? "";

  return (
    <main className="mx-auto max-w-[640px] px-5 pb-16 pt-10 text-midnight">
      <h1 className="font-display text-4xl text-midnight">Account</h1>
      <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />
      <p className="mt-5 text-[15px] leading-relaxed text-midnight/80">
        Your data is yours. You can take a copy of it, or remove it, at any time.
      </p>

      <section className="mt-10 border-t border-champagne pt-8" aria-labelledby="member-h">
        <h2 id="member-h" className="text-xs uppercase tracking-[0.14em] text-mineral-deep">
          Membership
        </h2>
        <p className="mt-3 font-display text-2xl text-midnight">{plan === "member" ? "Member" : "Free"}</p>
        <p className="mt-1 text-sm text-midnight/75">
          {plan === "member" ? "Allowances reset at the start of each month." : "Free allowances last for your whole account."}
        </p>
        <ul className="mt-4 space-y-1.5 text-[15px] text-midnight/85">
          {kinds.map((k) => (
            <li key={k} className="flex justify-between border-b border-midnight/10 pb-1.5">
              <span className="first-letter:uppercase">{KIND_LABEL[k]}</span>
              <span>
                {used[k] === null ? "–" : used[k]} of {limits[k]} used
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-mineral-deep">Your journal, Map, Log and kept insights are always free.</p>
        {plan === "free" && (
          <div className="mt-5">
            <p className="text-[15px] leading-relaxed text-midnight/85">
              Members get far more coach conversations, weekly plans every week and daily briefs, so THRIVAR can keep
              working with you over time.
            </p>
            {joinLink ? (
              <a
                href={joinLink}
                className="mt-4 inline-block rounded-md bg-midnight px-5 py-2.5 text-sm text-ivory transition-colors hover:bg-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-midnight"
              >
                Become a member
              </a>
            ) : (
              <p className="mt-3 text-sm text-midnight/75">
                Membership opens soon.
                {LEGAL.contactEmail ? ` Write to ${LEGAL.contactEmail} to join the early group.` : ""}
              </p>
            )}
          </div>
        )}
      </section>

      <AccountClient email={user.email ?? ""} />
    </main>
  );
}
