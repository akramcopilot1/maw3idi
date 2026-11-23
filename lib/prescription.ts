export type Slot = "matin" | "midi" | "soir" | "coucher";
export type Meal = "" | "avant" | "pendant" | "apres";
export type DurationUnit = "jours" | "semaines" | "mois";

export type PrescriptionItem = {
  id: string;
  name: string;
  qty: string;
  unit: string;
  slots: Slot[];
  meal: Meal;
  duration: string;
  durationUnit: DurationUnit;
  note: string;
};

export const SLOT_ORDER: Slot[] = ["matin", "midi", "soir", "coucher"];

export const SLOT_LABEL: Record<Slot, string> = {
  matin: "le matin",
  midi: "à midi",
  soir: "le soir",
  coucher: "au coucher",
};

export const SLOT_SHORT: Record<Slot, string> = {
  matin: "Matin",
  midi: "Midi",
  soir: "Soir",
  coucher: "Coucher",
};

export const MEALS: { key: Exclude<Meal, "">; label: string; short: string }[] =
  [
    { key: "avant", label: "avant le repas", short: "Avant repas" },
    { key: "pendant", label: "pendant le repas", short: "Pendant repas" },
    { key: "apres", label: "après le repas", short: "Après repas" },
  ];

export const UNITS = [
  { key: "comprimé", s: "comprimé", p: "comprimés" },
  { key: "gélule", s: "gélule", p: "gélules" },
  { key: "sachet", s: "sachet", p: "sachets" },
  { key: "cuillère à café", s: "cuillère à café", p: "cuillères à café" },
  { key: "cuillère à soupe", s: "cuillère à soupe", p: "cuillères à soupe" },
  { key: "goutte", s: "goutte", p: "gouttes" },
  { key: "ampoule", s: "ampoule", p: "ampoules" },
  { key: "injection", s: "injection", p: "injections" },
  { key: "application", s: "application", p: "applications" },
  { key: "bouffée", s: "bouffée", p: "bouffées" },
];

export const QTYS = ["½", "1", "2", "3", "4"];
export const DURATION_UNITS: DurationUnit[] = ["jours", "semaines", "mois"];

export function newItem(): PrescriptionItem {
  return {
    id: Math.random().toString(36).slice(2, 10),
    name: "",
    qty: "1",
    unit: "comprimé",
    slots: [],
    meal: "",
    duration: "",
    durationUnit: "jours",
    note: "",
  };
}

export const isFilled = (m: PrescriptionItem) => m.name.trim().length > 0;

function joinList(list: string[]) {
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} et ${list[list.length - 1]}`;
}

function durationText(m: PrescriptionItem) {
  const n = parseInt(m.duration, 10);
  if (!Number.isFinite(n) || n <= 0) return "";
  const label =
    m.durationUnit === "mois"
      ? "mois"
      : m.durationUnit === "semaines"
        ? n === 1
          ? "semaine"
          : "semaines"
        : n === 1
          ? "jour"
          : "jours";
  return `pendant ${n} ${label}`;
}

export function describeItem(m: PrescriptionItem): string {
  const unit = UNITS.find((u) => u.key === m.unit);
  const singular = m.qty === "½" || m.qty === "1";
  const dose = m.qty
    ? `${m.qty} ${unit ? (singular ? unit.s : unit.p) : ""}`.trim()
    : "";
  const slots = SLOT_ORDER.filter((s) => m.slots.includes(s)).map(
    (s) => SLOT_LABEL[s]
  );
  const first = [dose, joinList(slots)].filter(Boolean).join(" ");
  const parts = [first];
  const meal = MEALS.find((x) => x.key === m.meal);
  if (meal) parts.push(meal.label);
  parts.push(durationText(m));
  return parts.filter(Boolean).join(" • ");
}

export function buildContent(items: PrescriptionItem[], notes: string) {
  const lines = items.filter(isFilled).map((m, i) => {
    const extra = m.note.trim() ? `\n   ${m.note.trim()}` : "";
    return `${i + 1}. ${m.name.trim()}\n   ${describeItem(m)}${extra}`;
  });
  let text = lines.join("\n\n");
  if (notes.trim()) {
    text += `${text ? "\n\n" : ""}Conseils : ${notes.trim()}`;
  }
  return text;
}