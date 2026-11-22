"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-server";

export async function markArrived(formData: FormData) {
  const id = String(formData.get("id"));
  await supabaseAdmin
    .from("appointments")
    .update({ status: "arrived", arrived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled");
  revalidatePath("/secretary");
}

export async function markNoShow(formData: FormData) {
  const id = String(formData.get("id"));
  await supabaseAdmin
    .from("appointments")
    .update({ status: "no_show" })
    .eq("id", id)
    .eq("status", "scheduled");
  revalidatePath("/secretary");
}

export async function addAppointment(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const time = String(formData.get("time") ?? "");
  const walkIn = formData.get("walkin") === "on";
  const consent = formData.get("consent") === "on";

  if (!name || !consent) return;

  // For now: the first doctor in the database (multi-doctor comes later)
  const { data: doctor } = await supabaseAdmin
    .from("doctors")
    .select("id, clinic_id")
    .limit(1)
    .single();
  if (!doctor) return;

  const { data: patient } = await supabaseAdmin
    .from("patients")
    .insert({
      clinic_id: doctor.clinic_id,
      full_name: name,
      phone: phone || null,
      consent_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (!patient) return;

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Casablanca",
  });

  await supabaseAdmin.from("appointments").insert({
    clinic_id: doctor.clinic_id,
    doctor_id: doctor.id,
    patient_id: patient.id,
    is_walk_in: walkIn,
    status: walkIn ? "arrived" : "scheduled",
    arrived_at: walkIn ? new Date().toISOString() : null,
    scheduled_at: !walkIn && time ? `${today}T${time}:00+01:00` : null,
  });

  revalidatePath("/secretary");
}