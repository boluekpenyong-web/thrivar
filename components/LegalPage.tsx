import Link from "next/link";
import { LEGAL } from "@/lib/thrivar/legal";

export type LegalSection = { heading: string; body: (string | string[])[] };

export default function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <main className="mx-auto max-w-[680px] px-5 pb-24 pt-10 text-midnight">
      <Link href="/" className="font-display text-xl tracking-[0.18em] text-midnight">
        THRIVAR
      </Link>
      <h1 className="mt-10 font-display text-4xl text-midnight">{title}</h1>
      <span className="mt-4 block h-px w-10 bg-champagne" aria-hidden="true" />
      <p className="mt-4 text-xs text-mineral-deep">Last updated {LEGAL.updated}</p>
      {!LEGAL.reviewed && (
        <p className="mt-3 border-l-2 border-champagne pl-3 text-xs leading-relaxed text-mineral-deep">
          This page is being finalised and will be reviewed by a legal adviser before launch.
        </p>
      )}
      <p className="mt-6 text-[15px] leading-relaxed text-midnight/85">{intro}</p>

      {sections.map((s) => (
        <section key={s.heading} className="mt-10">
          <h2 className="font-display text-2xl text-midnight">{s.heading}</h2>
          <div className="mt-3 space-y-3">
            {s.body.map((b, i) =>
              Array.isArray(b) ? (
                <ul key={i} className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-midnight/85">
                  {b.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ) : (
                <p key={i} className="text-[15px] leading-relaxed text-midnight/85">
                  {b}
                </p>
              )
            )}
          </div>
        </section>
      ))}

      <p className="mt-14 text-sm text-mineral-deep">
        <Link href="/privacy" className="underline underline-offset-4 hover:text-midnight">
          Privacy Policy
        </Link>
        {" · "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-midnight">
          Terms of Use
        </Link>
      </p>
    </main>
  );
}
