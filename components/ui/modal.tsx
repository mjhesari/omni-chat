"use client";

import type { KeyboardEvent, PointerEvent, ReactNode, RefObject } from "react";

export function Modal({
  dialogRef,
  labelledBy,
  className = "",
  children,
  onClose,
  dismissible = true,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  labelledBy: string;
  className?: string;
  children: ReactNode;
  onClose?: () => void;
  dismissible?: boolean;
}) {
  function containKeyboardFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) {
      event.preventDefault();
      event.currentTarget.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function closeOnBackdrop(event: PointerEvent<HTMLDialogElement>) {
    if (!dismissible) return;
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    ) {
      event.currentTarget.close();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className={className}
      onPointerDown={closeOnBackdrop}
      onKeyDown={containKeyboardFocus}
      onClose={onClose}
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
    >
      {children}
    </dialog>
  );
}
