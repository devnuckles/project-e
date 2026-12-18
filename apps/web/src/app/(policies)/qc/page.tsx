import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout, PolicySection } from "@/components/policy-layout";

export const metadata: Metadata = {
  title: "How QC works",
  description: "How Queen's Export inspects every lot before it goes on sale.",
};

export default function QcPage() {
  return (
    <PolicyLayout
      title="How QC works"
      intro="Every style we sell is QC-passed before it's listed — here's what that actually means."
    >
      <PolicySection heading="Each lot is inspected before listing">
        <p>
          We buy finished export lots from Bangladeshi garment factories and buying houses, and every purchase lot
          is logged with a QC record: inspection date, inspector, result, and a defect count — plus photos of the
          garment and any flagged defects.
        </p>
      </PolicySection>

      <PolicySection heading="What the product page shows">
        <p>
          A product&rsquo;s QC panel shows the lot&rsquo;s QC date, fabric composition and weight, and stitching
          close-up photos. These come straight from the admin&rsquo;s QC fields for that lot — we don&rsquo;t write
          free-text quality claims that aren&rsquo;t backed by a recorded field.
        </p>
      </PolicySection>

      <PolicySection heading="Export-surplus sizing note">
        <p>
          Because these are export-quality surplus and overrun lots, a run can fit slightly differently between
          factories even at the same labelled size. That&rsquo;s why every style has its own measured size chart —
          see our{" "}
          <Link href="/size-guide" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            size guide
          </Link>{" "}
          for how to use it.
        </p>
      </PolicySection>

      <PolicySection heading="No foreign brand labels">
        <p>
          Our QC checklist includes confirming that original buyer/brand labels are removed or covered before a
          piece is listed for sale.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
