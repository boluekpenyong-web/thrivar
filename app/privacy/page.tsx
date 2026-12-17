import LegalPage, { type LegalSection } from "@/components/LegalPage";
import { LEGAL } from "@/lib/thrivar/legal";

export const metadata = { title: "Privacy Policy | THRIVAR" };

const sections: LegalSection[] = [
  {
    heading: "Who we are",
    body: [
      "THRIVAR is a personal transformation platform for women. In this policy, “we” means the company that operates THRIVAR, and “you” means the person using it.",
      LEGAL.contactEmail
        ? `You can reach us at ${LEGAL.contactEmail} about anything in this policy.`
        : "You can contact us through the details on our website about anything in this policy.",
    ],
  },
  {
    heading: "What we collect",
    body: [
      "Only what the product needs to work for you:",
      [
        "Your email address and password (stored securely by our sign-in provider).",
        "Your assessment answers, and the scores and Transformation Map built from them.",
        "The focus you choose, your weekly steps and your Weekly Assessments.",
        "Your journal entries.",
        "Your conversations with the coach.",
        "Insights you choose to keep in your Transformation Log.",
      ],
      "We do not ask for your phone number, location, contacts or payment card details. If paid features are added, payments will be handled by a payment provider, and we will update this policy first.",
    ],
  },
  {
    heading: "This is personal and sensitive",
    body: [
      "What you share here can be deeply personal, including how you feel about identity, belonging, purpose and your life. We treat all of it as sensitive. We use it only to give you the product, and we never sell it or use it for advertising.",
    ],
  },
  {
    heading: "Why we use it, and your consent",
    body: [
      "We use your information to build your map, plan your weeks, run your coach conversations and show you your own record of change. We rely on your consent, which you give when you create an account. You can withdraw it at any time by deleting your account.",
    ],
  },
  {
    heading: "How the AI is used",
    body: [
      "The coach, your map, your weekly steps and the suggestions you see are produced with the help of an AI service. When you use these features, the relevant text is sent to that service to produce a reply. This service and the AI models behind it may operate outside Nigeria.",
      [
        "We do not send your name or email address to the AI service.",
        "Your journal entries are not sent to the AI.",
        "What you write to the coach, and summaries of your map, focus, steps and Weekly Assessments, are sent when needed for that feature.",
        "The AI can make mistakes. It does not diagnose you, and it does not replace a doctor, therapist or counsellor.",
      ],
    ],
  },
  {
    heading: "Where it is stored and who can see it",
    body: [
      "Your information is stored with our database and hosting providers. Each person can only read and change her own records. Our team does not read your journal or coach conversations in the ordinary course of running the product. We may access data only where needed to keep the service secure or where the law requires it.",
    ],
  },
  {
    heading: "How long we keep it",
    body: [
      "We keep your information while your account is open. When you delete your account, we delete your information from the product. Some backups may take a short time to clear.",
    ],
  },
  {
    heading: "Your rights",
    body: [
      "You can, at any time:",
      [
        "Download a copy of your data from the Account page.",
        "Correct or remove entries inside the product.",
        "Delete your account and your data from the Account page.",
        "Withdraw your consent, ask us a question, or complain to us.",
        "Complain to the Nigeria Data Protection Commission if you believe your data has been mishandled.",
      ],
    ],
  },
  {
    heading: "Security",
    body: [
      "We use sign-in protection, encrypted connections and access rules so each person can only see her own information. No system is perfectly secure. If a breach affects your data, we will tell you and the authorities as the law requires.",
    ],
  },
  {
    heading: "Age",
    body: ["THRIVAR is for people aged 18 and over."],
  },
  {
    heading: "If you are in crisis",
    body: [
      "THRIVAR is not an emergency service. If you are in danger or thinking about harming yourself, contact your local emergency services right away or reach out to someone near you.",
    ],
  },
  {
    heading: "Changes",
    body: ["If we change this policy in a way that matters, we will tell you inside the product before it takes effect."],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="This explains what THRIVAR collects, why, who can see it, and the control you have over it. We have written it in plain language on purpose."
      sections={sections}
    />
  );
}
