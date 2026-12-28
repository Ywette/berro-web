"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useDictionary } from "@/components/i18n/locale-provider";
import { excursionLogoSrc } from "@/lib/content/managed-excursion";
import { isVideoMedia } from "@/lib/excursions/video";

const labels = {
  lv: ["Attēls", "Apturēt slaidrādi", "Turpināt slaidrādi"],
  en: ["Photo", "Pause slideshow", "Resume slideshow"],
  fr: ["Photo", "Mettre le diaporama en pause", "Reprendre le diaporama"],
  ru: ["Фото", "Приостановить показ", "Продолжить показ"],
};

const WIDE_SCREEN = "(min-width: 1024px)";

function onWidthChange(notify: () => void) {
  const query = window.matchMedia(WIDE_SCREEN);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * A row of photos and videos with four places (two on narrow screens). Fewer items
 * sit in the middle at that size; a full row moves one item to the left at a time.
 */
export function ExcursionGallery({ media, photoAlts }: {
  media: string[];
  photoAlts: Record<string, string>;
}) {
  const [photo, pause, resume] = labels[useDictionary().locale];
  const count = media.length;
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const wideScreen = useSyncExternalStore(onWidthChange, () => window.matchMedia(WIDE_SCREEN).matches, () => true);
  const places = wideScreen ? 4 : 2;
  const sliding = count >= places;

  useEffect(() => {
    if (paused || !sliding || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      setAnimate(true);
      setIndex((current) => (current >= count ? 1 : current + 1));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [count, index, paused, sliding]);

  if (!count) return <div className="absolute inset-0 bg-[#242426]" />;

  // The first items are repeated at the end so the loop has no gap.
  const tiles = sliding ? [...media, ...media.slice(0, places)] : media;

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#141418]">
      <div
        style={{ transform: sliding ? `translateX(calc(${index} * -100% / var(--visible)))` : undefined }}
        className={`collage-row flex h-full [--visible:2] lg:[--visible:4] ${sliding ? "" : "justify-center"} ${
          animate ? "transition-transform duration-700 ease-in-out motion-reduce:transition-none" : ""
        }`}
        onTransitionEnd={(event) => {
          // Jump from the repeated items back to the real start, without moving visibly.
          if (event.target !== event.currentTarget || index < count) return;
          setAnimate(false);
          setIndex(0);
        }}
      >
        {tiles.map((src, position) => (
          <div
            key={position}
            aria-hidden={position >= count || undefined}
            className="collage-tile relative h-full shrink-0 basis-[calc(100%/var(--visible))]"
          >
            {isVideoMedia(src) ? (
              <video src={src} muted loop autoPlay playsInline preload="metadata" className="h-full w-full object-cover" />
            ) : (
              <Image src={src} alt={photoAlts[src] ?? ""} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
            )}
          </div>
        ))}
      </div>

      {count >= 4 && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 w-[22%] max-w-24 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-black/85 px-2 py-1.5 shadow-md">
          <Image src={excursionLogoSrc.dark} alt="" width={352} height={112} className="h-auto w-full" />
        </div>
      )}

      {sliding && (
        <div className="absolute bottom-2 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap justify-center rounded-full bg-black/55 px-1 text-white">
          {media.map((src, position) => (
            <button
              key={src}
              type="button"
              aria-label={`${photo} ${position + 1} / ${count}`}
              aria-current={position === index % count ? "true" : undefined}
              className="grid h-9 w-7 cursor-pointer place-items-center"
              onClick={() => {
                setAnimate(true);
                setIndex(position);
              }}
            >
              <span className={`size-2.5 rounded-full bg-white ${position === index % count ? "" : "opacity-55"}`} />
            </button>
          ))}
          <button type="button" aria-label={paused ? resume : pause} onClick={() => setPaused(!paused)}
            className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-white/15 motion-reduce:hidden">
            <svg viewBox="0 0 16 16" className="size-3.5 fill-current" aria-hidden="true">
              <path d={paused ? "M4 2L14 8L4 14Z" : "M3 2h3v12H3zM10 2h3v12h-3z"} />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
