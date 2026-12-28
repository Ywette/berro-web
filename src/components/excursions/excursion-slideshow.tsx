"use client";

import Image from "next/image";
import { useState } from "react";
import { excursionPhotoAlt } from "@/lib/content/excursion-photo-alts";
import type { Locale } from "@/lib/i18n/locale";

const labels = {
  lv: ["Attēls", "Apturēt slaidrādi", "Turpināt slaidrādi"],
  en: ["Photo", "Pause slideshow", "Resume slideshow"],
  fr: ["Photo", "Mettre le diaporama en pause", "Reprendre le diaporama"],
  ru: ["Фото", "Приостановить показ", "Продолжить показ"],
};

export function ExcursionSlideshow({ images, locale }: { images: string[]; locale: Locale }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [photo, pause, resume] = labels[locale];

  return (
    <>
      {images.map((src, index) => (
        <Image key={src} src={src} alt={excursionPhotoAlt(src, locale)} aria-hidden={index !== active} fill sizes="100vw" loading="eager"
          className={`object-cover transition-opacity duration-[1100ms] motion-reduce:transition-none ${index === active ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute bottom-3 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap justify-center rounded-full bg-black/55 px-1 text-white">
        {images.map((src, index) => (
          <button key={src} type="button" aria-label={`${photo} ${index + 1} / ${images.length}`}
            aria-current={index === active ? "true" : undefined}
            className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/15"
            onClick={() => setActive(index)}
          >
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <circle cx="12" cy="12" r="4" fill="currentColor" opacity={index === active ? 1 : 0.55} />
              {index === active && (
                <circle cx="12" cy="12" r="9" pathLength="1" strokeDasharray="1"
                  transform="rotate(-90 12 12)" fill="none" stroke="currentColor" strokeWidth="2"
                  className="excursion-progress" style={{ animationPlayState: paused ? "paused" : "running" }}
                  onAnimationEnd={() => setActive((current) => (current + 1) % images.length)}
                />
              )}
            </svg>
          </button>
        ))}
        <button type="button" aria-label={paused ? resume : pause} onClick={() => setPaused(!paused)}
          className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 motion-reduce:hidden">
          <svg viewBox="0 0 16 16" className="size-4 fill-current" aria-hidden="true">
            <path d={paused ? "M4 2L14 8L4 14Z" : "M3 2h3v12H3zM10 2h3v12h-3z"} />
          </svg>
        </button>
      </div>
    </>
  );
}
