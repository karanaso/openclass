// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonSummary } from "@/components/student/lesson-summary";

afterEach(() => {
  cleanup();
});

describe("lesson summary", () => {
  it("renders multiple paragraphs separately", () => {
    render(<LessonSummary text={"First paragraph.\n\nSecond paragraph."} />);

    const paragraphs = screen.getByTestId("lesson-summary").querySelectorAll("p");
    expect(Array.from(paragraphs).map((paragraph) => paragraph.textContent)).toEqual([
      "First paragraph.",
      "Second paragraph.",
    ]);
  });

  it("renders a single paragraph without adding empty ones", () => {
    render(<LessonSummary text="A single paragraph." />);

    expect(screen.getByTestId("lesson-summary").querySelectorAll("p")).toHaveLength(1);
    expect(screen.getByText("A single paragraph.")).toBeInTheDocument();
  });

  it("renders HTML-like characters as plain text", () => {
    const { container } = render(
      <LessonSummary text={'<script>alert("x")</script> & <strong>text</strong>'} />,
    );

    expect(screen.getByText('<script>alert("x")</script> & <strong>text</strong>')).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("strong")).toBeNull();
  });
});
