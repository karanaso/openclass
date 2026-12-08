import type { PrismaClient, StudentAccount } from "@prisma/client";
import { AppError } from "@/lib/errors";
import {
  displaySchoolName,
  displayStudentName,
  isValidSchoolName,
  isValidStudentName,
  normalizeStudentName,
} from "@/lib/names";
import { generateStudentPin, withUniqueStudentId } from "@/lib/student-codes";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  assertStudentLoginAllowed,
  clearStudentLoginFailures,
  recordStudentLoginFailure,
  type RateLimitStore,
} from "@/server/auth/rate-limit";
import { prisma as defaultPrisma } from "@/server/db";

export type CreateStudentAccountInput = {
  name: string;
  school: string;
};

export type CreateStudentAccountOptions = {
  generatePin?: () => string;
  generateId?: () => string;
  maxIdAttempts?: number;
};

export type CreatedStudentAccount = {
  account: StudentAccount;
  pin: string;
};

export type LoginStudentAccountInput = {
  studentId: string;
  pin: string;
  ip: string;
};

export type LoginStudentAccountOptions = {
  store?: RateLimitStore;
};

export async function createStudentAccount(
  input: CreateStudentAccountInput,
  db: PrismaClient = defaultPrisma,
  options: CreateStudentAccountOptions = {},
): Promise<CreatedStudentAccount> {
  if (!isValidStudentName(input.name)) {
    throw new AppError("invalid_name", "Enter a name of up to 80 characters", 422);
  }
  if (!isValidSchoolName(input.school)) {
    throw new AppError("invalid_school", "Enter a school of up to 120 characters", 422);
  }

  const name = displayStudentName(input.name);
  const school = displaySchoolName(input.school);
  const normalizedName = normalizeStudentName(name);
  const pin = (options.generatePin ?? generateStudentPin)();
  const pinHash = await hashPassword(pin);

  const account = await withUniqueStudentId(
    (studentId) =>
      db.studentAccount.create({
        data: { studentId, pinHash, name, normalizedName, school },
      }),
    {
      generate: options.generateId,
      maxAttempts: options.maxIdAttempts,
    },
  );

  return { account, pin };
}

export async function loginStudentAccount(
  input: LoginStudentAccountInput,
  db: PrismaClient = defaultPrisma,
  options: LoginStudentAccountOptions = {},
): Promise<StudentAccount> {
  const studentId = input.studentId.trim();
  const pin = input.pin.trim();

  await assertStudentLoginAllowed(input.ip, studentId, options.store);

  const account = await db.studentAccount.findUnique({ where: { studentId } });
  const verified = account ? await verifyPassword(account.pinHash, pin) : false;
  if (!account || !verified) {
    await recordStudentLoginFailure(input.ip, studentId, options.store);
    throw new AppError("invalid_credentials", "Invalid Student ID or PIN", 401);
  }

  await clearStudentLoginFailures(input.ip, studentId, options.store);
  return db.studentAccount.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });
}
