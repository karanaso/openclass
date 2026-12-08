// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NameEntryForm } from "@/components/student/name-entry-form";
import {
  readStudentIdentity,
  STUDENT_IDENTITY_STORAGE_KEY,
  writeStudentIdentity,
} from "@/lib/student-identity";
import en from "../messages/en.json";

const refresh = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  window.localStorage.clear();
});

function renderForm(props: { defaultName?: string; defaultSchool?: string } = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <NameEntryForm token="share-token" {...props} />
    </NextIntlClientProvider>,
  );
}

describe("NameEntryForm", () => {
  it("renders the school field above the name field and posts both", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    const school = screen.getByTestId("student-school");
    const name = screen.getByTestId("student-name");
    expect(school.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(school).toBeRequired();
    expect(school).toHaveAttribute("maxlength", "120");
    expect(name).toBeRequired();

    fireEvent.change(school, { target: { value: "1ο Γυμνάσιο" } });
    fireEvent.change(name, { target: { value: "Maria" } });
    fireEvent.click(screen.getByTestId("student-start"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/s/share-token/session");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Maria", school: "1ο Γυμνάσιο" });
  });

  it("prefills both fields from a saved identity after mount", async () => {
    writeStudentIdentity({ name: "Stored Maria", school: "Stored School" });
    renderForm({ defaultName: "Session Maria", defaultSchool: "Session School" });

    await waitFor(() => expect(screen.getByTestId("student-school")).toHaveValue("Stored School"));
    expect(screen.getByTestId("student-name")).toHaveValue("Stored Maria");
  });

  it("ignores an invalid stored identity and keeps the server defaults", async () => {
    window.localStorage.setItem(STUDENT_IDENTITY_STORAGE_KEY, "{not json");
    renderForm({ defaultName: "Session Maria", defaultSchool: "Session School" });

    await waitFor(() => expect(screen.getByTestId("student-school")).toHaveValue("Session School"));
    expect(screen.getByTestId("student-name")).toHaveValue("Session Maria");
  });

  it("stays usable when localStorage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, name: "Maria", school: "School" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.change(screen.getByTestId("student-school"), { target: { value: "School" } });
    fireEvent.change(screen.getByTestId("student-name"), { target: { value: "Maria" } });
    fireEvent.click(screen.getByTestId("student-start"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves the normalized identity returned by the session route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true, name: "Maria Papadopoulou", school: "1ο Γυμνάσιο" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm();

    fireEvent.change(screen.getByTestId("student-school"), { target: { value: "  1ο   Γυμνάσιο " } });
    fireEvent.change(screen.getByTestId("student-name"), { target: { value: "  Μαρία   Παπαδοπούλου " } });
    fireEvent.click(screen.getByTestId("student-start"));

    await waitFor(() =>
      expect(readStudentIdentity()).toEqual({
        name: "Maria Papadopoulou",
        school: "1ο Γυμνάσιο",
      }),
    );
  });

  it("falls back to the submitted values when the response body is unusable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("not json", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm();

    fireEvent.change(screen.getByTestId("student-school"), { target: { value: "  School  " } });
    fireEvent.change(screen.getByTestId("student-name"), { target: { value: "  Maria  " } });
    fireEvent.click(screen.getByTestId("student-start"));

    await waitFor(() => expect(readStudentIdentity()).toEqual({ name: "Maria", school: "School" }));
  });

  it("toggles the create-account and login panels without removing guest entry", () => {
    renderForm();

    expect(screen.getByTestId("student-start")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("student-account-create"));
    expect(screen.getByTestId("student-account-create-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("student-login-panel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("student-account-login"));
    expect(screen.getByTestId("student-login-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("student-account-create-panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("student-start")).toBeInTheDocument();
  });

  it("creates an account, shows the issued codes once, and remembers the Student ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          studentId: "12345678",
          pin: "654321",
          name: "Maria Papadopoulou",
          school: "1ο Γυμνάσιο",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.change(screen.getByTestId("student-school"), { target: { value: "1ο Γυμνάσιο" } });
    fireEvent.change(screen.getByTestId("student-name"), { target: { value: "Maria Papadopoulou" } });
    fireEvent.click(screen.getByTestId("student-account-create"));
    fireEvent.click(screen.getByTestId("student-account-create-submit"));

    expect(await screen.findByTestId("student-account-id")).toHaveTextContent("12345678");
    expect(screen.getByTestId("student-account-pin")).toHaveTextContent("654321");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/s/share-token/account/create");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Maria Papadopoulou", school: "1ο Γυμνάσιο" });
    expect(readStudentIdentity()).toEqual({
      name: "Maria Papadopoulou",
      school: "1ο Γυμνάσιο",
      studentId: "12345678",
    });

    fireEvent.click(screen.getByTestId("student-account-continue"));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(STUDENT_IDENTITY_STORAGE_KEY)).not.toContain("654321");
  });

  it("logs in with a Student ID and PIN and stores the identity", async () => {
    writeStudentIdentity({ name: "Maria", school: "School", studentId: "12345678" });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ ok: true, studentId: "12345678", name: "Maria", school: "School" }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.click(screen.getByTestId("student-account-login"));
    await waitFor(() => expect(screen.getByTestId("student-login-id")).toHaveValue("12345678"));
    fireEvent.change(screen.getByTestId("student-login-pin"), { target: { value: "654321" } });
    fireEvent.click(screen.getByTestId("student-login-submit"));

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/s/share-token/account/login");
    expect(JSON.parse(String(init.body))).toEqual({ studentId: "12345678", pin: "654321" });
    expect(readStudentIdentity()).toEqual({ name: "Maria", school: "School", studentId: "12345678" });
  });

  it("shows a generic error for invalid login credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "invalid_credentials" } }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm();

    fireEvent.click(screen.getByTestId("student-account-login"));
    fireEvent.change(screen.getByTestId("student-login-id"), { target: { value: "12345678" } });
    fireEvent.change(screen.getByTestId("student-login-pin"), { target: { value: "000000" } });
    fireEvent.click(screen.getByTestId("student-login-submit"));

    expect(await screen.findByText("The Student ID or PIN is incorrect.")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the school-specific error returned by the session route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "invalid_school" } }), {
          status: 422,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm();

    fireEvent.change(screen.getByTestId("student-school"), { target: { value: "School" } });
    fireEvent.change(screen.getByTestId("student-name"), { target: { value: "Maria" } });
    fireEvent.click(screen.getByTestId("student-start"));

    expect(await screen.findByText("Enter a school of up to 120 characters.")).toBeInTheDocument();
  });
});
