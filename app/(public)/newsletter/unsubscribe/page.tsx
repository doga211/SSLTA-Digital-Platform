import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import UnsubscribeForm from "@/components/newsletter/UnsubscribeForm";

export const metadata: Metadata = {
  title: "Unsubscribe | SSLTA",
  description: "Manage your SSLTA email subscription.",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function NewsletterUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <>
      <PageHero
        eyebrow="Email preferences"
        title="Manage your SSLTA subscription"
        text="You are in control of the email updates you receive from South Sudan Lawn Tennis Association."
      />

      <section className="section">
        <div className="container" style={{ maxWidth: 680 }}>
          <UnsubscribeForm token={token} />
        </div>
      </section>
    </>
  );
}
