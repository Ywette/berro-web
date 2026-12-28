import { PageHero } from "@/components/layout/page-hero";
import { excursionPhotoAlt } from "@/lib/content/excursion-photo-alts";
import { excursionMedia } from "@/lib/excursions/video";
import { excursionCoverImage, upcomingExcursionDate } from "@/lib/content/managed-excursion";
import { formatExcursionDuration } from "@/lib/excursions/format-duration";
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ExcursionsCatalog,
  type ExcursionCardData,
} from "@/components/excursions/excursions-catalog";
import { formatEuro } from "@/lib/content/format-price";
import { listManagedExcursions } from "@/lib/data/managed-excursions";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { pickLocalizedText } from "@/lib/i18n/localized-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: dictionary.nav.excursions };
}

export default function ExcursionsPage() {
  return (
    <Suspense fallback={<section className="mx-auto max-w-7xl px-5 py-12 md:py-14" />}>
      <ExcursionsCatalogSection />
    </Suspense>
  );
}

async function ExcursionsCatalogSection() {
  const dictionary = await getDictionary();
  const managed = await listManagedExcursions();

  const locale = dictionary.locale;
  const items: ExcursionCardData[] = managed.map((excursion) => {
    return {
      slug: excursion.slug,
      href: `/excursions/${excursion.slug}`,
      title: pickLocalizedText(excursion.title, locale),
      route: pickLocalizedText(excursion.route, locale),
      duration: formatExcursionDuration(excursion, dictionary),
      cta: dictionary.excursions.more,
      images: excursionMedia(excursion),
      photoAlts: Object.fromEntries(excursion.images.map((src) => [src, excursionPhotoAlt(src, locale)])),
      regions: excursion.regions,
      isActive: excursion.isActive,
      plannedDate: upcomingExcursionDate(excursion) ?? undefined,
      cover: excursionCoverImage(excursion),
      priceLabel:
        excursion.price != null
          ? dictionary.excursions.fromPrice(formatEuro(excursion.price, locale))
          : undefined,
    };
  });

  return (
    <section className="page-shell">
      <PageHero image="/hero/mountains.jpg" title={dictionary.excursions.title} intro={dictionary.excursions.intro} />
      <ExcursionsCatalog
        items={items}
        filterLabel={dictionary.excursions.filterLabel}
        filterAll={dictionary.excursions.filterAll}
        filterEmpty={dictionary.excursions.filterEmpty}
        filterRegistrationOpen={dictionary.excursions.filterRegistrationOpen}
        bookLabel={dictionary.excursions.bookExcursion}
        quoteOptions={managed.map((item) => ({
          slug: item.slug,
          title: pickLocalizedText(item.title, locale),
          route: pickLocalizedText(item.route, locale) || undefined,
          teaser: pickLocalizedText(item.teaser, locale) || undefined,
          durationDays: item.durationDays,
          duration: formatExcursionDuration(item, dictionary),
          plannedDate: upcomingExcursionDate(item),
        }))}
        durationLabel={dictionary.excursions.durationLabel}
        regionLabels={{
          latvia: dictionary.excursions.filterLatvia,
          estonia: dictionary.excursions.filterEstonia,
          lithuania: dictionary.excursions.filterLithuania,
          france: dictionary.excursions.filterFrance,
          belgium: dictionary.excursions.filterBelgium,
          baltics: dictionary.excursions.filterBaltics,
          germany: dictionary.excursions.filterGermany,
        }}
      />
    </section>
  );
}
