import Image from "next/image";
import { EXCURSION_COLLAGE_PHOTO_COUNT, excursionLogoSrc } from "@/lib/content/managed-excursion";

type ExcursionCollageProps = {
  images: string[];
  alt: string;
  /** Alt text per photo, keyed by image source. */
  photoAlts?: Record<string, string>;
  className?: string;
  priority?: boolean;
  sizes?: string;
  unoptimized?: boolean;
  /** All photos side by side instead of a two-column grid. */
  row?: boolean;
};

export function ExcursionCollage({
  images,
  alt,
  photoAlts,
  className = "",
  priority = false,
  sizes = "(min-width: 1024px) 28vw, (min-width: 640px) 35vw, 90vw",
  unoptimized = false,
  row = false,
}: ExcursionCollageProps) {
  // Older seed entries repeat the cover in all four slots.
  const tiles = [...new Set(images.filter(Boolean))].slice(0, EXCURSION_COLLAGE_PHOTO_COUNT);
  const logo = tiles.length === 4 && (
    <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 w-[22%] max-w-24 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-black/85 px-2 py-1.5 shadow-md">
      <Image src={excursionLogoSrc.dark} alt="" width={352} height={112} className="h-auto w-full" />
    </div>
  );

  return (
    <div
      className={`relative overflow-hidden bg-[#242426] ${className}`}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
    >
      <div className={`absolute inset-0 ${row
        ? "collage-row grid auto-cols-fr grid-flow-col"
        : `grid grid-cols-2 ${tiles.length > 2 ? "grid-rows-2" : "grid-rows-1"}`}`}>
        {tiles.map((src, index) => (
          <div
            key={src}
            className={`collage-tile relative ${!row && tiles.length % 2 && index === tiles.length - 1 ? "col-span-2" : ""}`}
          >
            <Image
              src={src}
              alt={photoAlts?.[src] ?? ""}
              fill
              sizes={sizes}
              priority={priority && index < 2}
              unoptimized={unoptimized}
              className="object-cover"
            />
          </div>
        ))}
      </div>
      {logo}
    </div>
  );
}
