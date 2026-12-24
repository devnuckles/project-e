"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { BUTTON_CLASSES, ErrorBanner, GhostButton, PrimaryButton, usePresence } from "./ui";

// Minimal, keyboard-operable, focus-trapped confirmation modal — used for
// every "this immediately signs them out everywhere" staff-management action
// (specs/staff-management.md: role change, deactivate, force-TOTP-reset).
// Scales in from 0.96 with a fade (250ms ease-out) and reverses on close (150ms ease-in).
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  pending = false,
  error,
  onConfirm,
  onClose,
  children,
  confirmDisabled = false,
  destructive = false,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
  /** Optional extra content rendered between the description and the error banner — e.g. order-management's cancel-reason text field (specs/order-management.md #5). */
  children?: ReactNode;
  /** Disables Confirm without disabling the whole dialog — e.g. until a required field (the cancel reason) is filled in. */
  confirmDisabled?: boolean;
  /** Styles Confirm as a destructive action instead of the brand primary. */
  destructive?: boolean;
}) {
  const { mounted, visible } = usePresence(open);
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open || !mounted) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    // Default focus goes to Cancel, not Confirm — this is always a
    // destructive/force-logout action, so the safer key-repeat default wins.
    cancelRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables || focusables.length === 0) return;
      const list = Array.from(focusables);
      // Non-null: list.length === focusables.length > 0, both indices are in range.
      const first = list[0]!;
      const last = list[list.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [open, mounted, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-inverse/60 px-4 py-6 transition-opacity ${visible ? "opacity-100 duration-[250ms] ease-out" : "opacity-0 duration-150 ease-in"}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={`w-full max-w-sm rounded-2xl bg-card p-6 shadow-xl transition-[opacity,transform] ${visible ? "scale-100 opacity-100 duration-[250ms] ease-out" : "scale-[0.96] opacity-0 duration-150 ease-in"}`}
      >
        <h2 id={titleId} className="font-heading text-base font-semibold text-foreground">
          {title}
        </h2>
        <div id={descriptionId} className="mt-2 text-sm text-muted-foreground">
          {description}
        </div>
        {children ? <div className="mt-4">{children}</div> : null}
        {error ? (
          <div className="mt-3">
            <ErrorBanner message={error} />
          </div>
        ) : null}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <GhostButton ref={cancelRef} type="button" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </GhostButton>
          {destructive ? (
            <button
              type="button"
              disabled={confirmDisabled || pending}
              onClick={onConfirm}
              className={`${BUTTON_CLASSES.primary} bg-destructive text-destructive-foreground hover:bg-destructive/90`}
            >
              {pending ? "Please wait…" : confirmLabel}
            </button>
          ) : (
            <PrimaryButton type="button" pending={pending} disabled={confirmDisabled} onClick={onConfirm}>
              {confirmLabel}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}
