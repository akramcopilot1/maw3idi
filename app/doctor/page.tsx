import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Stethoscope,
  Users,
  CalendarClock,
  Timer,
  PhoneCall,
  CheckCheck,
  ArrowRight,
  ClipboardList,
  FileText,
} from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getPrefs, dictionaries, locales } from "@/lib/i18n";
import { doctorDict } from "@/lib/i18n-doctor";
import { computeQueueInfo, type QueueItem } from "@/lib/queue";
import Toggles from "../secretary/toggles";
import AutoRefresh from "../p/[token]/auto-refresh";
import ConsultTimer from "./consult-timer";
import { finishAndCallNext } from "./actions";

type Row = {
  id: string;
  status: "scheduled" | "arrived" | "in_consultation";
  arrived_at: string | null;
  started_at: string | null;
  patients: { full_name: string; phone: string | null };
};

type DoctorInfo = {
  full_name: string;
  specialty: string | null;
  avg_consult_minutes: number;
  clinics: { name: string } | null;
};

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function DoctorPage() {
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
  const t = dictionaries[lang];
  const d = doctorDict[lang];
  const locale = locales[lang];

  const [{ data: doctorData }, { data: apptData }] = await Promise.all([
    supabaseAdmin
      .from("doctors")
      .select("full_name, specialty, avg_consult_minutes, clinics(name)")
      .limit(1)
      .single(),
    supabaseAdmin
      .from("appointments")
      .select("id, status, arrived_at, started_at, patients(full_name, phone)")
      .in("status", ["scheduled", "arrived", "in_consultation"]),
  ]);

  const doctor = doctorData as unknown as DoctorInfo | null;
  const rows = (apptData ?? []) as unknown as Row[];
  const avg = doctor?.avg_consult_minutes ?? 15;

  const current = rows.find((r) => r.status === "in_consultation") ?? null;
  const waiting = rows
    .filter((r) => r.status === "arrived")
    .sort(
      (a, b) =>
        new Date(a.arrived_at ?? 0).getTime() -
        new Date(b.arrived_at ?? 0).getTime()
    );
  const expectedCount = rows.filter((r) => r.status === "scheduled").length;

  const queueItems: QueueItem[] = rows
    .filter((r) => r.status !== "scheduled")
    .map((r) => ({
      id: r.id,
      status: r.status as "arrived" | "in_consultation",
      arrived_at: r.arrived_at,
      started_at: r.started_at,
    }));

  const now = Date.now();

  const buttonLabel = current
    ? waiting.length > 0
      ? d.finishNext
      : d.finishOnly
    : d.callNext;
  const buttonDisabled = !current && waiting.length === 0;

  const dateFmt = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Casablanca",
  });
  const timeFmt = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Casablanca",
  });

  const stats = [
    {
      label: d.waitingCount,
      value: waiting.length,
      icon: Users,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: d.expectedLater,
      value: expectedCount,
      icon: CalendarClock,
      tone: "text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-400",
    },
    {
      label: d.avg,
      value: `${avg} ${d.min}`,
      icon: Timer,
      tone: "text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400",
    },
  ];

  return (
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      lang={lang}
      className={theme === "dark" ? "dark" : ""}
    >
      <AutoRefresh seconds={10} />
      <div className="min-h-screen w-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* HEADER */}
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-10">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/30">
                <Stethoscope size={24} />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">
                  {doctor?.full_name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {doctor?.clinics?.name ?? t.fallbackClinic}
                  {doctor?.specialty && ` • ${doctor.specialty}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <p className="hidden text-sm capitalize text-slate-500 dark:text-slate-400 md:block">
                {dateFmt.format(new Date())}
              </p>
              <Link
                href="/secretary"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ClipboardList size={16} />
                {d.secretary}
              </Link>
              <Toggles
                lang={lang}
                theme={theme}
                langLabel={t.switchLang}
                themeLabel={theme === "dark" ? t.lightMode : t.darkMode}
              />
              <span className="rounded-full bg-slate-900 px-3 py-1.5 text-sm font-bold tracking-wide text-white dark:bg-white dark:text-slate-900">
                MAW3IDI
              </span>
            </div>
          </div>
        </header>

        <main className="w-full space-y-6 px-6 py-6 lg:px-10">
          {/* STATS */}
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

          <div className="grid gap-6 lg:grid-cols-5">
            {/* CURRENT PATIENT */}
            <section className="lg:col-span-3">
              <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-700 p-8 text-white shadow-xl shadow-teal-500/20">
                <p className="text-sm font-semibold uppercase tracking-widest text-teal-100">
                  {d.current}
                </p>

                {current ? (
                  <div className="mt-6 flex items-center gap-5">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-white/20 text-2xl font-bold backdrop-blur">
                      {initials(current.patients.full_name)}
                    </div>
                    <div>
                      <p className="text-3xl font-bold leading-tight">
                        {current.patients.full_name}
                      </p>
                      {current.started_at && (
                        <>
                          <ConsultTimer
                            startedAt={current.started_at}
                            avgMinutes={avg}
                            overtimeLabel={d.overtime}
                          />
                          <p className="mt-1 text-sm text-teal-100">
                            {d.startedAt}{" "}
                            {timeFmt.format(new Date(current.started_at))}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-8 text-2xl font-semibold text-teal-50">
                    {d.noCurrent}
                  </p>
                )}

                {current && (
                  <Link
                    href={`/doctor/ordonnance/${current.id}`}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-4 py-2.5 font-semibold text-white backdrop-blur transition hover:bg-white/20"
                  >
                    <FileText size={18} />+ {d.prescription}
                  </Link>
                )}

                <form action={finishAndCallNext} className="mt-4">
                  <button
                    disabled={buttonDisabled}
                    className="inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-bold text-emerald-700 shadow-lg transition hover:bg-teal-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {current ? <CheckCheck size={22} /> : <PhoneCall size={22} />}
                    {buttonLabel}
                    <ArrowRight size={20} className="rtl:rotate-180" />
                  </button>
                </form>
              </div>
            </section>

            {/* QUEUE */}
            <section className="space-y-3 lg:col-span-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {d.queue}
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {waiting.length}
                </span>
              </h2>

              {waiting.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                  {d.noWaiting}
                </div>
              )}

              {waiting.map((r, i) => {
                const info = computeQueueInfo(r.id, queueItems, avg, new Date(now));
                return (
                  <div
                    key={r.id}
                    className={`${card} flex items-center justify-between gap-4 p-4 ${
                      i === 0 ? "ring-2 ring-emerald-400/60" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                        #{i + 1}
                      </div>
                      <div>
                        <p className="font-semibold">{r.patients.full_name}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          {r.arrived_at && timeFmt.format(new Date(r.arrived_at))}
                          {i === 0 && ` • ${d.next}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-end">
                      <p className="text-xl font-bold">
                        {info?.estimatedMinutes ?? "—"}{" "}
                        <span className="text-sm font-medium text-slate-500">
                          {d.min}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {d.estWait}
                      </p>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}