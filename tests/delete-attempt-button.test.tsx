// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteAttemptButton } from "@/components/admin/delete-attempt-button";
import en from "../messages/en.json";

const refresh = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderButton() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <DeleteAttemptButton attemptId="attempt-1" studentName="Maria" />
    </NextIntlClientProvider>,
  );
}

describe("DeleteAttemptButton", () => {
  it("names the student and deletes only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderButton();

    fireEvent.click(screen.getByTestId("delete-attempt-attempt-1"));

    expect(screen.getByTestId("delete-attempt-dialog-description")).toHaveTextContent(
      "Delete Maria's attempt?",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("delete-attempt-dialog-confirm"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/attempts/attempt-1", { method: "DELETE" }),
    );
    await waitFor(() => expect(screen.queryByTestId("delete-attempt-dialog")).not.toBeInTheDocument());
  });

  it("does nothing when the attempt deletion is cancelled", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderButton();

    fireEvent.click(screen.getByTestId("delete-attempt-attempt-1"));
    fireEvent.click(screen.getByTestId("delete-attempt-dialog-cancel"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId("delete-attempt-dialog")).not.toBeInTheDocument();
  });

  it("keeps the dialog open and reports a failed deletion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "internal_error" } }), {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderButton();

    fireEvent.click(screen.getByTestId("delete-attempt-attempt-1"));
    fireEvent.click(screen.getByTestId("delete-attempt-dialog-confirm"));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Error"));
    expect(screen.getByTestId("delete-attempt-dialog")).toBeInTheDocument();
  });
});
