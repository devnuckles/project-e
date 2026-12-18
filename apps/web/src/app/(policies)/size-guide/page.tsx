import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "Size guide",
  description: "How to use Queen's Export's measured size charts to pick the right size.",
};

export default function SizeGuidePage() {
  return (
    <PolicyLayout
      title="Size guide"
      intro="Each style has its own measured size chart in centimetres — here's how to use it."
    >
      <PolicySection heading="Why we measure the garment, not just the label">
        <p>
          These are export-quality surplus lots, so a labelled size (S, M, L, 28, 30…) can run slightly differently
          between factories and even between styles. Instead of one universal chart, every product page shows the
          actual measurements for that style: waist, hip, rise, inseam, thigh and length, all in centimetres, plus
          the model&rsquo;s height and the size she&rsquo;s wearing in the photos.
        </p>
      </PolicySection>

      <PolicySection heading="How to measure yourself">
        <ul className="list-disc pl-5">
          <li>
            <span className="font-medium text-midnight">Waist:</span> around the narrowest part of your natural
            waistline, keeping the tape snug but not tight.
          </li>
          <li>
            <span className="font-medium text-midnight">Hip:</span> around the fullest part of your hips.
          </li>
          <li>
            <span className="font-medium text-midnight">Inseam:</span> from the crotch seam to the bottom of the
            leg, along the inner leg.
          </li>
        </ul>
        <p>
          Compare your own measurements against the size chart on the product page you&rsquo;re viewing, rather
          than against a size you&rsquo;ve worn from another brand.
        </p>
      </PolicySection>

      <PolicySection heading="Still unsure?">
        <p>
          Message us on WhatsApp or Messenger with your waist, hip and height and we&rsquo;ll suggest a size from
          the measured chart for that style. See{" "}
          <Link href="/contact" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            contact
          </Link>{" "}
          for details.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
