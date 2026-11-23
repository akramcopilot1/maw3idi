"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { parsePatient } from "@/lib/patient";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function markArrived(formData: FormData) {
  const id = String(formData.get("id"));
  await supabaseAdmin
    .from("appointments")
    .update({ status: "arrived", arrived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled");
  revalidatePath("/secretary");
  revalidatePath("/secretary/agenda");
}

export async function markNoShow(formData: FormData) {
  const id = String(formData.get("id"));
  await supabaseAdmin
    .from("appointments")
    .update({ status: "no_show" })
    .eq("id", id)
    .eq("status", "scheduled");
  revalidatePath("/secretary");
  revalidatePath("/secretary/agenda");
}

export async function addAppointment(formData: FormData) {
  const consent = formData.get("consent") === "on";
  const walkIn = formData.get("walkin") === "on";
  const patient = parsePatient(formData);

  if (!consent) return;
  if (!patient) redirect("/secretary?error=invalid");

  let iso: string | null = null;
  if (!walkIn) {
    const date = String(formData.get("date") ?? "");
    const time = String(formData.get("time") ?? "");
    if (!DATE_RE.test(date) || !TIME_RE.test(time)) {
      redirect("/secretary?error=invalid");
    }
    const d = new Date(`${date}T${time}:00+01:00`);
    if (Number.isNaN(d.getTime())) redirect("/secretary?error=invalid");
    iso = d.toISOString();
  }

  // For now: the first doctor (multi-doctor comes later)
  const { data: doctor } = await supabaseAdmin
    .from("doctors")
    .select("id, clinic_id")
    .limit(1)
    .single();
  if (!doctor) return;

  if (iso) {
    const { data: clash } = await supabaseAdmin
      .from("appointments")
      .select("id")
      .eq("doctor_id", doctor.id)
      .eq("scheduled_at", iso)
      .in("status", ["scheduled", "arrived", "in_consultation", "done"])
      .limit(1)
      .maybeSingle();
    if (clash) redirect("/secretary?error=taken");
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
    is_walk_in: walkIn,
    status: walkIn ? "arrived" : "scheduled",
    arrived_at: walkIn ? new Date().toISOString() : null,
    scheduled_at: iso,
  });

  revalidatePath("/secretary");
  revalidatePath("/secretary/agenda");
  revalidatePath("/doctor");
  redirect("/secretary");
}