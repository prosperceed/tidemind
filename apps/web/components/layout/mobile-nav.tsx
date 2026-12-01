"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { t } from "@/lib/i18n";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";

/** Off-canvas navigation for small screens. Native dialog gives focus trapping and Escape to close. */
export function MobileNav() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="grid size-8 place-items-center rounded-md text-fg-muted hover:bg-white/[0.05] hover:text-fg lg:hidden"
        aria-label={t("common.menu")}
      >
        <Menu aria-hidden className="size-4.5" />
      </button>
      <dialog
        ref={dialogRef}
        aria-label={t("nav.primary")}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-ink-900 p-0 text-fg backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Logo />
          <button
            type="button"
            onClick={close}
            className="grid size-8 place-items-center rounded-md text-fg-muted hover:bg-white/[0.05] hover:text-fg"
            aria-label={t("common.close")}
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <div className="p-3">
          <NavLinks onNavigate={close} />
        </div>
      </dialog>
    </>
  );
}
