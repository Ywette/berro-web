import { PageHero } from "@/components/layout/page-hero";
import type { Metadata } from "next";
import { PriceSimulator } from "@/components/pricing/price-simulator";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: dictionary.nav.pricing };
}

export default async function PricingPage() {
  const dictionary = await getDictionary();
  return (
    <section className="page-shell">
      <PageHero image="/hero/berlin.jpg" title={dictionary.nav.pricing} />
      <PriceSimulator />
    </section>
  );
}
