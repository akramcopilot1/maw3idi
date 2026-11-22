"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-server";

export async function finishAndCallNext() {
  // For now: the first doctor (multi-doctor comes later)
  const { data: doctor } = await supabaseAdmin
    .from("doctors")
    .select("id")
    .limit(1)
    .single();
  if (!doctor) return;

  const now = new Date().toISOString();

  // 1. Finish the current consultation
  await supabaseAdmin
    .from("appointments")
    .update({ status: "done", finished_at: now })
    .eq("doctor_id", doctor.id)
    .eq("status", "in_consultation");

  // 2. Update the rolling average from the last 10 consultations
  const { data: recent } = await supabaseAdmin
    .from("appointments")
    .select("started_at, finished_at")
    .eq("doctor_id", doctor.id)
    .eq("status", "done")
    .not("started_at", "is", null)
    .not("finished_at", "is", null)
    .order("finished_at", { ascending: false })
    .limit(10);

  const durations = (recent ?? [])
    .map(
      (r) =>
        (new Date(r.finished_at as string).getTime() -
          new Date(r.started_at as string).getTime()) /
        60000
    )
    .filter((m) => m >= 1 && m <= 90);

  if (durations.length >= 3) {
    const avg = Math.round(
      durations.reduce((a, b) => a + b, 0) / durations.length
    );
    await supabaseAdmin
      .from("doctors")
      .update({ avg_consult_minutes: Math.min(Math.max(avg, 5), 60) })
      .eq("id", doctor.id);
  }

  // 3. Call the next waiting patient (first arrived, first served)
  const { data: next } = await supabaseAdmin
    .from("appointments")
    .select("id")
    .eq("doctor_id", doctor.id)
    .eq("status", "arrived")
    .order("arrived_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (next) {
    await supabaseAdmin
      .from("appointments")
      .update({ status: "in_consultation", started_at: now })
      .eq("id", next.id);
  }

  revalidatePath("/doctor");
  revalidatePath("/secretary");
}