// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/auth/login-form";
import en from "../messages/en.json";

const replace = vi.fn();
const refresh = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderForm(inviteToken?: string) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LoginForm inviteToken={inviteToken} />
    </NextIntlClientProvider>,
  );
}

describe("LoginForm", () => {
  it("submits username, password, confirmation, and invite token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderForm("invite-token");

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "maria" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "correct-horse" } });
    fireEvent.click(screen.getByTestId("login-submit"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(JSON.parse(String(init.body))).toEqual({
      username: "maria",
      password: "correct-horse",
      confirmPassword: "correct-horse",
      inviteToken: "invite-token",
    });
    expect(replace).toHaveBeenCalledWith("/admin");
  });

  it("shows the registration-disabled message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "registration_disabled" } }), {
          status: 403,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm();

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "newuser" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "correct-horse" } });
    fireEvent.click(screen.getByTestId("login-submit"));

    expect(
      await screen.findByText(/Registration is currently closed/),
    ).toBeInTheDocument();
  });

  it("shows the invalid-invite message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "invalid_invite" } }), {
          status: 422,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    renderForm("bad-token");

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "newuser" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "correct-horse" } });
    fireEvent.click(screen.getByTestId("login-submit"));

    expect(await screen.findByText(/invite link is not valid/)).toBeInTheDocument();
  });
});
