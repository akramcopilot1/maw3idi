import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  X,
  CalendarDays,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getPrefs, dictionaries, locales } from "@/lib/i18n";
import { agendaDict } from "@/lib/i18n-agenda";
import { patientDict } from "@/lib/i18n-patient";
import Toggles from "../toggles";
import { cancelBooking, checkIn, createBooking } from "./actions";

type Appt = {
  id: string;
  status: string;
  scheduled_at: string;
  patients: { full_name: string; phone: string | null };
};

type SP = { date?: string; book?: string; error?: string };

const TZ = "Africa/Casablanca";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500";
const labelCls = "mb-1 block text-sm text-slate-500 dark:text-slate-400";

const statusStyle: Record<string, string> = {
  scheduled:
    "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30",
  arrived:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  in_consultation:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  done: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  no_show:
    "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30",
};

function todayStr() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function hhmm(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TZ,
  }).format(new Date(iso));
}

function slotOf(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${String(h).padStart(2, "0")}:${m < 30 ? "00" : "30"}`;
}

const BASE_SLOTS: string[] = [];
for (let h = 8; h <= 19; h++) {
  BASE_SLOTS.push(`${String(h).padStart(2, "0")}:00`);
  BASE_SLOTS.push(`${String(h).padStart(2, "0")}:30`);
}

export default function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400">
          …
        </div>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<SP> }) {
  await connection();
  const sp = await searchParams;
  const { lang, theme } = await getPrefs();
  const t = agendaDict[lang];
  const p = patientDict[lang];
  const base = dictionaries[lang];
  const locale = locales[lang];

  const today = todayStr();
  const date =
    sp.date && DATE_RE.test(sp.date) && !Number.isNaN(Date.parse(sp.date))
      ? sp.date
      : today;
  const book = sp.book && TIME_RE.test(sp.book) ? sp.book : null;

  const dayStart = `${date}T00:00:00+01:00`;
  const dayEnd = `${shift(date, 1)}T00:00:00+01:00`;

  const [{ data: doctorData }, { data: apptData }] = await Promise.all([
    supabaseAdmin
      .from("doctors")
      .select("full_name, specialty, clinics(name)")
      .limit(1)
      .single(),
    supabaseAdmin
      .from("appointments")
      .select("id, status, scheduled_at, patients(full_name, phone)")
      .gte("scheduled_at", dayStart)
      .lt("scheduled_at", dayEnd)
      .neq("status", "cancelled")
      .order("scheduled_at", { ascending: true }),
  ]);

  const doctor = doctorData as unknown as {
    full_name: string;
    specialty: string | null;
    clinics: { name: string } | null;
  } | null;
  const appts = (apptData ?? []) as unknown as Appt[];

  // Group appointments by 30-min slot
  const bySlot = new Map<string, Appt[]>();
  for (const a of appts) {
    const key = slotOf(hhmm(a.scheduled_at));
    bySlot.set(key, [...(bySlot.get(key) ?? []), a]);
  }
  const extra = [...bySlot.keys()].filter((k) => !BASE_SLOTS.includes(k));
  const slots = [...BASE_SLOTS, ...extra].sort();

  const nowSlot = slotOf(hhmm(new Date().toISOString()));
  const isPast = (slot: string) =>
    date < today || (date === today && slot < nowSlot);

  // Week strip (Monday to Sunday)
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  const monday = shift(date, -((dow + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => shift(monday, i));

  const dayShort = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const dayNum = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    timeZone: "UTC",
  });
  const dayLong = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const noon = (d: string) => new Date(`${d}T12:00:00Z`);

  const link = (d: string) => `/secretary/agenda?date=${d}`;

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
                {t.back}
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

        <main className="w-full space-y-6 px-6 py-6 lg:px-10">
          {/* DAY NAVIGATION */}
          <section className={`${card} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Link
                  href={link(shift(date, -1))}
                  className="rounded-xl border border-slate-200 p-2 hover:border-teal-300 hover:text-teal-700 dark:border-slate-700"
                  aria-label="Jour précédent"
                >
                  <ChevronLeft size={20} className="rtl:rotate-180" />
                </Link>
                <Link
                  href={link(shift(date, 1))}
                  className="rounded-xl border border-slate-200 p-2 hover:border-teal-300 hover:text-teal-700 dark:border-slate-700"
                  aria-label="Jour suivant"
                >
                  <ChevronRight size={20} className="rtl:rotate-180" />
                </Link>
                <h2 className="ms-2 text-xl font-bold capitalize">
                  {dayLong.format(noon(date))}
                </h2>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {appts.length} {t.count}
                </span>
              </div>
              <Link
                href={link(today)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold hover:border-teal-300 hover:text-teal-700 dark:border-slate-700"
              >
                <CalendarDays size={16} />
                {t.today}
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {week.map((d) => {
                const selected = d === date;
                return (
                  <Link
                    key={d}
                    href={link(d)}
                    className={`rounded-xl px-2 py-2.5 text-center transition ${
                      selected
                        ? "bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/30"
                        : "bg-slate-50 text-slate-600 hover:bg-teal-50 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    <p className="text-xs uppercase opacity-80">
                      {dayShort.format(noon(d))}
                    </p>
                    <p className="text-lg font-bold">{dayNum.format(noon(d))}</p>
                    {d === today && (
                      <span
                        className={`mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full ${
                          selected ? "bg-white" : "bg-teal-500"
                        }`}
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* SLOTS */}
            <section className="space-y-2 lg:col-span-2">
              {appts.length === 0 && (
                <p className="px-1 text-sm text-slate-400">{t.noAppts}</p>
              )}
              {slots.map((slot) => {
                const list = bySlot.get(slot) ?? [];
                const past = isPast(slot);
                return (
                  <div key={slot} className="flex gap-4">
                    <div
                      dir="ltr"
                      className="w-14 shrink-0 pt-4 text-sm font-semibold text-slate-400"
                    >
                      {slot}
                    </div>
                    <div className="flex-1 space-y-2">
                      {list.map((a) => (
                        <div
                          key={a.id}
                          className={`${card} flex flex-wrap items-center justify-between gap-3 border-s-4 border-s-teal-500 p-3`}
                        >
                          <div>
                            <p className="font-semibold">
                              <span
                                dir="ltr"
                                className="me-2 text-sm font-medium text-slate-400"
                              >
                                {hhmm(a.scheduled_at)}
                              </span>
                              {a.patients.full_name}
                            </p>
                            {a.patients.phone && (
                              <p
                                dir="ltr"
                                className="text-sm text-slate-500 dark:text-slate-400"
                              >
                                {a.patients.phone}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${statusStyle[a.status] ?? statusStyle.scheduled}`}
                            >
                              {t.status[a.status] ?? a.status}
                            </span>
                            {a.status === "scheduled" && (
                              <>
                                <form action={checkIn}>
                                  <input type="hidden" name="id" value={a.id} />
                                  <input type="hidden" name="date" value={date} />
                                  <button className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-700">
                                    <Check size={15} /> {t.checkIn}
                                  </button>
                                </form>
                                <form action={cancelBooking}>
                                  <input type="hidden" name="id" value={a.id} />
                                  <input type="hidden" name="date" value={date} />
                                  <button className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    <X size={15} /> {t.cancelAppt}
                                  </button>
                                </form>
                              </>
                            )}
                          </div>
                        </div>
                      ))}

                      {list.length === 0 && (
                        <Link
                          href={`/secretary/agenda?date=${date}&book=${slot}`}
                          className={`group flex items-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm transition ${
                            book === slot
                              ? "border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/10"
                              : past
                                ? "border-slate-200 text-slate-300 hover:border-teal-300 dark:border-slate-800 dark:text-slate-600"
                                : "border-slate-300 text-slate-400 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 dark:border-slate-700"
                          }`}
                        >
                          <Plus size={15} />
                          {t.free}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* BOOKING PANEL */}
            <aside className="lg:col-span-1">
              {book ? (
                <form
                  key={`${date}-${book}`}
                  action={createBooking}
                  className={`${card} sticky top-6 space-y-4 p-6`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">{t.newAppt}</h2>
                      <p className="text-sm capitalize text-slate-500 dark:text-slate-400">
                        {dayLong.format(noon(date))}
                      </p>
                    </div>
                    <Link
                      href={link(date)}
                      aria-label={t.close}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    >
                      <X size={18} />
                    </Link>
                  </div>

                  {sp.error === "taken" && (
                    <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                      {t.taken}
                    </p>
                  )}
                  {sp.error === "invalid" && (
                    <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                      {p.errInvalid}
                    </p>
                  )}

                  <input type="hidden" name="date" value={date} />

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
                    <label className={labelCls}>{t.phone}</label>
                    <input name="phone" dir="ltr" className={inputCls} />
                  </div>

                  <div>
                    <label className={labelCls}>{t.time}</label>
                    <input
                      name="time"
                      type="time"
                      required
                      defaultValue={book}
                      dir="ltr"
                      className={inputCls}
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                    <input
                      name="consent"
                      type="checkbox"
                      required
                      className="mt-0.5 h-4 w-4 accent-teal-600"
                    />
                    <span className="flex items-start gap-1.5">
                      <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-300">
                        {t.consent}
                      </span>
                    </span>
                  </label>

                  <button className="w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 py-3 font-semibold text-white shadow-lg shadow-teal-500/30 transition hover:brightness-105 active:scale-[0.99]">
                    {t.save}
                  </button>
                </form>
              ) : (
                <Link
                  href={`/secretary/agenda?date=${date}&book=09:00`}
                  className="sticky top-6 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-600 px-5 py-4 font-semibold text-white shadow-lg shadow-teal-500/30 transition hover:brightness-105"
                >
                  <Plus size={20} />
                  {t.newAppt}
                </Link>
              )}
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}