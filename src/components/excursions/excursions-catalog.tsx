"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ExcursionCollage } from "@/components/excursions/excursion-collage";
import { RevealList } from "@/components/ui/reveal-list";
import { formatDate } from "@/lib/content/format-date";
import {
  excursionRegions,
  type ExcursionRegion,
} from "@/lib/content/excursions";

export type ExcursionCardData = {
  slug: string;
  href: string;
  title: string;
  route: string;
  duration: string;
  cta: string;
  images: string[];
  photoAlts: Record<string, string>;
  regions?: ExcursionRegion[];
  isActive: boolean;
  plannedDate?: string;
  /** Preformatted "from €X" label when a price is set. */
  priceLabel?: string;
};

type ExcursionsCatalogProps = {
  items: ExcursionCardData[];
  filterLabel: string;
  filterAll: string;
  filterEmpty: string;
  filterRegistrationOpen: string;
  applyForLabel: string;
  durationLabel: string;
  regionLabels: Record<ExcursionRegion, string>;
};

type CatalogFilterProps = {
  group: string;
  label: string;
  allLabel?: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
};

function FilterDropdown({ group, label, highlight, selection, children }: {
  group: string;
  label: string;
  highlight?: boolean;
  selection?: ReactNode;
  children: ReactNode;
}) {
  const dropdownRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      const dropdown = dropdownRef.current;
      if (dropdown?.open && event.target instanceof Node && !dropdown.contains(event.target)) {
        dropdown.open = false;
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  return (
    <div className="relative z-10 min-w-0 flex-1 basis-44 sm:first:flex-[2] has-[details[open]]:z-20">
      <details
        ref={dropdownRef}
        name={group}
        className={`excursion-filter group ${highlight ? "excursion-filter-steady" : ""}`}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-sm border border-white/35 bg-card px-4 py-4 text-base font-medium text-ivory hover:border-white/40 [&::-webkit-details-marker]:hidden">
          {label}
          <svg viewBox="0 0 16 16" className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true">
            <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <fieldset
          aria-label={label}
          className="excursion-filter-options absolute inset-x-0 top-full mt-1 grid max-h-64 min-w-0 gap-1 overflow-y-auto rounded-xl border border-white/20 bg-[#141418] p-2 shadow-xl"
        >
          {children}
        </fieldset>
      </details>
      {selection}
    </div>
  );
}

function CatalogFilter({ group, label, allLabel, options, selected, onChange }: CatalogFilterProps) {
  const selectedOptions = options.filter(({ value }) => selected.includes(value));
  return (
    <FilterDropdown
      group={group}
      label={label}
      selection={selectedOptions.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-sm font-semibold text-ivory">
          {selectedOptions.map((option) => <li key={option.value}>{option.label}</li>)}
        </ul>
      )}
    >
      {allLabel && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="rounded-lg px-2 py-1.5 text-left text-sm text-mist hover:bg-white/10"
        >
          {allLabel}
        </button>
      )}
      {options.map(({ value, label: optionLabel }) => (
        <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ivory hover:bg-white/10">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-burgundy"
            checked={selected.includes(value)}
            onChange={(event) => onChange(event.target.checked
              ? [...selected, value]
              : selected.filter((choice) => choice !== value))}
          />
          {optionLabel}
        </label>
      ))}
    </FilterDropdown>
  );
}

export function ExcursionsCatalog({
  items,
  filterLabel,
  filterAll,
  filterEmpty,
  filterRegistrationOpen,
  applyForLabel,
  durationLabel,
  regionLabels,
}: ExcursionsCatalogProps) {
  const filterGroup = useId();
  const [regions, setRegions] = useState<string[]>([]);
  const openRegistrations = items
    .filter((item) => item.isActive)
    // Soonest first; excursions without a date go last.
    .sort((a, b) => (a.plannedDate ?? "9999").localeCompare(b.plannedDate ?? "9999"));
  const visible = items.filter((item) =>
    !regions.length || item.regions?.some((value) => regions.includes(value)),
  );

  return (
    <div className="grid gap-6">
      <div className="flex max-w-3xl flex-wrap items-start gap-x-3 gap-y-2">
        <CatalogFilter
          group={filterGroup}
          label={filterLabel}
          allLabel={filterAll}
          options={excursionRegions.map((value) => ({ value, label: regionLabels[value] }))}
          selected={regions}
          onChange={setRegions}
        />
        {openRegistrations.length > 0 && (
          <FilterDropdown group={filterGroup} label={filterRegistrationOpen} highlight>
            <ul className="grid gap-1">
              {openRegistrations.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`${item.href}#booking`}
                    className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ivory hover:bg-white/10"
                  >
                    <span className="min-w-0">{item.title}</span>
                    {item.plannedDate && (
                      <time className="shrink-0 text-champagne" dateTime={item.plannedDate}>{formatDate(item.plannedDate)}</time>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </FilterDropdown>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-[#141418] px-6 py-10 text-sm text-mist">
          {filterEmpty}
        </p>
      ) : (
        <RevealList className="grid gap-4">
          {visible.map((excursion) => (
            <article
              key={excursion.slug}
              className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418] transition-colors hover:border-champagne/60"
            >
              <div className="flex h-full flex-1 flex-col">
                <div className="flex h-full min-h-0 flex-col px-6 py-7 sm:px-7 sm:py-8">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 text-2xl font-medium tracking-wide text-ivory uppercase sm:text-3xl">
                      {excursion.title}
                    </h2>
                    {excursion.priceLabel && (
                      <p className="shrink-0 rounded-full bg-night/90 px-3 py-1.5 text-sm font-semibold text-ivory">
                        {excursion.priceLabel}
                      </p>
                    )}
                  </div>
                  {excursion.route ? (
                    <p className="mt-3 text-sm font-medium tracking-wide text-champagne/90 uppercase">
                      {excursion.route}
                    </p>
                  ) : null}
                  <p className="mt-3 text-sm leading-6 text-mist">{durationLabel}: {excursion.duration}</p>
                  <div className="mt-auto flex flex-wrap items-end gap-x-3 gap-y-2 pt-7">
                    <Link
                      href={excursion.href}
                      aria-label={`${excursion.cta}: ${excursion.title}`}
                      className="inline-flex h-11 items-center justify-center rounded-full border border-white/35 px-5 text-sm font-semibold text-ivory transition after:absolute after:inset-0 after:z-10 after:content-[''] hover:border-white/60 hover:bg-white/5 focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-champagne"
                    >
                      {excursion.cta}
                    </Link>
                    {excursion.isActive && excursion.plannedDate && (
                      <Link
                        href={`${excursion.href}#booking`}
                        className="order-button relative z-20 ml-auto text-[0.625rem]/4 sm:px-5 sm:text-[0.625rem]/4"
                      >
                        <span>
                          {applyForLabel}
                          <time className="block" dateTime={excursion.plannedDate}>{formatDate(excursion.plannedDate)}</time>
                        </span>
                      </Link>
                    )}
                  </div>
                </div>

                <div
                  className="relative h-32 shrink-0 overflow-hidden sm:h-48 lg:h-64"
                >
                  <ExcursionCollage
                    images={excursion.images}
                    alt=""
                    photoAlts={excursion.photoAlts}
                    row
                    className="absolute inset-0 h-full w-full"
                    sizes="(min-width: 1280px) 310px, 25vw"
                  />
                </div>
              </div>
            </article>
          ))}
        </RevealList>
      )}
    </div>
  );
}
