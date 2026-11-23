"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Moon,
  Pill,
  Printer,
  Save,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
} from "lucide-react";
import { savePrescription } from "../actions";
import { MEDICATIONS } from "@/lib/medications";
import {
  DURATION_UNITS,
  MEALS,
  QTYS,
  SLOT_ORDER,
  SLOT_SHORT,
  UNITS,
  describeItem,
  isFilled,
  newItem,
  type PrescriptionItem,
  type Slot,
} from "@/lib/prescription";

type Props = {
  appointmentId: string;
  initialItems: PrescriptionItem[];
  initialNotes: string;
  patientName: string;
  doctorName: string;
  specialty: string | null;
  clinicName: string;
  clinicPhone: string | null;
  dateLabel: string;
};

const SLOT_ICON = { matin: Sunrise, midi: Sun, soir: Sunset, coucher: Moon };

const QUICK_DURATIONS = [
  { n: "3", u: "jours", l: "3 j" },
  { n: "5", u: "jours", l: "5 j" },
  { n: "7", u: "jours", l: "7 j" },
  { n: "10", u: "jours", l: "10 j" },
  { n: "15", u: "jours", l: "15 j" },
  { n: "1", u: "mois", l: "1 mois" },
] as const;

const ADVICE = [
  "Repos",
  "Boire beaucoup d'eau",
  "Contrôle dans 7 jours",
  "Consulter si la fièvre persiste",
];

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const selectCls =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
        active
          ? "border-teal-500 bg-teal-500 text-white shadow-md shadow-teal-500/25"
          : "border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700"
      }`}
    >
      {children}
    </button>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
      {children}
    </p>
  );
}

function MedCard({
  item,
  index,
  isLast,
  onChange,
  onRemove,
}: {
  item: PrescriptionItem;
  index: number;
  isLast: boolean;
  onChange: (patch: Partial<PrescriptionItem>) => void;
  onRemove: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const [hi, setHi] = useState(0);

  const filled = isFilled(item);
  const q = norm(item.name.trim());
  const suggestions =
    focused && q.length >= 1
      ? MEDICATIONS.filter((m) => norm(m).includes(q) && norm(m) !== q)
          .sort(
            (a, b) =>
              Number(norm(b).startsWith(q)) - Number(norm(a).startsWith(q))
          )
          .slice(0, 6)
      : [];
  const active = Math.min(hi, suggestions.length - 1);
  const summary = describeItem(item);

  function pick(name: string) {
    onChange({ name });
    setHi(0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHi(Math.min(active + 1, suggestions.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHi(Math.max(active - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        pick(suggestions[active]);
      } else if (e.key === "Escape") {
        setFocused(false);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
    }
  }

  function toggleSlot(s: Slot) {
    onChange({
      slots: item.slots.includes(s)
        ? item.slots.filter((x) => x !== s)
        : [...item.slots, s],
    });
  }

  return (
    <div
      className={`rounded-2xl border p-4 transition ${
        filled
          ? "border-slate-200 bg-white shadow-sm"
          : "border-dashed border-teal-300 bg-teal-50/40"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            filled
              ? "bg-gradient-to-br from-teal-500 to-emerald-600 text-white"
              : "bg-teal-100 text-teal-600"
          }`}
        >
          {index + 1}
        </div>

        <div className="relative flex-1">
          <Pill
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-teal-500"
          />
          <input
            value={item.name}
            onChange={(e) => {
              setFocused(true);
              onChange({ name: e.target.value });
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            placeholder={
              isLast ? "Écrivez un médicament… ex : Amoxicilline 1 g" : "Médicament"
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-lg font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              {suggestions.map((m, i) => (
                <li key={m}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(m);
                    }}
                    className={`flex w-full items-center gap-2 px-4 py-2.5 text-left text-slate-800 ${
                      i === active ? "bg-teal-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <Pill size={15} className="text-teal-500" />
                    {m}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {filled && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Supprimer"
            className="rounded-xl p-2.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>

      {filled && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <div>
            <Label>Dose à chaque prise</Label>
            <div className="flex flex-wrap items-center gap-2">
              {QTYS.map((q2) => (
                <Chip
                  key={q2}
                  active={item.qty === q2}
                  onClick={() => onChange({ qty: q2 })}
                >
                  {q2}
                </Chip>
              ))}
              <select
                value={item.unit}
                onChange={(e) => onChange({ unit: e.target.value })}
                className={selectCls}
              >
                {UNITS.map((u) => (
                  <option key={u.key} value={u.key}>
                    {u.p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label>Quand le prendre</Label>
            <div className="flex flex-wrap gap-2">
              {SLOT_ORDER.map((s) => {
                const Icon = SLOT_ICON[s];
                return (
                  <Chip
                    key={s}
                    active={item.slots.includes(s)}
                    onClick={() => toggleSlot(s)}
                  >
                    <Icon size={15} />
                    {SLOT_SHORT[s]}
                  </Chip>
                );
              })}
            </div>
          </div>

          <div>
            <Label>Par rapport au repas</Label>
            <div className="flex flex-wrap gap-2">
              {MEALS.map((m) => (
                <Chip
                  key={m.key}
                  active={item.meal === m.key}
                  onClick={() =>
                    onChange({ meal: item.meal === m.key ? "" : m.key })
                  }
                >
                  {m.short}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <Label>Durée du traitement</Label>
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_DURATIONS.map((d) => (
                <Chip
                  key={d.l}
                  active={item.duration === d.n && item.durationUnit === d.u}
                  onClick={() => onChange({ duration: d.n, durationUnit: d.u })}
                >
                  {d.l}
                </Chip>
              ))}
              <input
                value={item.duration}
                onChange={(e) =>
                  onChange({ duration: e.target.value.replace(/\D/g, "").slice(0, 3) })
                }
                inputMode="numeric"
                placeholder="autre"
                className={`${selectCls} w-20 text-center`}
              />
              <select
                value={item.durationUnit}
                onChange={(e) =>
                  onChange({
                    durationUnit: e.target.value as PrescriptionItem["durationUnit"],
                  })
                }
                className={selectCls}
              >
                {DURATION_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            value={item.note}
            onChange={(e) => onChange({ note: e.target.value })}
            placeholder="Remarque (facultatif) : ex. à avaler avec un grand verre d'eau"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          />

          <p className="rounded-xl bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-800">
            {summary || "Choisissez la dose, les moments et la durée."}
          </p>
        </div>
      )}
    </div>
  );
}

export default function PrescriptionForm(p: Props) {
  const [items, setItems] = useState<PrescriptionItem[]>(() =>
    p.initialItems.length > 0 ? [...p.initialItems, newItem()] : [newItem()]
  );
  const [notes, setNotes] = useState(p.initialNotes);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );

  function patchItem(id: string, patch: Partial<PrescriptionItem>) {
    setItems((prev) => {
      let next = prev.map((m) => (m.id === id ? { ...m, ...patch } : m));
      // A new empty card appears as soon as the last one is filled
      if (next[next.length - 1].name.trim()) next = [...next, newItem()];
      return next;
    });
    setStatus("idle");
  }

  function removeItem(id: string) {
    setItems((prev) => {
      let next = prev.filter((m) => m.id !== id);
      if (next.length === 0 || next[next.length - 1].name.trim()) {
        next = [...next, newItem()];
      }
      return next;
    });
    setStatus("idle");
  }

  function addAdvice(text: string) {
    setNotes((n) => (n.trim() ? `${n.trim()}\n${text}` : text));
    setStatus("idle");
  }

  const filledItems = items.filter(isFilled);
  const empty = filledItems.length === 0 && notes.trim() === "";

  async function save(thenPrint: boolean) {
    setStatus("saving");
    const res = await savePrescription(p.appointmentId, filledItems, notes);
    if (!res.ok) {
      setStatus("error");
      return;
    }
    setStatus("saved");
    if (thenPrint) window.print();
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-teal-50/60 px-4 py-6 text-slate-900 print:bg-white print:p-0">
      <style>{`
        @page { size: A4; margin: 14mm; }
        @media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      `}</style>

      {/* TOOLBAR */}
      <div className="mx-auto mb-5 flex max-w-[1500px] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/doctor"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700"
        >
          <ArrowLeft size={16} /> Retour
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {status === "saved" && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
              <Check size={16} /> Enregistrée
            </span>
          )}
          {status === "error" && (
            <span className="text-sm text-red-600">Erreur, réessayez</span>
          )}
          <button
            type="button"
            onClick={() => save(false)}
            disabled={empty || status === "saving"}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-teal-300 disabled:opacity-50"
          >
            <Save size={16} /> Enregistrer
          </button>
          <button
            type="button"
            onClick={() => save(true)}
            disabled={empty || status === "saving"}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer size={16} /> Enregistrer et imprimer
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1500px] gap-6 xl:grid-cols-2 print:block">
        {/* EDITOR */}
        <div className="space-y-4 print:hidden">
          <div>
            <h1 className="text-2xl font-bold">Ordonnance</h1>
            <p className="text-slate-500">
              Patient : <strong className="text-slate-700">{p.patientName}</strong>
            </p>
          </div>

          {items.map((m, i) => (
            <MedCard
              key={m.id}
              item={m}
              index={i}
              isLast={i === items.length - 1}
              onChange={(patch) => patchItem(m.id, patch)}
              onRemove={() => removeItem(m.id)}
            />
          ))}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <Label>Conseils et remarques</Label>
            <div className="mb-3 flex flex-wrap gap-2">
              {ADVICE.map((a) => (
                <Chip key={a} active={false} onClick={() => addAdvice(a)}>
                  + {a}
                </Chip>
              ))}
            </div>
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setStatus("idle");
              }}
              rows={3}
              placeholder="Conseils pour le patient…"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
            />
          </div>
        </div>

        {/* A4 PREVIEW = WHAT GETS PRINTED */}
        <div className="xl:sticky xl:top-6 xl:self-start print:static">
          <article className="mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col bg-white p-10 text-slate-900 shadow-2xl ring-1 ring-slate-200 print:min-h-0 print:max-w-none print:p-0 print:shadow-none print:ring-0">
            {/* LETTERHEAD: will be replaced by the doctor's own design */}
            <header className="flex items-start justify-between gap-6 border-b-2 border-teal-600 pb-4">
              <div>
                <h2 className="text-2xl font-bold">{p.doctorName}</h2>
                {p.specialty && (
                  <p className="font-medium text-teal-700">{p.specialty}</p>
                )}
              </div>
              <div className="text-right text-sm text-slate-500">
                <p className="font-semibold text-slate-700">{p.clinicName}</p>
                {p.clinicPhone && <p>Tél : {p.clinicPhone}</p>}
              </div>
            </header>

            <div className="mt-6 flex items-start justify-between gap-4">
              <p>
                <span className="text-slate-500">Patient : </span>
                <strong>{p.patientName}</strong>
              </p>
              <p className="text-slate-600">{p.dateLabel}</p>
            </div>

            <h3 className="mt-8 text-center text-xl font-bold uppercase tracking-[0.3em] text-teal-700">
              Ordonnance
            </h3>

            {filledItems.length === 0 ? (
              <p className="mt-10 text-center italic text-slate-300 print:hidden">
                Les médicaments apparaîtront ici…
              </p>
            ) : (
              <ol className="mt-8 space-y-5">
                {filledItems.map((m, i) => (
                  <li key={m.id} className="flex gap-4">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-lg font-bold leading-snug">{m.name}</p>
                      <p className="text-slate-700">{describeItem(m)}</p>
                      {m.note.trim() && (
                        <p className="text-sm italic text-slate-500">{m.note}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}

            {notes.trim() && (
              <div className="mt-8 rounded-xl border border-teal-100 bg-teal-50/60 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Conseils
                </p>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{notes}</p>
              </div>
            )}

            <footer className="mt-auto flex justify-end pt-10">
              <div className="w-56 border-t border-slate-400 pt-2 text-center text-sm text-slate-500">
                Signature et cachet
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}