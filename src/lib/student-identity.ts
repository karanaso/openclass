import {
  displaySchoolName,
  displayStudentName,
  isValidSchoolName,
  isValidStudentName,
} from "@/lib/names";

export const STUDENT_IDENTITY_STORAGE_KEY = "lessonlab:student-identity";
export const STUDENT_ID_PATTERN = /^\d{8}$/;

export type StudentIdentity = {
  name: string;
  school: string;
  studentId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidStudentId(value: string): boolean {
  return STUDENT_ID_PATTERN.test(value.trim());
}

export function readStudentIdentity(): StudentIdentity | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STUDENT_IDENTITY_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const { name, school, studentId } = parsed;
    if (typeof name !== "string" || typeof school !== "string") return null;
    if (!isValidStudentName(name) || !isValidSchoolName(school)) return null;
    return {
      name: displayStudentName(name),
      school: displaySchoolName(school),
      ...(typeof studentId === "string" && isValidStudentId(studentId)
        ? { studentId: studentId.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

export function writeStudentIdentity(identity: StudentIdentity): void {
  if (typeof window === "undefined") return;
  const name = displayStudentName(identity.name);
  const school = displaySchoolName(identity.school);
  if (!isValidStudentName(name) || !isValidSchoolName(school)) return;
  const studentId =
    typeof identity.studentId === "string" && isValidStudentId(identity.studentId)
      ? identity.studentId.trim()
      : undefined;
  try {
    window.localStorage.setItem(
      STUDENT_IDENTITY_STORAGE_KEY,
      JSON.stringify({ name, school, ...(studentId ? { studentId } : {}) }),
    );
  } catch {
    // Storage can be blocked by browser privacy settings or full. The student
    // can still enter and start the lesson without persistence.
  }
}

export function clearStudentIdentity(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STUDENT_IDENTITY_STORAGE_KEY);
  } catch {
    // Nothing to do when storage is unavailable.
  }
}
