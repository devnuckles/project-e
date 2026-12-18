import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection, Placeholder } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "About",
  description: "About Queen's Export — export-quality women's wear from Bangladesh.",
};

export default function AboutPage() {
  return (
    <PolicyLayout
      title="About Queen's Export"
      intro="Export-quality women's wear from Bangladesh — jeans, wide-leg and palazzo, baggy and cargo, T-shirts, shirts and tops."
    >
      <PolicySection heading="What we sell">
        <p>
          We sell QC-passed lots of export-quality women&rsquo;s wear sourced directly from Bangladeshi garment
          factories and buying houses — the same styles made for international brands, offered here at a fair
          retail price.
        </p>
      </PolicySection>

      <PolicySection heading="Trust is the product">
        <p>
          Every item on this site shows proof of quality: QC photos, fabric composition and weight, stitching
          close-ups, and a measured size chart in centimetres for the exact style, not a generic size label. We
          only state a quality claim when it comes from a recorded QC field for that lot — never from marketing
          copy.
        </p>
      </PolicySection>

      <PolicySection heading="How we sell">
        <p>
          Orders can be placed with cash on delivery or paid online, and every order is confirmed on WhatsApp or by
          phone before it is packed. We currently sell retail, direct to customers across Bangladesh.
        </p>
      </PolicySection>

      <PolicySection heading="Get in touch">
        <p>
          Trade licence: <Placeholder>[Trade licence number — add in Settings]</Placeholder>. Business ID:{" "}
          <Placeholder>[Business ID — add in Settings]</Placeholder>. See our{" "}
          <Link href="/contact" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            contact page
          </Link>{" "}
          for ways to reach us.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
