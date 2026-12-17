// One place for the details that go into the Privacy Policy and Terms.
// Set NEXT_PUBLIC_CONTACT_EMAIL in Vercel to show a contact address.
// Set NEXT_PUBLIC_LEGAL_REVIEWED=true once a lawyer has reviewed both pages, to remove the review note.
export const LEGAL = {
  product: "THRIVAR",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  reviewed: process.env.NEXT_PUBLIC_LEGAL_REVIEWED === "true",
  updated: "17 December 2026",
  version: "2026-12-17",
};

// The tables that hold one person's data. Used by export and by account deletion.
export const USER_TABLES = [
  "profiles",
  "map_snapshots",
  "transformations",
  "weekly_assignments",
  "weekly_reviews",
  "journal_entries",
  "coach_conversations",
  "coach_messages",
  "coach_preferences",
  "insights",
  "plans",
  "becoming_log",
] as const;
