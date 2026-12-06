// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { useState, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

afterEach(() => {
  vi.clearAllMocks();
});

function renderDialog(overrides: Partial<ComponentProps<typeof ConfirmDialog>> = {}) {
  const props = {
    open: true,
    title: "Delete this class?",
    description: "The class and its lessons will be removed.",
    confirmLabel: "Delete class",
    cancelLabel: "Cancel",
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  return { ...render(<ConfirmDialog {...props} />), props };
}

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        title="Delete this class?"
        description="The class and its lessons will be removed."
        confirmLabel="Delete class"
        cancelLabel="Cancel"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

describe("ConfirmDialog", () => {
  it("renders the title and description and focuses the safe action", () => {
    renderDialog();

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByTestId("confirm-dialog-title")).toHaveTextContent("Delete this class?");
    expect(screen.getByTestId("confirm-dialog-description")).toHaveTextContent(
      "The class and its lessons will be removed.",
    );
    expect(screen.getByTestId("confirm-dialog-cancel")).toHaveFocus();
  });

  it("runs the confirmed action once", () => {
    const { props } = renderDialog();

    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(props.onCancel).not.toHaveBeenCalled();
  });

  it("cancels without confirming", () => {
    const { props } = renderDialog();

    fireEvent.click(screen.getByTestId("confirm-dialog-cancel"));

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("treats Escape as cancel", () => {
    const { props } = renderDialog();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("treats a backdrop click as cancel", () => {
    const { props } = renderDialog();

    fireEvent.mouseDown(screen.getByTestId("confirm-dialog-overlay"));

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("does not dismiss while the action is pending", () => {
    const { props } = renderDialog({ pending: true, pendingLabel: "Deleting…" });

    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByTestId("confirm-dialog-cancel"));
    fireEvent.mouseDown(screen.getByTestId("confirm-dialog-overlay"));

    expect(props.onCancel).not.toHaveBeenCalled();
    expect(screen.getByTestId("confirm-dialog-confirm")).toBeDisabled();
    expect(screen.getByTestId("confirm-dialog-confirm")).toHaveTextContent("Deleting…");
  });

  it("disables confirmation until typed text matches exactly", () => {
    const { props } = renderDialog({
      confirmation: { label: "Type the username", value: "teacher" },
      confirmTestId: "confirm-delete-user",
      testId: "delete-dialog",
    });

    const confirm = screen.getByTestId("confirm-delete-user");
    const input = screen.getByTestId("delete-dialog-input");
    expect(confirm).toBeDisabled();

    fireEvent.change(input, { target: { value: "teach" } });
    expect(confirm).toBeDisabled();

    fireEvent.change(input, { target: { value: "teacher" } });
    expect(confirm).not.toBeDisabled();

    fireEvent.click(confirm);
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
  });

  it("shows an action error without closing", () => {
    renderDialog({ error: "Could not delete the class." });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not delete the class.");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("restores focus to the trigger after closing", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();

    fireEvent.click(trigger);
    expect(screen.getByTestId("confirm-dialog-cancel")).toHaveFocus();

    fireEvent.click(screen.getByTestId("confirm-dialog-cancel"));
    expect(trigger).toHaveFocus();
  });
});
