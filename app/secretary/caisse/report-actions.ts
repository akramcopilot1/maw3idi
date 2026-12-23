"use server";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase-server";

const TZ = "Africa/Casablanca";

export type ReportRow = {
  time: string;
  name: string;
  acts: string;
  method: string;
  paid: number;
};

export type DailyReport = {
  fileDate: string;
  dateLabel: string;
  clinicName: string;
  rows: ReportRow[];
  totalBilled: number;
  totalInsurer: number;
  totalRemaining: number;
  totalPaid: number;
  byMethod: { label: string; amount: number }[];
};

type Invoice = {
  appointment_id: string;
  total: number;
  patient_paid: number;
  insurer_amount: number;
  balance: number;
  payment_method: string;
  created_at: string;
  appointments: {
    finished_at: string | null;
    patients: { full_name: string } | null;
  } | null;
  invoice_items: { name: string }[];
};

type Done = {
  id: string;
  finished_at: string;
  patients: { full_name: string } | null;
};

const METHODS: Record<string, string> = {
  cash: "Espèces",
  card: "Carte",
  transfer: "Virement",
  cheque: "Chèque",
};

// The clinic always comes from the logged-in user, never from the browser
async function getClinicId(): Promise<string | null> {
  const store = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { cookies: { getAll: () => store.getAll(), setAll() {} } }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabaseAdmin
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .maybeSingle();
  return data?.clinic_id ?? null;
}

export async function getDailyReport(): Promise<DailyReport | null> {
  const clinicId = await getClinicId();
  if (!clinicId) return null;

  const now = new Date();
  const fileDate = now.toLocaleDateString("en-CA", { timeZone: TZ });
  const dayStart = `${fileDate}T00:00:00+01:00`;

  const [clinic, invoicesRes, doneRes] = await Promise.all([
    supabaseAdmin.from("clinics").select("name").eq("id", clinicId).single(),
    supabaseAdmin
      .from("invoices")
      .select(
        "appointment_id, total, patient_paid, insurer_amount, balance, payment_method, created_at, appointments(finished_at, patients(full_name)), invoice_items(name)"
      )
      .eq("clinic_id", clinicId)
      .gte("created_at", dayStart)
      .order("created_at", { ascending: true }),
    supabaseAdmin
      .from("appointments")
      .select("id, finished_at, patients(full_name)")
      .eq("clinic_id", clinicId)
      .eq("status", "done")
      .gte("finished_at", dayStart),
  ]);

  // Never produce a report with silently missing data
  if (invoicesRes.error || doneRes.error) return null;

  const invoices = (invoicesRes.data ?? []) as unknown as Invoice[];
  const done = (doneRes.data ?? []) as unknown as Done[];

  const time = (iso: string) =>
    new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: TZ,
    }).format(new Date(iso));

  const billed = new Set(invoices.map((i) => i.appointment_id));

  const rows = [
    ...invoices.map((i) => {
      const at = i.appointments?.finished_at ?? i.created_at;
      return {
        at,
        time: time(at),
        name: i.appointments?.patients?.full_name ?? "-",
        acts: i.invoice_items.map((x) => x.name).join(", ") || "-",
        method: METHODS[i.payment_method] ?? i.payment_method,
        paid: Number(i.patient_paid),
      };
    }),
    // Consultations finished today but not yet billed
    ...done
      .filter((d) => !billed.has(d.id))
      .map((d) => ({
        at: d.finished_at,
        time: time(d.finished_at),
        name: d.patients?.full_name ?? "-",
        acts: "Non encaissé",
        method: "-",
        paid: 0,
      })),
  ]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map(({ at: _at, ...row }) => row);

  const sum = (f: (i: Invoice) => number) =>
    Math.round(invoices.reduce((s, i) => s + f(i), 0) * 100) / 100;

  const byMethod = Object.entries(METHODS)
    .map(([key, label]) => ({
      label,
      amount: sum((i) =>
        i.payment_method === key ? Number(i.patient_paid) : 0
      ),
    }))
    .filter((m) => m.amount > 0);

  return {
    fileDate,
    dateLabel: new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: TZ,
    }).format(now),
    clinicName: clinic.data?.name ?? "Cabinet médical",
    rows,
    totalBilled: sum((i) => Number(i.total)),
    totalInsurer: sum((i) => Number(i.insurer_amount)),
    totalRemaining: sum((i) => Number(i.balance)),
    totalPaid: sum((i) => Number(i.patient_paid)),
    byMethod,
  };
}