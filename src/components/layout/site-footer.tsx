import Image from "next/image";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { StaffModeGate } from "@/components/layout/header-nav";

export async function SiteFooter() {
  const dictionary = await getDictionary();
  const { contact } = dictionary;
  const publicLinks = [
    { href: "/excursions", label: dictionary.nav.excursions },
    { href: "/autoparks", label: dictionary.nav.fleet },
    { href: "/about", label: dictionary.nav.about },
    { href: "/blog", label: dictionary.nav.blog },
    { href: "/contact", label: dictionary.nav.contact },
    { href: "/privacy", label: dictionary.footer.privacyPolicy },
  ] as const;
  const staffLinks = [
    { href: "/staff/calendar", label: dictionary.staffDashboard.calendar },
    { href: "/staff/orders", label: dictionary.staffDashboard.orders },
    { href: "/staff/fleet", label: dictionary.staffDashboard.fleet },
    { href: "/staff/excursions", label: dictionary.staffDashboard.excursionsNav },
    { href: "/staff/documents", label: dictionary.staffDashboard.documentsNav },
    { href: "/staff/employees", label: dictionary.staffDashboard.employees },
  ] as const;

  return (
    <footer className="mt-auto border-t border-chrome-line bg-panel">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Image
              src="/brand/berro-travel-logo-dark.png"
              alt="Berro Travel"
              width={352}
              height={112}
              className="site-brand-dark h-10 w-auto"
            />
            <Image
              src="/brand/berro-travel-logo-white.png"
              alt="Berro Travel"
              width={352}
              height={112}
              className="staff-brand-light h-10 w-auto"
            />
            <p className="mt-2 text-sm text-mist">{dictionary.footer.tagline}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
            <StaffModeGate
              staff={staffLinks.map((link) => (
                <Link key={link.href} href={link.href} className="hover:text-chrome-hover-text">
                  {link.label}
                </Link>
              ))}
              public={publicLinks.map((link) => (
                <Link key={link.href} href={link.href} className="hover:text-chrome-hover-text">
                  {link.label}
                </Link>
              ))}
            />
          </div>
        </div>

        <dl className="grid gap-3 border-t border-chrome-line pt-5 text-xs text-mist sm:grid-cols-3 sm:gap-6">
          <div>
            <dt className="tracking-wide text-mist uppercase">{contact.legalAddress}</dt>
            <dd className="mt-1.5 leading-5 text-ivory/85">
              {contact.addressLines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </dd>
          </div>
          <div>
            <dt className="tracking-wide text-mist uppercase">{contact.registrationNumber}</dt>
            <dd className="mt-1.5 text-ivory/85">{contact.registrationValue}</dd>
          </div>
          <div>
            <dt className="tracking-wide text-mist uppercase">{contact.vatNumber}</dt>
            <dd className="mt-1.5 text-ivory/85">{contact.vatValue}</dd>
          </div>
        </dl>
      </div>
    </footer>
  );
}
