import { NextResponse } from "next/server";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { USER_TABLES } from "@/lib/thrivar/legal";

// Deletes a signed-in person's own data, then (if the server is set up for it) her sign-in record too.
// The service key is optional and stays on the server. Without it the data is still deleted and she is signed out.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.confirm !== "DELETE") {
    return NextResponse.json({ error: "Type DELETE to confirm." }, { status: 400 });
  }

  // Children first so nothing is left pointing at a deleted parent.
  const order = [...USER_TABLES].reverse();
  for (const table of order) {
    await supabase.from(table).delete().eq("user_id", user.id);
  }

  let accountRemoved = false;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await admin.auth.admin.deleteUser(user.id);
      accountRemoved = !error;
    } catch {
      accountRemoved = false;
    }
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true, accountRemoved });
}
