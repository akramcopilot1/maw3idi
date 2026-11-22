const fr = {
  title: "Espace médecin",
  current: "Patient actuel",
  noCurrent: "Aucun patient en consultation",
  since: "depuis",
  min: "min",
  queue: "File d'attente",
  noWaiting: "Personne en salle d'attente",
  finishNext: "Terminer et appeler le suivant",
  callNext: "Appeler le suivant",
  finishOnly: "Terminer la consultation",
  waitingCount: "En attente",
  expectedLater: "Attendus plus tard",
  avg: "Durée moyenne",
  estWait: "Attente estimée",
  next: "Suivant",
  secretary: "Secrétariat",
  overtime: "Dépasse la moyenne",
};

const ar: typeof fr = {
  title: "فضاء الطبيب",
  current: "المريض الحالي",
  noCurrent: "لا يوجد مريض في الفحص",
  since: "منذ",
  min: "د",
  queue: "طابور الانتظار",
  noWaiting: "لا أحد في قاعة الانتظار",
  finishNext: "إنهاء واستدعاء التالي",
  callNext: "استدعاء التالي",
  finishOnly: "إنهاء الفحص",
  waitingCount: "في الانتظار",
  expectedLater: "منتظَرون لاحقًا",
  avg: "المدة المتوسطة",
  estWait: "الانتظار المتوقع",
  next: "التالي",
  secretary: "السكرتارية",
  overtime: "تجاوز المتوسط",
};

export type DoctorDict = typeof fr;
export const doctorDict = { fr, ar };