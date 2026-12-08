// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearStudentIdentity,
  readStudentIdentity,
  STUDENT_IDENTITY_STORAGE_KEY,
  writeStudentIdentity,
} from "@/lib/student-identity";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("student identity storage", () => {
  it("round-trips a normalized identity", () => {
    writeStudentIdentity({ name: "  Μαρία   Παπαδοπούλου ", school: "  1ο   Γυμνάσιο " });

    expect(readStudentIdentity()).toEqual({
      name: "Μαρία Παπαδοπούλου",
      school: "1ο Γυμνάσιο",
    });
  });

  it("round-trips an optional Student ID without storing a PIN", () => {
    writeStudentIdentity({ name: "Maria", school: "School", studentId: "12345678" });

    expect(readStudentIdentity()).toEqual({
      name: "Maria",
      school: "School",
      studentId: "12345678",
    });
    expect(window.localStorage.getItem(STUDENT_IDENTITY_STORAGE_KEY)).not.toContain("pin");
  });

  it("drops an invalid Student ID but keeps the name and school", () => {
    window.localStorage.setItem(
      STUDENT_IDENTITY_STORAGE_KEY,
      JSON.stringify({ name: "Maria", school: "School", studentId: "abc" }),
    );

    expect(readStudentIdentity()).toEqual({ name: "Maria", school: "School" });
  });

  it("does not write an invalid Student ID", () => {
    writeStudentIdentity({ name: "Maria", school: "School", studentId: "123" });

    expect(readStudentIdentity()).toEqual({ name: "Maria", school: "School" });
  });

  it("returns null when no identity is stored", () => {
    expect(readStudentIdentity()).toBeNull();
  });

  it("ignores malformed and incomplete records", () => {
    for (const raw of [
      "not json",
      "[]",
      '"Maria"',
      "{}",
      JSON.stringify({ name: "Maria" }),
      JSON.stringify({ name: 1, school: "School" }),
      JSON.stringify({ name: "", school: "School" }),
      JSON.stringify({ name: "Maria", school: "   " }),
      JSON.stringify({ name: "a".repeat(81), school: "School" }),
      JSON.stringify({ name: "Maria", school: "a".repeat(121) }),
    ]) {
      window.localStorage.setItem(STUDENT_IDENTITY_STORAGE_KEY, raw);
      expect(readStudentIdentity(), raw).toBeNull();
    }
  });

  it("does not write empty or oversized values", () => {
    writeStudentIdentity({ name: "   ", school: "School" });
    writeStudentIdentity({ name: "Maria", school: "a".repeat(121) });

    expect(window.localStorage.getItem(STUDENT_IDENTITY_STORAGE_KEY)).toBeNull();
  });

  it("clears a stored identity", () => {
    writeStudentIdentity({ name: "Maria", school: "School" });
    clearStudentIdentity();

    expect(window.localStorage.getItem(STUDENT_IDENTITY_STORAGE_KEY)).toBeNull();
  });

  it("stays quiet when storage calls throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStudentIdentity()).toBeNull();
    vi.restoreAllMocks();

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    expect(() => writeStudentIdentity({ name: "Maria", school: "School" })).not.toThrow();
    vi.restoreAllMocks();

    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => clearStudentIdentity()).not.toThrow();
  });

  it("does nothing without a browser window", () => {
    vi.stubGlobal("window", undefined);

    expect(readStudentIdentity()).toBeNull();
    expect(() => writeStudentIdentity({ name: "Maria", school: "School" })).not.toThrow();
    expect(() => clearStudentIdentity()).not.toThrow();
  });
});
