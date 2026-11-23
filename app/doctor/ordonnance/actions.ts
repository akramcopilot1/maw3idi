"use server";

import { supabaseAdmin } from "@/lib/supabase-server";
import {
  DURATION_UNITS,
  MEALS,
  QTYS,
  SLOT_ORDER,
  UNITS,
  buildContent,
  isFilled,
  type DurationUnit,
  type PrescriptionItem,
} from "@/lib/prescription";

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

function sanitize(raw: unknown): PrescriptionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 30)
    .map((r) => {
      const x = (r ?? {}) as Record<string, unknown>;
      const slotsRaw = Array.isArray(x.slots) ? (x.slots as unknown[]) : [];
      const duration = str(x.duration, 3);
      const qty = str(x.qty, 4);
      return {
        id: str(x.id, 40),
        name: str(x.name, 120),
        qty: QTYS.includes(qty) ? qty : "",
        unit: UNITS.some((u) => u.key === x.unit) ? String(x.unit) : "",
        slots: SLOT_ORDER.filter((s) => slotsRaw.includes(s)),
        meal: MEALS.some((m) => m.key === x.meal)
          ? (x.meal as PrescriptionItem["meal"])
          : "",
        duration: /^\d{1,3}$/.test(duration) ? duration : "",
        durationUnit: DURATION_UNITS.includes(x.durationUnit as DurationUnit)
          ? (x.durationUnit as DurationUnit)
          : "jours",
        note: str(x.note, 200),
      } satisfies PrescriptionItem;
    })
    .filter(isFilled);
}

export async function savePrescription(
  appointmentId: string,
  rawItems: unknown,
  rawNotes: unknown
): Promise<{ ok: boolean }> {
  const items = sanitize(rawItems);
  const notes = str(rawNotes, 1500);
  if (!appointmentId || (items.length === 0 && !notes)) return { ok: false };

  const { data: appt } = await supabaseAdmin
    .from("appointments")
    .select("id, clinic_id, doctor_id, patient_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!appt) return { ok: false };

  const { error } = await supabaseAdmin.from("prescriptions").upsert(
    {
      appointment_id: appt.id,
      clinic_id: appt.clinic_id,
      doctor_id: appt.doctor_id,
      patient_id: appt.patient_id,
      content: buildContent(items, notes),
      items,
      notes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "appointment_id" }
  );

  return { ok: !error };
}