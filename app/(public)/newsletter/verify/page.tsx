import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import VerificationForm from "@/components/newsletter/VerificationForm";

export const metadata: Metadata = {
  title: "Confirm Email Subscription | SSLTA",
  description: "Confirm your SSLTA email subscription.",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function NewsletterVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <>
      <PageHero
        eyebrow="Stay connected"
        title="Confirm your SSLTA subscription"
        text="One final step to receive South Sudan Lawn Tennis Association updates."
      />
      <section className="section">
        <div className="container" style={{ maxWidth: 680 }}>
          <VerificationForm token={token} />
        </div>
      </section>
    </>
  );
}
