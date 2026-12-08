import { describe, expect, it, vi } from "vitest";
import {
  generateStudentId,
  generateStudentPin,
  STUDENT_ID_MAX,
  STUDENT_ID_MIN,
  STUDENT_PIN_MAX,
  STUDENT_PIN_MIN,
  withUniqueStudentId,
} from "@/lib/student-codes";

describe("student code generation", () => {
  it("generates an 8-digit Student ID in range", () => {
    const value = generateStudentId();
    expect(value).toMatch(/^\d{8}$/);
    expect(Number(value)).toBeGreaterThanOrEqual(STUDENT_ID_MIN);
    expect(Number(value)).toBeLessThan(STUDENT_ID_MAX);
  });

  it("generates a 6-digit PIN in range", () => {
    const value = generateStudentPin();
    expect(value).toMatch(/^\d{6}$/);
    expect(Number(value)).toBeGreaterThanOrEqual(STUDENT_PIN_MIN);
    expect(Number(value)).toBeLessThan(STUDENT_PIN_MAX);
  });

  it("uses the injected random source", () => {
    expect(generateStudentId(() => STUDENT_ID_MIN)).toBe(String(STUDENT_ID_MIN));
    expect(generateStudentPin(() => STUDENT_PIN_MIN)).toBe(String(STUDENT_PIN_MIN));
  });

  it("rejects an out-of-range random source", () => {
    expect(() => generateStudentId(() => -1)).toThrow(RangeError);
    expect(() => generateStudentPin(() => STUDENT_PIN_MAX)).toThrow(RangeError);
  });
});

describe("unique Student ID allocation", () => {
  it("retries a collision and returns the first successful result", async () => {
    const ids = ["11111111", "22222222", "33333333"];
    const create = vi.fn(async (studentId: string) => studentId);
    create.mockRejectedValueOnce(new Error("collision"));

    const result = await withUniqueStudentId(create, {
      generate: () => ids.shift()!,
      isConflict: (error) => (error as Error).message === "collision",
    });

    expect(result).toBe("22222222");
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenNthCalledWith(1, "11111111");
    expect(create).toHaveBeenNthCalledWith(2, "22222222");
  });

  it("stops after the configured number of attempts", async () => {
    const create = vi.fn(async () => {
      throw new Error("collision");
    });

    await expect(
      withUniqueStudentId(create, {
        maxAttempts: 3,
        generate: () => "12345678",
        isConflict: () => true,
      }),
    ).rejects.toThrow("collision");
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("does not retry unrelated errors", async () => {
    const create = vi.fn(async () => {
      throw new Error("other");
    });

    await expect(
      withUniqueStudentId(create, {
        generate: () => "12345678",
        isConflict: () => false,
      }),
    ).rejects.toThrow("other");
    expect(create).toHaveBeenCalledTimes(1);
  });
});
