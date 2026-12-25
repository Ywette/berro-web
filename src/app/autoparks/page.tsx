import { PageHero } from "@/components/layout/page-hero";
import { Suspense } from "react";
import type { Metadata } from "next";
import { TransportCatalog } from "@/components/autoparks/transport-catalog";
import { listVehicles } from "@/lib/data/vehicles";
import { getDictionary, getLocale } from "@/lib/i18n/get-dictionary";

/** Public fleet listing reads cookies + filesystem store. */
export const instant = false;

export const metadata: Metadata = {
  title: "Autoparks",
};

const vehicleIdCollator = new Intl.Collator("en", { numeric: true });

export default function AutoparksPage() {
  return (
    <Suspense fallback={<section className="mx-auto max-w-7xl px-5 py-16 lg:py-20" />}>
      <AutoparksContent />
    </Suspense>
  );
}

async function AutoparksContent() {
  const [dictionary, locale, vehicles] = await Promise.all([
    getDictionary(),
    getLocale(),
    listVehicles(),
  ]);
  const sortedVehicles = vehicles.toSorted((a, b) => vehicleIdCollator.compare(a.id, b.id));

  return (
    <section className="page-shell">
      <PageHero image="/hero/night-coach.jpg" title={dictionary.autoparks.title} intro={dictionary.autoparks.intro} />

      <TransportCatalog vehicles={sortedVehicles} locale={locale} labels={dictionary.autoparks} />
    </section>
  );
}
