import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Returns & exchange",
  description: "Queen's Export's size exchange and refund policy.",
};

export default function ReturnsPage() {
  return (
    <PolicyLayout title="Returns & exchange" intro="Our policy for size exchanges, faulty items and refunds.">
      <PolicySection heading="Size exchange">
        <p>
          A size exchange is available if the tags are still intact and the size you need is in stock. You&rsquo;re
          responsible for the return delivery cost unless the item arrived faulty or wasn&rsquo;t what you ordered.
        </p>
        <p className="text-xs text-midnight/50">
          Return window: <Placeholder>[Return window in days — confirm with Owner]</Placeholder>, counted from the
          delivery date.
        </p>
      </PolicySection>

      <PolicySection heading="Refunds">
        <p>
          Refunds are only given for faulty items or items that don&rsquo;t match what you ordered — not for a
          simple change of mind on a correctly delivered, correctly sized item (that&rsquo;s a size exchange,
          above).
        </p>
        <p className="text-xs text-midnight/50">
          Refund timeline for faulty/wrong items: <Placeholder>[Refund timeline — confirm with Owner]</Placeholder>.
        </p>
        <p>
          For an order paid online in advance where we can&rsquo;t supply the item at all, we tell you within 48
          hours and refund it in full within 72 hours, per the Digital Commerce Operation Guidelines 2021.
        </p>
      </PolicySection>

      <PolicySection heading="How to request an exchange">
        <p>
          Message us on WhatsApp or Messenger, or use our{" "}
          <Link href="/track" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            order tracking page
          </Link>{" "}
          to find your order number, then tell us the item, the reason and the size you need. A self-service
          exchange request form is planned for a future release.
        </p>
      </PolicySection>

      <PolicySection heading="Cancellations">
        <p>
          You can cancel an order any time before it&rsquo;s dispatched and reserved stock is released. Once a
          parcel is dispatched, refusing it at the door is treated as a refusal rather than a cancellation.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
