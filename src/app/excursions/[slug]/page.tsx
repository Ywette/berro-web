import { PageHero } from "@/components/layout/page-hero";
import { excursionMedia, isVideoMedia } from "@/lib/excursions/video";
import { formatExcursionDuration } from "@/lib/excursions/format-duration";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvailabilityButton } from "@/components/excursions/availability-button";
import { ExcursionSlideshow } from "@/components/excursions/excursion-slideshow";
import { bookingContact, getExcursionDetails } from "@/lib/content/excursions";
import { WhatsAppIcon } from "@/components/contact/company-details";
import { toYouTubeEmbedUrl } from "@/lib/content/transport";
import { formatEuro } from "@/lib/content/format-price";
import { excursionCoverImage, upcomingExcursionDate } from "@/lib/content/managed-excursion";
import {
  getManagedExcursionBySlug,
  listManagedExcursions,
} from "@/lib/data/managed-excursions";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { intlLocales, pickLocalized, type Locale } from "@/lib/i18n/locale";
import { pickLocalizedText } from "@/lib/i18n/localized-content";

export const instant = false;

export async function generateStaticParams() {
  const excursions = await listManagedExcursions();
  return excursions.map((excursion) => ({ slug: excursion.slug }));
}

export async function generateMetadata({ params }: PageProps<"/excursions/[slug]">): Promise<Metadata> {
  const [{ slug }, dictionary] = await Promise.all([params, getDictionary()]);
  const excursion = await getManagedExcursionBySlug(slug);
  return {
    title: excursion
      ? pickLocalizedText(excursion.title, dictionary.locale)
      : dictionary.nav.excursions,
  };
}

export default function ExcursionPage({ params }: PageProps<"/excursions/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-[60vh] max-w-4xl px-5 py-12" />}>
      <ExcursionDetails params={params} />
    </Suspense>
  );
}

async function ExcursionDetails({ params }: { params: PageProps<"/excursions/[slug]">["params"] }) {
  const [{ slug }, dictionary] = await Promise.all([params, getDictionary()]);
  const excursion = await getManagedExcursionBySlug(slug);

  if (!excursion) {
    notFound();
  }

  const locale = dictionary.locale;
  const details = getExcursionDetails(slug);
  const text = dictionary.excursions;
  const title = pickLocalizedText(excursion.title, locale);
  const route = pickLocalizedText(excursion.route, locale);
  const teaser = pickLocalizedText(excursion.teaser, locale);
  const detailsText = pickLocalizedText(excursion.details, locale);
  const coverImage = excursionCoverImage(excursion);
  const plannedDate = upcomingExcursionDate(excursion);
  const videoEmbed = toYouTubeEmbedUrl(excursion.videoUrl);
  const media = excursionMedia(excursion);
  const slides = media.filter((url) => !isVideoMedia(url));
  const videos = media.filter(isVideoMedia);
  const excursions = await listManagedExcursions();

  return (
    <article className="page-shell reading-page excursion-detail">
      <PageHero
        image={slides.length > 1
          ? <ExcursionSlideshow key={slug} images={slides} locale={locale} />
          : slides[0] || "/hero/mountains.jpg"}
        title={title}
        compact
      >
        <Link href="/excursions" className="text-sm text-mist hover:text-white">
          ← {text.back}
        </Link>
      </PageHero>

      {route ? (
        <p className="mt-6 text-sm font-medium tracking-wide text-champagne/90 uppercase">{route}</p>
      ) : null}

      {excursion.price != null ? (
        <p className="mt-3 text-lg font-medium text-burgundy">
          {text.fromPrice(formatEuro(excursion.price, locale))}
        </p>
      ) : null}

      <p className="mt-4 text-base/7 text-ivory/90">
        {text.durationLabel}: {formatExcursionDuration(excursion, dictionary)}
      </p>

      {detailsText ? (
        <div className="mt-8 grid gap-4 text-base/7 text-ivory/90">
          {detailsText
            .split(/\n\s*\n/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean)
            .map((paragraph) => (
              <p key={paragraph} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
        </div>
      ) : details?.intro && details.intro.length > 0 ? (
        <div className="mt-8 grid gap-4 text-base/7 text-ivory/90">
          {details.intro.map((paragraph) => (
            <p key={paragraph.lv}>{pickLocalized(paragraph, locale)}</p>
          ))}
        </div>
      ) : null}

      {videoEmbed && (
        <div className="mt-8 aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-night">
          <iframe
            src={videoEmbed}
            title={title}
            className="h-full w-full"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      )}

      {videos.map((url) => (
        <video
          key={url}
          src={url}
          aria-label={title}
          controls
          playsInline
          preload="metadata"
          className="mt-8 aspect-video w-full rounded-xl border border-white/10 bg-night"
        />
      ))}

      {excursion.descriptionDocument && (
        <p className="mt-6 text-base/7 text-ivory">
          {text.planAvailable}{" "}
          <a
            href={`/excursions/${encodeURIComponent(excursion.slug)}/plan`}
            className="text-champagne underline underline-offset-4 hover:text-ivory"
          >
            {text.openPlan}
          </a>
        </p>
      )}

      {details?.highlights ? (
        <ul className="mt-8 grid gap-3">
          {details.highlights.map((item) => (
            <li key={item.lv} className="flex gap-3 text-base/7">
              <CheckIcon />
              <span>{pickLocalized(item, locale)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {details?.callout ? (
        <p className="mt-8 rounded-2xl border border-burgundy/40 bg-burgundy/15 px-5 py-4 text-center font-serif text-xl tracking-wide">
          {pickLocalized(details.callout, locale)}
        </p>
      ) : null}

      {details?.offers ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {details.offers.map((offer) => (
            <section key={offer.title.lv} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-card p-6">
              <div>
                <h2 className="text-xl font-medium">{pickLocalized(offer.title, locale)}</h2>
                <p className="mt-1 text-lg text-burgundy">
                  {text.fromPrice(formatEuro(offer.fromPrice, locale))}
                </p>
              </div>
              <div>
                <p className="text-xs tracking-[0.18em] text-mist uppercase">{text.included}</p>
                <ul className="mt-2 grid gap-2 text-sm">
                  {offer.includes.map((item) => (
                    <li key={item.lv} className="flex gap-2">
                      <CheckIcon />
                      <span>{pickLocalized(item, locale)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {offer.notes ? (
                <div className="mt-auto grid gap-1 text-xs leading-5 text-mist">
                  {offer.notes.map((note) => (
                    <p key={note.lv}>{pickLocalized(note, locale)}</p>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}

      {details?.terms ? (
        <ul className="mt-8 grid gap-3 rounded-2xl border border-white/10 bg-panel p-6">
          {details.terms.map((term) => (
            <li key={term.lv} className="flex gap-3 text-sm leading-6">
              <CheckIcon />
              <span>{pickLocalized(term, locale)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <section id="booking" aria-label={text.bookingTitle} className="mt-10 scroll-mt-[calc(var(--site-header-height)+1rem)] bg-panel px-4 py-5 sm:px-6">
        <div className="mb-3 flex flex-col items-center gap-4 border-b border-champagne/75 pb-4 text-center">
          {plannedDate && (
            <time dateTime={plannedDate} className="text-2xl text-champagne sm:text-3xl">
              {formatBookingDate(plannedDate, locale)}
            </time>
          )}
          <AvailabilityButton
            slug={excursion.slug}
            title={title}
            route={route || undefined}
            teaser={teaser || undefined}
            durationDays={excursion.durationDays}
            plannedDate={plannedDate}
            destination={
              excursion.slug === "moulin-rouge"
                ? "Moulin Rouge"
                : excursion.slug === "disneyland"
                  ? "Disneyland Paris"
                  : excursion.slug === "paris"
                    ? "Paris"
                    : excursion.slug === "berlin"
                      ? "Berlin"
                      : excursion.slug === "luxembourg"
                        ? "Luxembourg"
                        : excursion.slug === "alps"
                          ? "Alps"
                          : undefined
            }
            image={coverImage}
            excursions={excursions.map((item) => ({
              slug: item.slug,
              title: pickLocalizedText(item.title, locale),
              route: pickLocalizedText(item.route, locale) || undefined,
              teaser: pickLocalizedText(item.teaser, locale) || undefined,
              durationDays: item.durationDays,
              duration: formatExcursionDuration(item, dictionary),
              plannedDate: upcomingExcursionDate(item),
            }))}
          />
        </div>
        <address className="flex flex-col items-center gap-1 text-center text-lg not-italic text-ivory">
          <a
            href="https://wa.me/37122408040"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp +371 22 408 040"
            className="inline-flex items-center gap-2 underline decoration-burgundy decoration-2 underline-offset-4 hover:text-white"
          >
            <span className="text-[#25D366]"><WhatsAppIcon /></span>
            +371 22 408 040
          </a>
          <p className="inline-flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-champagne" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 6 8-6" />
            </svg>
            berro@berrotravel.com
          </p>
          <a href={bookingContact.licenceUrl} className="underline decoration-burgundy decoration-2 underline-offset-4 hover:text-white">
            {text.tourOperatorLicence} <span aria-hidden="true">↗</span>
          </a>
        </address>
        {excursion.isActive && details?.closing && (
          <p className="mt-4 text-sm text-ivory/90">{pickLocalized(details.closing, locale)}</p>
        )}
      </section>
    </article>
  );
}

function formatBookingDate(date: string, locale: Locale) {
  const formatter = new Intl.DateTimeFormat(intlLocales[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const value = new Date(date);

  if (locale !== "lv") return formatter.format(value);

  const parts = formatter.formatToParts(value);
  const get = (type: "day" | "month" | "year") => parts.find((part) => part.type === type)?.value;
  return `${get("day")}. ${get("month")} ${get("year")}`;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" className="mt-1 h-4 w-4 shrink-0 text-burgundy" aria-hidden="true">
      <path d="M4 10.5 8 14.5 16 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
