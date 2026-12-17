import LegalPage, { type LegalSection } from "@/components/LegalPage";

export const metadata = { title: "Terms of Use | THRIVAR" };

const sections: LegalSection[] = [
  {
    heading: "What THRIVAR is",
    body: [
      "THRIVAR is a self-guided personal transformation platform. It helps you reflect, choose one thing to change, take small steps and record your progress, with an AI coach to support you.",
    ],
  },
  {
    heading: "What it is not",
    body: [
      "THRIVAR is not medical care, therapy, counselling or legal or financial advice. The map, the coach and the suggestions are tools for reflection. They do not diagnose you or tell you who you are. If you are unwell or in distress, please speak to a qualified professional.",
      "If you are in danger or thinking about harming yourself, contact your local emergency services right away.",
    ],
  },
  {
    heading: "How THRIVAR coaches you",
    body: [
      "THRIVAR is built to stretch you, not only to comfort you. The coach and the briefs may question your assumptions, point out gaps between what you say and what you do, and ask hard questions. You can choose how hard the coach pushes, and you can stop at any time. It is meant to challenge your thinking, never your worth.",
    ],
  },
  {
    heading: "Your account",
    body: [
      "You must be 18 or older. Keep your password private, and give accurate information. You are responsible for what happens under your account.",
    ],
  },
  {
    heading: "Using the AI",
    body: [
      "The AI can be wrong, incomplete or unsuitable for your situation. Use your own judgement, and do not rely on it for decisions about your health, safety, money or legal matters.",
    ],
  },
  {
    heading: "Your content",
    body: [
      "What you write belongs to you. You give us permission to store and process it only to run THRIVAR for you, as set out in the Privacy Policy.",
    ],
  },
  {
    heading: "Our content and brand",
    body: [
      "The THRIVAR name, brand, method, written content and design belong to us. You may use THRIVAR for your own personal growth. You may not copy, resell or build a competing product from it.",
    ],
  },
  {
    heading: "Acceptable use",
    body: [
      "Do not misuse the service, try to break or access other people's accounts, or use it to harm anyone.",
    ],
  },
  {
    heading: "Payments",
    body: [
      "Some parts of THRIVAR have free allowances, and a paid membership gives more. We will show the price and what it includes before you pay. Your journal, Map, Transformation Log and kept insights stay free.",
    ],
  },
  {
    heading: "Ending your use",
    body: [
      "You can delete your account at any time from the Account page. We may suspend an account that breaks these terms.",
    ],
  },
  {
    heading: "Limits on our responsibility",
    body: [
      "We work hard to keep THRIVAR available and safe, but we provide it as it is, and we cannot promise it will always be uninterrupted or error-free. To the extent the law allows, we are not responsible for losses that come from relying on it.",
    ],
  },
  {
    heading: "Law and changes",
    body: [
      "These terms are governed by the laws of the Federal Republic of Nigeria. If we change them in a way that matters, we will tell you inside the product first.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro="By creating an account you agree to these terms. They are short and meant to be read."
      sections={sections}
    />
  );
}
