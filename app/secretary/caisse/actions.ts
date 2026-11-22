"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-server";

const METHODS = ["cash", "card", "transfer", "cheque"];
const INSURERS = ["CNSS", "CNOPS", "PRIVATE", "OTHER"];

function num(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "0").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
const round2 = (n: number) => Math.round(n * 100) / 100;

export async function createInvoice(formData: FormData) {
  const appointmentId = String(formData.get("appointment_id") ?? "");
  const actIds = formData.getAll("act").map(String);
  if (!appointmentId || actIds.length === 0) return;

  const { data: appt } = await supabaseAdmin
    .from("appointments")
    .select("id, clinic_id")
    .eq("id", appointmentId)
    .eq("status", "done")
    .maybeSingle();
  if (!appt) return;

  const { data: acts } = await supabaseAdmin
    .from("acts")
    .select("id, name, price")
    .in("id", actIds)
    .eq("clinic_id", appt.clinic_id);
  if (!acts || acts.length === 0) return;

  const total = round2(acts.reduce((s, a) => s + Number(a.price), 0));

  const insurerRaw = String(formData.get("insurer") ?? "");
  const insurer = INSURERS.includes(insurerRaw) ? insurerRaw : null;
  const insurerAmount = insurer
    ? round2(Math.min(num(formData.get("insurer_amount")), total))
    : 0;

  const share = round2(total - insurerAmount);
  const paid = round2(Math.min(num(formData.get("patient_paid")), share));

  const methodRaw = String(formData.get("method") ?? "cash");
  const method = METHODS.includes(methodRaw) ? methodRaw : "cash";

  const { data: invoice, error } = await supabaseAdmin
    .from("invoices")
    .insert({
      clinic_id: appt.clinic_id,
      appointment_id: appt.id,
      total,
      insurer: insurerAmount > 0 ? insurer : null,
      insurer_amount: insurerAmount,
      insurer_status: insurerAmount > 0 ? "pending" : "none",
      patient_paid: paid,
      payment_method: method,
    })
    .select("id")
    .single();
  if (error || !invoice) return;

  await supabaseAdmin.from("invoice_items").insert(
    acts.map((a) => ({
      invoice_id: invoice.id,
      act_id: a.id,
      name: a.name,
      price: a.price,
    }))
  );

  revalidatePath("/secretary/caisse");
}

export async function markInsurerReceived(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await supabaseAdmin
    .from("invoices")
    .update({
      insurer_status: "received",
      insurer_received_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("insurer_status", "pending");
  revalidatePath("/secretary/caisse");
}

export async function collectBalance(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { data: inv } = await supabaseAdmin
    .from("invoices")
    .select("total, insurer_amount")
    .eq("id", id)
    .single();
  if (!inv) return;
  await supabaseAdmin
    .from("invoices")
    .update({ patient_paid: Number(inv.total) - Number(inv.insurer_amount) })
    .eq("id", id);
  revalidatePath("/secretary/caisse");
}