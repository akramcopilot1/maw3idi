"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { parsePatient } from "@/lib/patient";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function refresh() {
  revalidatePath("/secretary/agenda");
  revalidatePath("/secretary");
  revalidatePath("/doctor");
}

export async function createBooking(formData: FormData) {
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const consent = formData.get("consent") === "on";

  if (!DATE_RE.test(date) || !TIME_RE.test(time) || !consent) return;

  const patient = parsePatient(formData);
  if (!patient) {
    redirect(`/secretary/agenda?date=${date}&book=${time}&error=invalid`);
  }

  const scheduledAt = new Date(`${date}T${time}:00+01:00`);
  if (Number.isNaN(scheduledAt.getTime())) return;
  const iso = scheduledAt.toISOString();

  // For now: the first doctor (multi-doctor comes later)
  const { data: doctor } = await supabaseAdmin
    .from("doctors")
    .select("id, clinic_id")
    .limit(1)
    .single();
  if (!doctor) return;

  const { data: clash } = await supabaseAdmin
    .from("appointments")
    .select("id")
    .eq("doctor_id", doctor.id)
    .eq("scheduled_at", iso)
    .in("status", ["scheduled", "arrived", "in_consultation", "done"])
    .limit(1)
    .maybeSingle();

  if (clash) {
    redirect(`/secretary/agenda?date=${date}&book=${time}&error=taken`);
  }

  const { data: created } = await supabaseAdmin
    .from("patients")
    .insert({
      clinic_id: doctor.clinic_id,
      full_name: patient.fullName,
      first_name: patient.firstName,
      last_name: patient.lastName,
      birth_date: patient.birthDate,
      birth_place: patient.birthPlace,
      phone: patient.phone,
      consent_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (!created) return;

  await supabaseAdmin.from("appointments").insert({
    clinic_id: doctor.clinic_id,
    doctor_id: doctor.id,
    patient_id: created.id,
    is_walk_in: false,
    status: "scheduled",
    scheduled_at: iso,
  });

  refresh();
  redirect(`/secretary/agenda?date=${date}`);
}

export async function checkIn(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const date = String(formData.get("date") ?? "");
  await supabaseAdmin
    .from("appointments")
    .update({ status: "arrived", arrived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled");
  refresh();
  redirect(`/secretary/agenda${DATE_RE.test(date) ? `?date=${date}` : ""}`);
}

export async function cancelBooking(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const date = String(formData.get("date") ?? "");
  await supabaseAdmin
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("status", "scheduled");
  refresh();
  redirect(`/secretary/agenda${DATE_RE.test(date) ? `?date=${date}` : ""}`);
}