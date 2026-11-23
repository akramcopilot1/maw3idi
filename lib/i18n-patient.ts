const fr = {
  firstName: "Prénom",
  lastName: "Nom",
  birthDate: "Date de naissance",
  birthPlace: "Lieu de naissance",
  apptDate: "Date du rendez-vous",
  apptTime: "Heure",
  upcoming: "Prochains rendez-vous",
  errTaken: "Cette date et cette heure sont déjà prises.",
  errInvalid:
    "Données invalides : vérifiez la date de naissance et la date/heure du rendez-vous.",
};

const ar: typeof fr = {
  firstName: "الاسم الشخصي",
  lastName: "الاسم العائلي",
  birthDate: "تاريخ الازدياد",
  birthPlace: "مكان الازدياد",
  apptDate: "تاريخ الموعد",
  apptTime: "الساعة",
  upcoming: "المواعيد القادمة",
  errTaken: "هذا التاريخ وهذه الساعة محجوزان.",
  errInvalid: "بيانات غير صالحة: تحقق من تاريخ الازدياد وتاريخ/ساعة الموعد.",
};

export const patientDict = { fr, ar };