import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Contact",
  description: "Ways to reach Queen's Export.",
};

export default function ContactPage() {
  return (
    <PolicyLayout title="Contact us" intro="We're happy to help with sizing, orders, or anything else.">
      <PolicySection heading="Chat with us">
        <p>
          WhatsApp: <Placeholder>[WhatsApp number — add in Settings]</Placeholder>
          <br />
          Messenger: <Placeholder>[Messenger page link — add in Settings]</Placeholder>
        </p>
      </PolicySection>

      <PolicySection heading="Phone and email">
        <p>
          Phone: <Placeholder>[Phone number — add in Settings]</Placeholder>
          <br />
          Email: <Placeholder>[Email address — add in Settings]</Placeholder>
        </p>
      </PolicySection>

      <PolicySection heading="Already placed an order?">
        <p>
          Track its status any time on our{" "}
          <Link href="/track" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            order tracking page
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection heading="Business details">
        <p>
          Registered address: <Placeholder>[Registered address — add in Settings]</Placeholder>
          <br />
          Trade licence: <Placeholder>[Trade licence number — add in Settings]</Placeholder>
          <br />
          Business ID: <Placeholder>[Business ID — add in Settings]</Placeholder>
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
