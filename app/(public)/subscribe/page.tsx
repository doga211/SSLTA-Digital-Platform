import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import SubscribeForm from "@/components/newsletter/SubscribeForm";

export const metadata: Metadata = {
  title: "Subscribe to SSLTA Updates | South Sudan Lawn Tennis Association",
  description:
    "Subscribe to official South Sudan Lawn Tennis Association news, tournament updates, player rankings, development programmes and events.",
  alternates: {
    canonical: "/subscribe",
  },
};

export default function SubscribePage() {
  return (
    <>
      <PageHero
        eyebrow="Stay connected with South Sudan tennis"
        title="Get SSLTA updates"
        text="Follow the progress of tennis in South Sudan. Receive official federation news, competitions, player achievements and development updates."
      />

      <section className="section">
        <div className="container">
          <div
            style={{
              maxWidth: 720,
              margin: "0 auto",
            }}
          >
            <SubscribeForm />
          </div>
        </div>
      </section>
    </>
  );
}
