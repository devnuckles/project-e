import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "Terms for shopping with Queen's Export.",
};

export default function TermsPage() {
  return (
    <PolicyLayout title="Terms of service" intro="The terms that apply when you order from Queen's Export.">
      <PolicySection heading="Placing an order">
        <p>
          You can order as a guest, with no account required. Prices are shown in Bangladeshi Taka (৳) and include
          everything except the delivery charge, which is calculated from your district and shown before you place
          the order. An order is accepted once we confirm it with you on WhatsApp or by phone; until then it sits
          as pending confirmation and can still change.
        </p>
      </PolicySection>

      <PolicySection heading="Payment">
        <p>
          You can pay cash on delivery, or online in full through our payment gateway (cards, bKash, Nagad or
          Rocket). Some outside-Dhaka areas require the delivery charge to be paid online in advance — see our{" "}
          <Link href="/delivery" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            delivery policy
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection heading="Cancellations, exchanges and refunds">
        <p>
          See our{" "}
          <Link href="/returns" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            returns &amp; exchange policy
          </Link>{" "}
          for cancellation, size-exchange and refund terms.
        </p>
      </PolicySection>

      <PolicySection heading="Acceptable use">
        <p>
          Orders placed in bad faith (for example, repeated refused deliveries, fraudulent payment attempts, or
          abusive conduct toward staff or couriers) may be declined or have future orders restricted.
        </p>
      </PolicySection>

      <PolicySection heading="Governing law and business details">
        <p>
          These terms are governed by the laws of Bangladesh. Registered business name, trade licence number and
          registered address: <Placeholder>[Business/legal details — add in Settings]</Placeholder>.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
