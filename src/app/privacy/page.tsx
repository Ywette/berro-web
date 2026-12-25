import { PageHero } from "@/components/layout/page-hero";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/lib/i18n/get-dictionary";
import { intlLocales, pickLocalized } from "@/lib/i18n/locale";
import { PRIVACY_POLICY_UPDATED, privacyPolicy } from "@/lib/content/privacy-policy";

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: dictionary.footer.privacyPolicy };
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  const policy = pickLocalized(privacyPolicy, locale);
  const updated = new Intl.DateTimeFormat(intlLocales[locale], { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${PRIVACY_POLICY_UPDATED}T00:00:00Z`),
  );

  return (
    <section className="page-shell reading-page">
      <PageHero image="/hero/night-coach.jpg" title={policy.title} compact />
      <p className="mt-3 text-sm text-mist">
        {policy.updatedLabel}: {updated}
      </p>
      <p className="mt-6 text-base/7 text-mist">{policy.intro}</p>
      {policy.sections.map((section) => (
        <div key={section.heading} className="mt-10">
          <h2 className="font-serif text-2xl text-ivory">{section.heading}</h2>
          <div className="mt-3 space-y-3 text-base/7 text-mist">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
