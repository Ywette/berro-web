import { createServiceSupabaseClient } from "@/lib/supabase/server";

const TABLE = "newsletter_subscribers";

export const newsletterTopics = ["destinations", "openExcursions", "blog"] as const;

export type NewsletterTopic = (typeof newsletterTopics)[number];

export type NewsletterSubscribeInput = {
  email: string;
  topics: NewsletterTopic[];
  locale?: string | null;
  /** Keep topics the address already subscribed to instead of replacing them. */
  mergeTopics?: boolean;
};

export async function upsertNewsletterSubscriber(
  input: NewsletterSubscribeInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createServiceSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const email = input.email.trim().toLowerCase();
  let topics: string[] = input.topics;
  if (input.mergeTopics) {
    const { data } = await supabase.from(TABLE).select("topics").eq("email", email).maybeSingle();
    const existing = Array.isArray(data?.topics) ? (data.topics as unknown[]).filter((t): t is string => typeof t === "string") : [];
    topics = [...new Set([...existing, ...input.topics])];
  }
  const { error } = await supabase.from(TABLE).upsert(
    {
      email,
      topics,
      locale: input.locale ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "email" },
  );

  if (error) {
    console.error("[newsletter] upsert failed", error.message);
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
