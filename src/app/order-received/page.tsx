import { Suspense } from "react";
import type { Metadata } from "next";
import { CrmHandoff } from "@/components/crm/crm-handoff";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getOrder } from "@/lib/data/orders";

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: dictionary.crmDemo.pageTitle, robots: { index: false, follow: false } };
}

type Props = {
  searchParams: Promise<{ receipt?: string | string[] }>;
};

export default function OrderReceivedPage({ searchParams }: Props) {
  return <Suspense fallback={null}><OrderReceivedContent searchParams={searchParams} /></Suspense>;
}

async function OrderReceivedContent({ searchParams }: Props) {
  const [{ receipt }, dictionary] = await Promise.all([searchParams, getDictionary()]);
  // Only a random receipt ID can open a public confirmation. Order references are sequential.
  const order = typeof receipt === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(receipt)
    ? await getOrder(receipt)
    : null;
  return <CrmHandoff order={order} dictionary={dictionary} />;
}
