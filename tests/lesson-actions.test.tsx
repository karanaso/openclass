// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LessonActions } from "@/components/admin/lesson-actions";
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

function okResponse() {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function renderActions(status: string) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LessonActions lessonId="lesson-1" lessonTitle="Cell biology" status={status} />
    </NextIntlClientProvider>,
  );
}

describe("LessonActions confirmation dialogs", () => {
  it("deletes a lesson only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    renderActions("READY");

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.getByTestId("lesson-action-dialog-title")).toHaveTextContent("Delete “Cell biology”?");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("lesson-action-dialog-confirm"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/lessons/lesson-1", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    });
    await waitFor(() => expect(screen.queryByTestId("lesson-action-dialog")).not.toBeInTheDocument());
  });

  it("does not delete when the dialog is cancelled", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderActions("READY");

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByTestId("lesson-action-dialog-cancel"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId("lesson-action-dialog")).not.toBeInTheDocument();
  });

  it("regenerates a ready lesson only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    renderActions("READY");

    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));

    expect(screen.getByTestId("lesson-action-dialog-description")).toHaveTextContent(
      "Manual card and question edits will be lost",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("lesson-action-dialog-confirm"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/lessons/lesson-1/retry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: undefined,
      }),
    );
  });

  it("retries a failed lesson only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    renderActions("FAILED");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("lesson-action-dialog-confirm"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/lessons/lesson-1/retry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: undefined,
      }),
    );
  });

  it("cancels a processing lesson only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    renderActions("QUEUED");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByTestId("lesson-action-dialog-description")).toHaveTextContent(
      "in-flight generation will be discarded",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("lesson-action-dialog-confirm"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/lessons/lesson-1/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: undefined,
      }),
    );
  });

  it("keeps the dialog open with an error when the action fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "internal_error" } }), {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderActions("READY");

    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    fireEvent.click(screen.getByTestId("lesson-action-dialog-confirm"));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Error"));
    expect(screen.getByTestId("lesson-action-dialog")).toBeInTheDocument();
  });
});
