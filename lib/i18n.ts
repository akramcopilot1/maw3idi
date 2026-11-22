import { cookies } from "next/headers";

export type Lang = "fr" | "ar";
export type Theme = "light" | "dark";

export async function getPrefs(): Promise<{ lang: Lang; theme: Theme }> {
  const store = await cookies();
  return {
    lang: store.get("lang")?.value === "ar" ? "ar" : "fr",
    theme: store.get("theme")?.value === "dark" ? "dark" : "light",
  };
}

const fr = {
  fallbackClinic: "Cabinet médical",
  live: "En direct",
  statWaiting: "En salle d'attente",
  statConsult: "En consultation",
  statExpected: "Attendus aujourd'hui",
  statAvg: "Durée moyenne",
  min: "min",
  groupConsult: "En consultation",
  groupWaiting: "Salle d'attente",
  groupExpected: "Rendez-vous attendus",
  empty: "Aucun patient pour le moment.",
  addPatient: "Ajouter un patient",
  namePh: "Nom du patient",
  phonePh: "Téléphone (WhatsApp)",
  walkin: "Sans rendez-vous",
  walkinDesc: "Entre directement en salle d'attente",
  consent: "Consentement",
  consentDesc: "Le patient accepte le traitement de ses données (loi 09-08)",
  add: "Ajouter",
  arrived: "Arrivé",
  absent: "Absent",
  link: "Lien",
  copied: "Copié",
  noAppt: "sans RDV",
  switchLang: "العربية",
  darkMode: "Mode sombre",
  lightMode: "Mode clair",
  status: {
    scheduled: "Attendu",
    arrived: "En salle d'attente",
    in_consultation: "En consultation",
  },
};

const ar: typeof fr = {
  fallbackClinic: "عيادة طبية",
  live: "مباشر",
  statWaiting: "في قاعة الانتظار",
  statConsult: "في الفحص",
  statExpected: "المنتظَرون اليوم",
  statAvg: "المدة المتوسطة",
  min: "د",
  groupConsult: "في الفحص",
  groupWaiting: "قاعة الانتظار",
  groupExpected: "المواعيد المنتظَرة",
  empty: "لا يوجد مرضى حاليًا.",
  addPatient: "إضافة مريض",
  namePh: "اسم المريض",
  phonePh: "الهاتف (واتساب)",
  walkin: "بدون موعد",
  walkinDesc: "يدخل مباشرة إلى قاعة الانتظار",
  consent: "الموافقة",
  consentDesc: "يوافق المريض على معالجة بياناته (القانون 09-08)",
  add: "إضافة",
  arrived: "وصل",
  absent: "غائب",
  link: "الرابط",
  copied: "تم النسخ",
  noAppt: "بدون موعد",
  switchLang: "Français",
  darkMode: "الوضع الداكن",
  lightMode: "الوضع الفاتح",
  status: {
    scheduled: "منتظَر",
    arrived: "في قاعة الانتظار",
    in_consultation: "في الفحص",
  },
};

export type Dict = typeof fr;
export const dictionaries: Record<Lang, Dict> = { fr, ar };
export const locales: Record<Lang, string> = { fr: "fr-MA", ar: "ar-MA" };