import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Stethoscope,
  Users,
  CalendarClock,
  Timer,
  UserPlus,
  Check,
  UserX,
  ShieldCheck,
  Activity,
  Footprints,
  Wallet,
  CalendarDays,
} from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getPrefs, dictionaries, locales, type Dict } from "@/lib/i18n";
import { caisseDict } from "@/lib/i18n-caisse";
import { agendaDict } from "@/lib/i18n-agenda";
import { patientDict } from "@/lib/i18n-patient";
import { addAppointment, markArrived, markNoShow } from "./actions";
import CopyLinkButton from "./copy-link-button";
import Toggles from "./toggles";

type Row = {
  id: string;
  status: "scheduled" | "arrived" | "in_consultation";
  scheduled_at: string | null;
  arrived_at: string | null;
  is_walk_in: boolean;
  public_token: string;
  patients: { full_name: string; phone: string | null };
};

type DoctorInfo = {
  full_name: string;
  specialty: string | null;
  avg_consult_minutes: number;
  clinics: { name: string } | null;
};

const TZ = "Africa/Casablanca";

const statusStyle = {
  scheduled: {
    badge:
      "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30",
    avatar: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  },
  arrived: {
    badge:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
    avatar:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  in_consultation: {
    badge:
      "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
    avatar:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  },
} as const;

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800";

const labelCls = "mb-1 block text-sm text-slate-500 dark:text-slate-400";

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

const navLink =
  "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function shiftDay(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function SecretaryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400">
          …
        </div>
      }
    >
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  const { lang, theme } = await getPrefs();
  const t = dictionaries[lang];
  const p = patientDict[lang];
  const locale = locales[lang];

  const today = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  const tomorrowStart = new Date(`${shiftDay(today, 1)}T00:00:00+01:00`);

  const [{ data: doctorData }, { data: apptData }] = await Promise.all([
    supabaseAdmin
      .from("doctors")
      .select("full_name, specialty, avg_consult_minutes, clinics(name)")
      .limit(1)
      .single(),
    supabaseAdmin
      .from("appointments")
      .select(
        "id, status, scheduled_at, arrived_at, is_walk_in, public_token, patients(full_name, phone)"
      )
      .in("status", ["scheduled", "arrived", "in_consultation"]),
  ]);

  const doctor = doctorData as unknown as DoctorInfo | null;
  const rows = (apptData ?? []) as unknown as Row[];

  const dateFmt = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  });

  const byScheduled = (a: Row, b: Row) =>
    new Date(a.scheduled_at ?? 0).getTime() -
    new Date(b.scheduled_at ?? 0).getTime();

  const inConsult = rows.filter((r) => r.status === "in_consultation");
  const waiting = rows
    .filter((r) => r.status === "arrived")
    .sort(
      (a, b) =>
        new Date(a.arrived_at ?? 0).getTime() -
        new Date(b.arrived_at ?? 0).getTime()
    );
  const scheduled = rows.filter((r) => r.status === "scheduled");
  const expected = scheduled
    .filter(
      (r) => !r.scheduled_at || new Date(r.scheduled_at) < tomorrowStart
    )
    .sort(byScheduled);
  const upcoming = scheduled
    .filter((r) => r.scheduled_at && new Date(r.scheduled_at) >= tomorrowStart)
    .sort(byScheduled);

  const stats = [
    {
      label: t.statWaiting,
      value: waiting.length,
      icon: Users,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: t.statConsult,
      value: inConsult.length,
      icon: Activity,
      tone: "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
    },
    {
      label: t.statExpected,
      value: expected.length,
      icon: CalendarClock,
      tone: "text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-400",
    },
    {
      label: t.statAvg,
      value: `${doctor?.avg_consult_minutes ?? 15} ${t.min}`,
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
                  {doctor?.clinics?.name ?? t.fallbackClinic}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {doctor?.full_name}
                  {doctor?.specialty && ` • ${doctor.specialty}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <p className="hidden text-sm capitalize text-slate-500 dark:text-slate-400 md:block">
                {dateFmt.format(new Date())}
              </p>
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {t.live}
              </span>
              <Link href="/secretary/agenda" className={navLink}>
                <CalendarDays size={16} />
                {agendaDict[lang].title}
              </Link>
              <Link href="/secretary/caisse" className={navLink}>
                <Wallet size={16} />
                {caisseDict[lang].title}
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
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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

          <div className="grid gap-6 lg:grid-cols-3">
            {/* QUEUE */}
            <div className="space-y-6 lg:col-span-2">
              <Group title={t.groupConsult} rows={inConsult} t={t} locale={locale} />
              <Group
                title={t.groupWaiting}
                rows={waiting}
                t={t}
                locale={locale}
                showPosition
              />
              <Group title={t.groupExpected} rows={expected} t={t} locale={locale} />
              <Group
                title={p.upcoming}
                rows={upcoming}
                t={t}
                locale={locale}
                showDate
              />
              {rows.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                  {t.empty}
                </div>
              )}
            </div>

            {/* FORM */}
            <aside className="lg:col-span-1">
              <form
                action={addAppointment}
                className={`${card} sticky top-6 space-y-4 p-6`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400">
                    <UserPlus size={20} />
                  </div>
                  <h2 className="text-lg font-bold">{t.addPatient}</h2>
                </div>

                {sp.error === "taken" && (
                  <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    {p.errTaken}
                  </p>
                )}
                {sp.error === "invalid" && (
                  <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    {p.errInvalid}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>{p.firstName}</label>
                    <input name="first_name" required className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{p.lastName}</label>
                    <input name="last_name" required className={inputCls} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>{p.birthDate}</label>
                    <input
                      name="birth_date"
                      type="date"
                      max={today}
                      dir="ltr"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{p.birthPlace}</label>
                    <input name="birth_place" className={inputCls} />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>{t.phonePh}</label>
                  <input name="phone" dir="ltr" className={inputCls} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>{p.apptDate}</label>
                    <input
                      name="date"
                      type="date"
                      defaultValue={today}
                      min={today}
                      dir="ltr"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{p.apptTime}</label>
                    <input name="time" type="time" dir="ltr" className={inputCls} />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                  <input name="walkin" type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-600" />
                  <span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <Footprints size={15} /> {t.walkin}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.walkinDesc}
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                  <input
                    name="consent"
                    type="checkbox"
                    required
                    className="mt-0.5 h-4 w-4 accent-teal-600"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <ShieldCheck size={15} /> {t.consent}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.consentDesc}
                    </span>
                  </span>
                </label>

                <button className="w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 py-3 font-semibold text-white shadow-lg shadow-teal-500/30 transition hover:brightness-105 active:scale-[0.99]">
                  {t.add}
                </button>
              </form>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

function Group({
  title,
  rows,
  t,
  locale,
  showPosition = false,
  showDate = false,
}: {
  title: string;
  rows: Row[];
  t: Dict;
  locale: string;
  showPosition?: boolean;
  showDate?: boolean;
}) {
  if (rows.length === 0) return null;

  const timeFmt = new Intl.DateTimeFormat(
    locale,
    showDate
      ? {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: TZ,
        }
      : { hour: "2-digit", minute: "2-digit", timeZone: TZ }
  );

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {rows.length}
        </span>
      </h2>

      {rows.map((r, i) => {
        const s = statusStyle[r.status];
        const time = r.status === "scheduled" ? r.scheduled_at : r.arrived_at;
        return (
          <div
            key={r.id}
            className={`${card} flex flex-wrap items-center justify-between gap-4 p-4 transition hover:shadow-md`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${s.avatar}`}
              >
                {showPosition ? `#${i + 1}` : initials(r.patients.full_name)}
              </div>
              <div>
                <p className="font-semibold">
                  {r.patients.full_name}
                  {r.is_walk_in && (
                    <span className="ms-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {t.noAppt}
                    </span>
                  )}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {time ? timeFmt.format(new Date(time)) : "—"}
                  {r.patients.phone && (
                    <>
                      {" • "}
                      <span dir="ltr">{r.patients.phone}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${s.badge}`}
              >
                {t.status[r.status]}
              </span>

              {r.status === "scheduled" && (
                <>
                  <form action={markArrived}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-700">
                      <Check size={15} /> {t.arrived}
                    </button>
                  </form>
                  <form action={markNoShow}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-500 dark:hover:text-red-400">
                      <UserX size={15} /> {t.absent}
                    </button>
                  </form>
                </>
              )}

              <CopyLinkButton
                token={r.public_token}
                label={t.link}
                copiedLabel={t.copied}
              />
            </div>
          </div>
        );
      })}
    </section>
  );
}