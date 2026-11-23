const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type PatientInput = {
  firstName: string;
  lastName: string;
  fullName: string;
  birthDate: string | null;
  birthPlace: string | null;
  phone: string | null;
};

const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// Returns null when the data is invalid
export function parsePatient(fd: FormData): PatientInput | null {
  const firstName = clean(fd.get("first_name"), 60);
  const lastName = clean(fd.get("last_name"), 60);
  if (!firstName || !lastName) return null;

  const birthRaw = clean(fd.get("birth_date"), 10);
  let birthDate: string | null = null;
  if (birthRaw) {
    const today = new Date().toISOString().slice(0, 10);
    if (
      !DATE_RE.test(birthRaw) ||
      Number.isNaN(Date.parse(birthRaw)) ||
      birthRaw > today ||
      birthRaw < "1900-01-01"
    ) {
      return null;
    }
    birthDate = birthRaw;
  }

  return {
    firstName,
    lastName,
    fullName: `${firstName} ${lastName.toUpperCase()}`,
    birthDate,
    birthPlace: clean(fd.get("birth_place"), 80) || null,
    phone: clean(fd.get("phone"), 30) || null,
  };
}