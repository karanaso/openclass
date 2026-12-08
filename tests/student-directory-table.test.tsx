// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { StudentDirectoryTable } from "@/components/admin/student-directory-table";
import en from "../messages/en.json";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const classes = [{ id: "class-1", name: "Biology" }];

describe("StudentDirectoryTable", () => {
  it("renders account students with their Student ID and results links", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <StudentDirectoryTable
          students={[
            {
              key: "account-1",
              studentId: "12345678",
              name: "Maria",
              school: "School A",
              attempts: 2,
              lessons: 1,
              average: 80,
              classes,
            },
          ]}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Maria")).toBeInTheDocument();
    expect(screen.getByText("12345678")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Biology" })).toHaveAttribute(
      "href",
      "/admin/classes/class-1/results?studentId=12345678",
    );
  });

  it("renders guest students without a Student ID", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <StudentDirectoryTable
          students={[
            {
              key: "name:nikos",
              studentId: null,
              name: "Nikos",
              school: "School B",
              attempts: 1,
              lessons: 1,
              average: 50,
              classes,
            },
          ]}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Nikos")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Biology" })).toHaveAttribute(
      "href",
      "/admin/classes/class-1/results",
    );
  });
});
