import { supabaseAdmin } from "@/lib/supabase-server";

export async function GET() {
  const { error } = await supabaseAdmin.from("clinics").select("id").limit(1);
  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}