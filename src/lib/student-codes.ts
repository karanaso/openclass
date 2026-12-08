import { Prisma } from "@prisma/client";
import { randomInt } from "node:crypto";

export const STUDENT_ID_MIN = 10_000_000;
export const STUDENT_ID_MAX = 100_000_000;
export const STUDENT_PIN_MIN = 100_000;
export const STUDENT_PIN_MAX = 1_000_000;

export type IntRandom = (min: number, max: number) => number;

function randomInRange(min: number, max: number, random: IntRandom): string {
  const value = random(min, max);
  if (!Number.isInteger(value) || value < min || value >= max) {
    throw new RangeError(`Random value ${value} is outside [${min}, ${max})`);
  }
  return String(value);
}

/** Generate a system-wide, 8-digit numeric Student ID. */
export function generateStudentId(random: IntRandom = randomInt): string {
  return randomInRange(STUDENT_ID_MIN, STUDENT_ID_MAX, random);
}

/** Generate a 6-digit numeric PIN. */
export function generateStudentPin(random: IntRandom = randomInt): string {
  return randomInRange(STUDENT_PIN_MIN, STUDENT_PIN_MAX, random).padStart(6, "0");
}

export function isUniqueStudentIdError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.includes("studentId");
  return typeof target === "string" && target.includes("studentId");
}

export type UniqueStudentIdOptions = {
  maxAttempts?: number;
  generate?: () => string;
  isConflict?: (error: unknown) => boolean;
};

/**
 * Run an account creation callback with a freshly generated Student ID,
 * retrying a bounded number of times when the unique constraint conflicts.
 */
export async function withUniqueStudentId<T>(
  create: (studentId: string) => Promise<T>,
  options: UniqueStudentIdOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 10;
  const generate = options.generate ?? (() => generateStudentId());
  const isConflict = options.isConflict ?? isUniqueStudentIdError;

  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await create(generate());
    } catch (error) {
      if (!isConflict(error)) throw error;
      lastError = error;
    }
  }
  throw lastError ?? new Error("Could not allocate a unique Student ID");
}
