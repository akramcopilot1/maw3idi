import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { computeQueueInfo, type QueueItem } from "@/lib/queue";
import AutoRefresh from "./auto-refresh";

type Appt = {
  id: string;
  doctor_id: string;
  status: string;
  scheduled_at: string | null;
  arrived_at: string | null;
  patients: { full_name: string };
  doctors: { full_name: string; avg_consult_minutes: number };
};

const timeFmt = new Intl.DateTimeFormat("fr-MA", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Casablanca",
});

export default function PatientPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen max-w-md items-center justify-center bg-white p-6 text-gray-500">
          Chargement…
        </main>
      }
    >
      <PatientContent params={params} />
    </Suspense>
  );
}

async function PatientContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const { data } = await supabaseAdmin
    .from("appointments")
    .select(
      "id, doctor_id, status, scheduled_at, arrived_at, patients(full_name), doctors(full_name, avg_consult_minutes)"
    )
    .eq("public_token", token)
    .maybeSingle();

  const appt = data as Appt | null;
  if (!appt) notFound();

  const firstName = appt.patients.full_name.split(" ")[0];

  let info = null;
  if (appt.status === "arrived") {
    const { data: queue } = await supabaseAdmin
      .from("appointments")
      .select("id, status, arrived_at, started_at")
      .eq("doctor_id", appt.doctor_id)
      .in("status", ["arrived", "in_consultation"]);

    info = computeQueueInfo(
      appt.id,
      (queue ?? []) as QueueItem[],
      appt.doctors.avg_consult_minutes
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 bg-white p-6 text-gray-900">
      <AutoRefresh />

      <header>
        <p className="text-sm text-gray-500">MAW3IDI</p>
        <h1 className="text-2xl font-bold">Bonjour {firstName} 👋</h1>
        <p className="text-gray-600">{appt.doctors.full_name}</p>
      </header>

      {appt.status === "scheduled" && (
        <section className="rounded-2xl bg-blue-50 p-5">
          <p className="text-sm text-blue-700">Votre rendez-vous</p>
          <p className="text-4xl font-bold">
            {appt.scheduled_at ? timeFmt.format(new Date(appt.scheduled_at)) : "—"}
          </p>
          <p className="mt-2 text-sm text-gray-600">
            Statut : en attente de votre arrivée
          </p>
        </section>
      )}

      {appt.status === "arrived" && info && (
        <section className="rounded-2xl bg-green-50 p-5">
          <p className="text-sm text-green-700">
            Vous êtes enregistré
            {appt.arrived_at && ` à ${timeFmt.format(new Date(appt.arrived_at))}`}
          </p>
          <p className="mt-1 text-5xl font-bold">Position #{info.position}</p>
          <p className="mt-3 text-lg">
            Passage estimé dans <strong>{info.estimatedMinutes} min</strong>
          </p>
          <ul className="mt-4 space-y-1 text-sm text-gray-700">
            {info.inConsultation && <li>• 1 patient en consultation</li>}
            <li>
              • {info.patientsAhead} patient{info.patientsAhead > 1 ? "s" : ""} avant vous
            </li>
          </ul>
        </section>
      )}

      {appt.status === "in_consultation" && (
        <section className="rounded-2xl bg-amber-50 p-5">
          <p className="text-2xl font-bold">C&apos;est votre tour ✅</p>
          <p className="text-gray-600">Le médecin vous attend.</p>
        </section>
      )}

      {appt.status === "done" && (
        <section className="rounded-2xl bg-gray-50 p-5">
          <p className="text-xl font-bold">Consultation terminée</p>
          <p className="text-gray-600">Merci et prompt rétablissement !</p>
        </section>
      )}

      {(appt.status === "no_show" || appt.status === "cancelled") && (
        <section className="rounded-2xl bg-gray-50 p-5">
          <p className="text-gray-600">
            Ce rendez-vous n&apos;est plus actif. Contactez le cabinet pour en reprendre un.
          </p>
        </section>
      )}

      <p className="mt-auto text-center text-xs text-gray-400">
        Mise à jour automatique • MAW3IDI
      </p>
    </main>
  );
}