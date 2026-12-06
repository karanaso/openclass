// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareLinkManager } from "@/components/admin/share-link-manager";
import en from "../messages/en.json";

const refresh = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}));

const link = {
  id: "link-1",
  token: "token-1",
  expiresAt: null,
  revokedAt: null,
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
      <ShareLinkManager lessonId="lesson-1" initialLinks={[link]} />
    </NextIntlClientProvider>,
  );
}

describe("ShareLinkManager revocation", () => {
  it("revokes a share link only after confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ link: { revokedAt: "2026-12-02T10:00:00.000Z" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderManager();

    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));

    expect(screen.getByTestId("revoke-share-link-dialog-description")).toHaveTextContent(
      "Students using this link will lose access",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("revoke-share-link-dialog-confirm"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/share-links/link-1", { method: "DELETE" }),
    );
    await waitFor(() => expect(screen.getByText("Revoked")).toBeInTheDocument());
    expect(screen.queryByTestId("revoke-share-link-dialog")).not.toBeInTheDocument();
  });

  it("leaves the link active when revocation is cancelled", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderManager();

    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    fireEvent.click(screen.getByTestId("revoke-share-link-dialog-cancel"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Revoke" })).toBeInTheDocument();
  });
});
