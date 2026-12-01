// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdmin } from "@/components/admin/account-admin";
import en from "../messages/en.json";

const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

type TestInvite = {
  id: string;
  createdAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  usedByUsername: string | null;
  status: "pending" | "used" | "revoked";
  canCopyLink: boolean;
};

function invite(overrides: Partial<TestInvite> = {}): TestInvite {
  return {
    id: "invite-1",
    createdAt: "2026-11-30T10:00:00.000Z",
    usedAt: null,
    revokedAt: null,
    usedByUsername: null,
    status: "pending",
    canCopyLink: true,
    ...overrides,
  };
}

function renderAdmin(invites: TestInvite[]) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AccountAdmin
        initialUsers={[
          {
            id: "admin-1",
            username: "admin",
            createdAt: "2026-11-30T09:00:00.000Z",
            disabledAt: null,
            status: "active",
            isSuperAdmin: true,
          },
        ]}
        initialRegistrationEnabled
        initialInvites={invites}
      />
    </NextIntlClientProvider>,
  );
}

describe("AccountAdmin invite copy link", () => {
  it("copies the original URL returned by the link endpoint", async () => {
    const url = "http://localhost:3000/el/login?invite=abc123";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderAdmin([invite()]);

    fireEvent.click(screen.getByTestId("copy-invite-invite-1"));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/invites/invite-1/link"),
    );
    expect(writeText).toHaveBeenCalledWith(url);
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("disables copy for a legacy pending invite", () => {
    renderAdmin([
      invite({ id: "legacy-1", canCopyLink: false }),
    ]);

    const button = screen.getByTestId("copy-invite-legacy-1");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", expect.stringContaining("predates link recovery"));
  });

  it("shows no copy action for a used invite", () => {
    renderAdmin([
      invite({ id: "used-1", status: "used", usedAt: "2026-11-30T11:00:00.000Z", canCopyLink: false }),
    ]);

    expect(screen.queryByTestId("copy-invite-used-1")).not.toBeInTheDocument();
  });

  it("shows the unavailable message when the endpoint cannot decrypt", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "invite_link_unavailable" } }), {
          status: 409,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderAdmin([invite()]);

    fireEvent.click(screen.getByTestId("copy-invite-invite-1"));

    expect(
      await screen.findByText(/predates link recovery/),
    ).toBeInTheDocument();
  });
});
