// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassManager } from "@/components/admin/class-manager";
import type { ClassSummary } from "@/types/admin";
import en from "../messages/en.json";

const refresh = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
  Link: ({ children }: { children: ReactNode }) => children,
}));

const classroom: ClassSummary = {
  id: "class-1",
  name: "Biology",
  description: null,
  color: "#2563eb",
  position: 0,
  lessonCount: 2,
  createdAt: "2026-12-01T09:00:00.000Z",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderManager() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ClassManager initialClasses={[classroom]} />
    </NextIntlClientProvider>,
  );
}

describe("ClassManager deletion", () => {
  it("asks for confirmation before deleting a class", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderManager();

    fireEvent.click(screen.getByTestId("delete-class-class-1"));

    expect(screen.getByTestId("delete-class-dialog")).toBeInTheDocument();
    expect(screen.getByTestId("delete-class-dialog-title")).toHaveTextContent("Delete “Biology”?");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("delete-class-dialog-confirm"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/classes/class-1", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    });
    await waitFor(() => expect(screen.queryByTestId("class-card-class-1")).not.toBeInTheDocument());
    expect(screen.queryByTestId("delete-class-dialog")).not.toBeInTheDocument();
  });

  it("leaves the class unchanged when deletion is cancelled", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderManager();

    fireEvent.click(screen.getByTestId("delete-class-class-1"));
    fireEvent.click(screen.getByTestId("delete-class-dialog-cancel"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("class-card-class-1")).toBeInTheDocument();
  });

  it("keeps the dialog open and reports a failed deletion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "internal_error" } }), {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderManager();

    fireEvent.click(screen.getByTestId("delete-class-class-1"));
    fireEvent.click(screen.getByTestId("delete-class-dialog-confirm"));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Error"));
    expect(screen.getByTestId("delete-class-dialog")).toBeInTheDocument();
    expect(screen.getByTestId("class-card-class-1")).toBeInTheDocument();
  });
});
