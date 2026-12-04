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
