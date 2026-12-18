import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Delivery",
  description: "Delivery charges, cash on delivery and courier partners for Queen's Export orders.",
};

export default function DeliveryPage() {
  return (
    <PolicyLayout title="Delivery" intro="How delivery charges, cash on delivery and courier handoff work.">
      <PolicySection heading="Cash on delivery, by default">
        <p>
          Most orders ship cash on delivery (COD) — you pay the courier when the parcel arrives. You can also pay
          online in full at checkout (cards, bKash, Nagad or Rocket).
        </p>
      </PolicySection>

      <PolicySection heading="Delivery charge">
        <p>
          Your delivery charge is calculated from your district and shown before you place the order — the same
          number on every channel (website, WhatsApp or Messenger). Delivery zones are Dhaka city, Dhaka suburbs,
          and outside Dhaka; a zone may charge a fixed amount, be free, or charge per kilogram. A store-wide
          free-delivery threshold can also apply, overriding a zone&rsquo;s charge once your order subtotal reaches
          it.
        </p>
      </PolicySection>

      <PolicySection heading="Advance delivery charge outside Dhaka">
        <p>
          Some outside-Dhaka areas require the delivery charge to be paid online before the order can be placed —
          this is disclosed on the checkout page before you reach the payment step, never after. It&rsquo;s there
          to cut down on refused parcels for areas that are expensive to re-deliver to.
        </p>
      </PolicySection>

      <PolicySection heading="Courier partners">
        <p>
          Orders are booked with Pathao or Steadfast depending on your district, with a tracking number shared once
          your parcel is dispatched. Use our{" "}
          <Link href="/track" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            order tracking page
          </Link>{" "}
          to check your order&rsquo;s status at any time.
        </p>
        <p className="text-xs text-midnight/50">
          Typical delivery lead time by zone: <Placeholder>[Delivery lead time by zone — confirm with Owner]</Placeholder>.
        </p>
      </PolicySection>

      <PolicySection heading="Prepaid orders">
        <p>
          For any order paid online in advance, we follow the Digital Commerce Operation Guidelines 2021: delivery
          within 5 days for the same city and 10 days elsewhere; if an item can&rsquo;t be supplied we&rsquo;ll tell
          you within 48 hours and refund it in full within 72 hours.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
