import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { USER_TABLES } from "@/lib/thrivar/legal";

// Gives a signed-in person a copy of her own data. Row-level security means she can only ever read her own rows.
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const out: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    account: { email: user.email ?? null, created_at: user.created_at ?? null },
  };
  for (const table of USER_TABLES) {
    const { data, error } = await supabase.from(table).select("*").eq("user_id", user.id).limit(5000);
    if (!error && data) out[table] = data;
  }

  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="thrivar-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
