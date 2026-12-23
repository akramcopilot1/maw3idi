import DownloadReportButton from "./download-report-button";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Stethoscope,
  Wallet,
  Landmark,
  AlertCircle,
  Check,
  ClipboardList,
  Receipt,
} from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getPrefs, dictionaries, locales } from "@/lib/i18n";
import { caisseDict, type CaisseDict } from "@/lib/i18n-caisse";
import Toggles from "../toggles";
import CheckoutForm from "./checkout-form";
import { collectBalance, markInsurerReceived } from "./actions";

type DoneAppt = {
  id: string;
  finished_at: string;
  patients: { full_name: string };
};

type Invoice = {
  id: string;
  total: number;
  patient_paid: number;
  payment_method: string;
  insurer: string | null;
  insurer_amount: number;
  insurer_status: string;
  balance: number;
  created_at: string;
  appointments: { patients: { full_name: string } } | null;
};

const INVOICE_COLS =
  "id, total, patient_paid, payment_method, insurer, insurer_amount, insurer_status, balance, created_at, appointments(patients(full_name))";

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

export default function CaissePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400">
          …
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await connection();
  const { lang, theme } = await getPrefs();
  const t = caisseDict[lang];
  const base = dictionaries[lang];
  const locale = locales[lang];

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Casablanca",
  });
  const dayStart = `${today}T00:00:00+01:00`;
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const [
    { data: doctorData },
    { data: actsData },
    { data: doneData },
    { data: todayData },
    { data: pendingData },
    { data: balanceData },
  ] = await Promise.all([
    supabaseAdmin
      .from("doctors")
      .select("full_name, specialty, clinics(name)")
      .limit(1)
      .single(),
    supabaseAdmin
      .from("acts")
      .select("id, name, price")
      .eq("active", true)
      .order("name"),
    supabaseAdmin
      .from("appointments")
      .select("id, finished_at, patients(full_name)")
      .eq("status", "done")
      .gte("finished_at", weekAgo)
      .order("finished_at", { ascending: false }),
    supabaseAdmin
      .from("invoices")
      .select(INVOICE_COLS)
      .gte("created_at", dayStart)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("invoices")
      .select(INVOICE_COLS)
      .eq("insurer_status", "pending")
      .order("created_at", { ascending: true }),
    supabaseAdmin
      .from("invoices")
      .select(INVOICE_COLS)
      .gt("balance", 0)
      .order("created_at", { ascending: true }),
  ]);

  const doctor = doctorData as unknown as {
    full_name: string;
    specialty: string | null;
    clinics: { name: string } | null;
  } | null;
  const acts = (actsData ?? []).map((a) => ({
    id: a.id as string,
    name: a.name as string,
    price: Number(a.price),
  }));
  const done = (doneData ?? []) as unknown as DoneAppt[];
  const todayInv = (todayData ?? []) as unknown as Invoice[];
  const pending = (pendingData ?? []) as unknown as Invoice[];
  const balances = (balanceData ?? []) as unknown as Invoice[];

  const ids = done.map((d) => d.id);
  let billedIds = new Set<string>();
  if (ids.length > 0) {
    const { data: billed } = await supabaseAdmin
      .from("invoices")
      .select("appointment_id")
      .in("appointment_id", ids);
    billedIds = new Set(
      ((billed ?? []) as { appointment_id: string }[]).map((b) => b.appointment_id)
    );
  }
  const toCollect = done.filter((d) => !billedIds.has(d.id));

  const sum = (list: Invoice[], f: (i: Invoice) => number) =>
    list.reduce((s, i) => s + f(i), 0);

  const fmt = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "MAD",
    maximumFractionDigits: 2,
  });
  const timeFmt = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Casablanca",
  });

  const stats = [
    {
      label: t.collectedToday,
      value: fmt.format(sum(todayInv, (i) => Number(i.patient_paid))),
      icon: Wallet,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: t.insurerPending,
      value: fmt.format(sum(pending, (i) => Number(i.insurer_amount))),
      icon: Landmark,
      tone: "text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-400",
    },
    {
      label: t.unpaid,
      value: fmt.format(sum(balances, (i) => Number(i.balance))),
      icon: AlertCircle,
      tone: "text-red-600 bg-red-50 dark:bg-red-500/10 dark:text-red-400",
    },
  ];

  const nameOf = (i: Invoice) => i.appointments?.patients?.full_name ?? "—";

  return (
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      lang={lang}
      className={theme === "dark" ? "dark" : ""}
    >
      <div className="min-h-screen w-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-10">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/30">
                <Stethoscope size={24} />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">
                  {doctor?.clinics?.name ?? base.fallbackClinic} • {t.title}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {doctor?.full_name}
                  {doctor?.specialty && ` • ${doctor.specialty}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/secretary"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ClipboardList size={16} />
                {t.secretary}
              </Link>
              <Toggles
                lang={lang}
                theme={theme}
                langLabel={base.switchLang}
                themeLabel={theme === "dark" ? base.lightMode : base.darkMode}
              />
              <span className="rounded-full bg-slate-900 px-3 py-1.5 text-sm font-bold tracking-wide text-white dark:bg-white dark:text-slate-900">
                MAW3IDI
              </span>
            </div>
          </div>
        </header>

        <main className="w-full space-y-8 px-6 py-6 lg:px-10">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {stats.map((s) => (
              <div key={s.label} className={`${card} flex items-center gap-4 p-5`}>
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.tone}`}
                >
                  <s.icon size={22} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {s.label}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {/* TO COLLECT */}
          <section className="space-y-3">
            <Title text={t.toCollect} count={toCollect.length} />
            {toCollect.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                {t.noneToCollect}
              </div>
            )}
            {toCollect.map((d) => (
              <details key={d.id} className={`${card} group p-4`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">{d.patients.full_name}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {timeFmt.format(new Date(d.finished_at))}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white">
                    <Receipt size={15} /> {t.openForm}
                  </span>
                </summary>
                <CheckoutForm
                  appointmentId={d.id}
                  acts={acts}
                  t={t}
                  locale={locale}
                />
              </details>
            ))}
          </section>

          {/* INSURERS PENDING */}
          {pending.length > 0 && (
            <section className="space-y-3">
              <Title text={t.pendingInsurers} count={pending.length} />
              {pending.map((i) => (
                <Line key={i.id} inv={i} t={t} fmt={fmt} name={nameOf(i)}>
                  <span className="text-sm font-semibold text-sky-700 dark:text-sky-300">
                    {t.insurers[i.insurer ?? "OTHER"]} •{" "}
                    {fmt.format(Number(i.insurer_amount))}
                  </span>
                  <form action={markInsurerReceived}>
                    <input type="hidden" name="id" value={i.id} />
                    <button className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-700">
                      <Check size={15} /> {t.markReceived}
                    </button>
                  </form>
                </Line>
              ))}
            </section>
          )}

          {/* BALANCES */}
          {balances.length > 0 && (
            <section className="space-y-3">
              <Title text={t.balances} count={balances.length} />
              {balances.map((i) => (
                <Line key={i.id} inv={i} t={t} fmt={fmt} name={nameOf(i)}>
                  <span className="text-sm font-semibold text-red-600 dark:text-red-400">
                    {t.rest}: {fmt.format(Number(i.balance))}
                  </span>
                  <form action={collectBalance}>
                    <input type="hidden" name="id" value={i.id} />
                    <button className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
                      <Wallet size={15} /> {t.collectBalance}
                    </button>
                  </form>
                </Line>
              ))}
            </section>
          )}

          {/* TODAY */}
          <section className="space-y-3">
            <Title text={t.todayPayments} count={todayInv.length} />
            {todayInv.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                {t.empty}
              </div>
            )}
            {todayInv.map((i) => (
              <Line key={i.id} inv={i} t={t} fmt={fmt} name={nameOf(i)}>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {t.methods[i.payment_method]}
                </span>
                {i.insurer_status === "pending" && (
                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 ring-1 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30">
                    {t.insurerWaiting}
                  </span>
                )}
                {i.insurer_status === "received" && (
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">
                    {t.insurerDone}
                  </span>
                )}
                {Number(i.balance) > 0 && (
                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30">
                    {t.rest}: {fmt.format(Number(i.balance))}
                  </span>
                )}
              </Line>
            ))}
          </section>
          <DownloadReportButton
  label={lang === "ar" ? "تحميل PDF" : "Télécharger PDF"}
/>
        </main>
      </div>
    </div>
  );
}

function Title({ text, count }: { text: string; count: number }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {text}
      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {count}
      </span>
    </h2>
  );
}

function Line({
  inv,
  name,
  t,
  fmt,
  children,
}: {
  inv: Invoice;
  name: string;
  t: CaisseDict;
  fmt: Intl.NumberFormat;
  children: ReactNode;
}) {
  return (
    <div
      className={`${card} flex flex-wrap items-center justify-between gap-4 p-4`}
    >
      <div>
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t.total}: {fmt.format(Number(inv.total))} • {t.paid}:{" "}
          {fmt.format(Number(inv.patient_paid))}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}