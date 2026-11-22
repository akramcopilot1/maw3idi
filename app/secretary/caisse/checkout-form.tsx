"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { createInvoice } from "./actions";
import type { CaisseDict } from "@/lib/i18n-caisse";

type Act = { id: string; name: string; price: number };

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

const toNum = (v: string) => Number(v.replace(",", ".")) || 0;

export default function CheckoutForm({
  appointmentId,
  acts,
  t,
  locale,
}: {
  appointmentId: string;
  acts: Act[];
  t: CaisseDict;
  locale: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [insurer, setInsurer] = useState("");
  const [insurerAmount, setInsurerAmount] = useState("");
  const [paid, setPaid] = useState<string | null>(null);

  const fmt = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "MAD",
    maximumFractionDigits: 2,
  });

  const total = acts
    .filter((a) => selected.includes(a.id))
    .reduce((s, a) => s + a.price, 0);
  const covered = insurer ? Math.min(toNum(insurerAmount), total) : 0;
  const share = Math.max(total - covered, 0);
  const paidValue = paid ?? String(share);
  const rest = Math.max(share - toNum(paidValue), 0);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setPaid(null);
  }

  return (
    <form action={createInvoice} className="space-y-4 pt-4">
      <input type="hidden" name="appointment_id" value={appointmentId} />

      <div>
        <p className="mb-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
          {t.acts}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {acts.map((a) => (
            <label
              key={a.id}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:has-[:checked]:bg-teal-500/10"
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="act"
                  value={a.id}
                  checked={selected.includes(a.id)}
                  onChange={() => toggle(a.id)}
                  className="h-4 w-4 accent-teal-600"
                />
                {a.name}
              </span>
              <span className="font-semibold">{fmt.format(a.price)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">
            {t.insurer}
          </label>
          <select
            name="insurer"
            value={insurer}
            onChange={(e) => {
              setInsurer(e.target.value);
              setPaid(null);
            }}
            className={inputCls}
          >
            <option value="">{t.noInsurer}</option>
            {Object.entries(t.insurers).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {insurer && (
          <div>
            <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">
              {t.insurerAmount}
            </label>
            <input
              name="insurer_amount"
              type="number"
              step="0.01"
              min="0"
              dir="ltr"
              value={insurerAmount}
              onChange={(e) => {
                setInsurerAmount(e.target.value);
                setPaid(null);
              }}
              className={inputCls}
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">
            {t.received}
          </label>
          <input
            name="patient_paid"
            type="number"
            step="0.01"
            min="0"
            dir="ltr"
            value={paidValue}
            onChange={(e) => setPaid(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">
            {t.method}
          </label>
          <select name="method" className={inputCls}>
            {Object.entries(t.methods).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            {t.total}: <strong>{fmt.format(total)}</strong>
          </span>
          {insurer && (
            <span>
              {t.insurer}: <strong>{fmt.format(covered)}</strong>
            </span>
          )}
          <span>
            {t.patientShare}: <strong>{fmt.format(share)}</strong>
          </span>
          {rest > 0 && (
            <span className="text-red-600 dark:text-red-400">
              {t.rest}: <strong>{fmt.format(rest)}</strong>
            </span>
          )}
        </div>
        <button
          disabled={selected.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-teal-500/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check size={18} /> {t.validate}
        </button>
      </div>
    </form>
  );
}