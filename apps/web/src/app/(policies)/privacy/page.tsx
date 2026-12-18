import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Queen's Export collects, uses and protects your personal data.",
};

export default function PrivacyPage() {
  return (
    <PolicyLayout title="Privacy policy" intro="What we collect, why, and how it's protected.">
      <PolicySection heading="What we collect">
        <p>
          To place and deliver an order, we collect your name, phone number and delivery address. If you sign in
          with your phone number, we store that number to recognise your account on a future visit. Items you add
          to your cart before checkout are kept only in your own browser&rsquo;s local storage — we don&rsquo;t see
          your cart until you place an order.
        </p>
      </PolicySection>

      <PolicySection heading="How we use it">
        <p>
          Your order details are used to confirm, pack, and deliver your order, including sharing your name, phone
          number and address with our courier partner (Pathao or Steadfast) and, for online payments, with our
          payment gateway (SSLCommerz) — strictly to complete your order. We only send you marketing messages if
          you&rsquo;ve separately and explicitly agreed to that, and you can withdraw that consent at any time.
        </p>
      </PolicySection>

      <PolicySection heading="How it's protected">
        <p>
          Your phone number and address are masked wherever they appear in our internal logs; full details are
          only visible to staff who need them to process your order. No payment card or wallet details ever reach
          our servers — those are entered directly on our payment gateway&rsquo;s own secure page.
        </p>
      </PolicySection>

      <PolicySection heading="Your rights">
        <p>
          Consent for marketing and data use is recorded with its own timestamp and can be withdrawn at any time,
          in line with Bangladesh&rsquo;s Personal Data Protection Ordinance 2025. To ask a question about your
          data or withdraw consent, contact us via our{" "}
          <Link href="/contact" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            contact page
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection heading="Who we are">
        <p>
          Registered business name and address: <Placeholder>[Business details — add in Settings]</Placeholder>.
          Privacy contact: <Placeholder>[Privacy contact email — add in Settings]</Placeholder>.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
