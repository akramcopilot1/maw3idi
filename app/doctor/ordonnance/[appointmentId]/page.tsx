import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import type { PrescriptionItem } from "@/lib/prescription";
import PrescriptionForm from "./prescription-form";

type Appt = {
  id: string;
  patients: { full_name: string };
  doctors: {
    full_name: string;
    specialty: string | null;
    clinics: { name: string; phone: string | null } | null;
  };
};

export default function OrdonnancePage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-400">
          …
        </div>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  await connection();
  const { appointmentId } = await params;

  const { data } = await supabaseAdmin
    .from("appointments")
    .select(
      "id, patients(full_name), doctors(full_name, specialty, clinics(name, phone))"
    )
    .eq("id", appointmentId)
    .maybeSingle();

  const appt = data as unknown as Appt | null;
  if (!appt) notFound();

  const { data: existing } = await supabaseAdmin
    .from("prescriptions")
    .select("content, items, notes")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  const rawItems = existing?.items;
  const initialItems = Array.isArray(rawItems)
    ? (rawItems as PrescriptionItem[])
    : [];
  // Old text-only prescriptions are kept as free notes
  const initialNotes =
    existing?.notes ??
    (initialItems.length === 0 ? (existing?.content ?? "") : "");

  const dateLabel = new Intl.DateTimeFormat("fr-MA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  }).format(new Date());

  return (
    <PrescriptionForm
      appointmentId={appt.id}
      initialItems={initialItems}
      initialNotes={initialNotes}
      patientName={appt.patients.full_name}
      doctorName={appt.doctors.full_name}
      specialty={appt.doctors.specialty}
      clinicName={appt.doctors.clinics?.name ?? ""}
      clinicPhone={appt.doctors.clinics?.phone ?? null}
      dateLabel={dateLabel}
    />
  );
}