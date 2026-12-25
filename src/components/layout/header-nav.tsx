"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { NavLinks } from "@/components/layout/nav-links";
import { StaffNav } from "@/components/staff/staff-nav";

type NavLink = { href: string; label: string };

export function isStaffPath(pathname: string) {
  return (
    pathname.startsWith("/staff") ||
    pathname.startsWith("/employees") ||
    pathname.startsWith("/drivers")
  );
}

function subscribeScroll(update: () => void) {
  window.addEventListener("scroll", update, { passive: true });
  return () => window.removeEventListener("scroll", update);
}

export function HeaderFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const scrolled = useSyncExternalStore(subscribeScroll, () => window.scrollY > 24, () => false);
  const staff = isStaffPath(pathname);
  return (
    <header
      className={`sticky top-0 z-30 transition-colors ${staff ? "border-b border-chrome-line" : "public-header -mb-16 lg:-mb-20"} ${!staff && !scrolled ? "bg-transparent" : "bg-night/95 backdrop-blur-md"}`}
    >
      {children}
    </header>
  );
}

export function HeaderQuoteLink({ label }: { label: string }) {
  const pathname = usePathname();
  if (isStaffPath(pathname)) return null;

  return (
    <Link href="/#book" className="hidden whitespace-nowrap rounded-sm border border-white/35 px-5 py-2.5 font-medium text-white transition-colors hover:bg-white/10 sm:inline-flex">
      {label}
    </Link>
  );
}

export function HeaderNav({
  publicLinks,
  staffLinks,
  variant = "desktop",
}: {
  publicLinks: readonly NavLink[];
  staffLinks: readonly NavLink[];
  variant?: "desktop" | "mobile";
}) {
  const pathname = usePathname();

  if (isStaffPath(pathname)) {
    return <StaffNav links={staffLinks} />;
  }

  if (variant === "mobile") {
    return <NavLinks links={publicLinks} />;
  }

  return (
    <nav className="flex items-center gap-5 whitespace-nowrap text-white xl:gap-9" aria-label="Primary">
      <NavLinks links={publicLinks} />
    </nav>
  );
}

export function MobileMenu({
  publicLinks,
  staffLinks,
  menuLabel,
  closeLabel,
}: {
  publicLinks: readonly NavLink[];
  staffLinks: readonly NavLink[];
  menuLabel: string;
  closeLabel: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const onStaff = isStaffPath(pathname);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? closeLabel : menuLabel}
        onClick={() => setOpen((current) => !current)}
        className="grid h-9 w-9 place-items-center rounded-full border border-chrome-control text-ivory hover:border-chrome-control-hover"
      >
        {open ? <CloseIcon /> : <BurgerIcon />}
      </button>
      {open ? (
        <nav
          id={menuId}
          aria-label={menuLabel}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className="popup-enter-panel absolute inset-x-0 top-full border-b border-chrome-line bg-night px-4 py-4 shadow-lg"
        >
          {onStaff ? (
            <StaffNav links={staffLinks} />
          ) : (
            <div className="flex flex-col gap-3 text-base text-ivory/85">
              <NavLinks links={publicLinks} />
            </div>
          )}
        </nav>
      ) : null}
    </div>
  );
}

function BurgerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AccountMenu({ staffLabel }: { staffLabel: string }) {
  const pathname = usePathname();
  const onStaff = isStaffPath(pathname);

  return (
    <UserButton>
      <UserButton.MenuItems>
        <UserButton.Link label={onStaff ? "Berro Travel" : staffLabel}
          href={onStaff ? "/" : "/staff"} labelIcon={<span aria-hidden="true">↗</span>} />
      </UserButton.MenuItems>
    </UserButton>
  );
}

export function StaffModeGate({
  staff,
  public: publicContent,
}: {
  staff: React.ReactNode;
  public: React.ReactNode;
}) {
  const pathname = usePathname();
  return isStaffPath(pathname) ? staff : publicContent;
}
