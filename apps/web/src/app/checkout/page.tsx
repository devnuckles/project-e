"use client";

import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { formatTaka } from "@queens-export/shared";
import { useCart } from "@/context/cart-context";
import { useSession } from "@/context/session-context";
import { ProductImage } from "@/components/product-image";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { phoneSchema } from "@/lib/validation/auth";
import { customerNameSchema, addressLineSchema, districtSchema, thanaSchema } from "@/lib/validation/checkout";
import {
  fetchCheckoutQuote,
  placeOrder,
  type CheckoutQuote,
  type OrderResponse,
} from "@/lib/orders-api";

/**
 * specs/checkout.md: one-page guest COD checkout. Online/advance-COD
 * payment are left out on purpose — apps/api's payment gateway
 * (`UnverifiedPaymentGateway`) fails closed until a real SSLCommerz
 * integration replaces it (see CHANGELOG 0.1.0), so COD is the only
 * payment method that can actually succeed today. Coupon-code entry is
 * also deferred: `POST /checkout/quote` already accepts one, but it's cut
 * here to ship a smaller, fully-working slice rather than a half-wired one.
 *
 * District/thana are plain text fields rather than a picker from a
 * maintained list (spec #4's ideal) — no public endpoint exists yet to list
 * delivery zones for the storefront (only `GET /admin/settings/delivery-zones`,
 * staff-only). `/checkout/quote` is still the real source of truth: an
 * unsupported district/thana comes back as a clear `UNSUPPORTED_DELIVERY_ZONE`
 * error rather than ever being accepted blind.
 *
 * Coupon code: applying one re-calls `/checkout/quote` with `couponCode` set,
 * reusing the already-checked district/thana/cart. `couponRejectionReason`
 * on the quote response is already a specific, customer-facing message
 * (coupons.domain.coupon.errors.ts), so it's rendered as-is rather than run
 * through error-messages.ts's code->copy map — that map is only for
 * `ApiError.code` thrown from a failed request, not an accepted response's
 * own rejection field.
 */

type QuoteStatus = "idle" | "loading" | "error";
type CouponStatus = "idle" | "loading" | "error";
type SubmitStatus = "idle" | "loading" | "error";

interface FieldErrors {
  customerName?: string;
  customerPhone?: string;
  addressLine?: string;
  district?: string;
  thana?: string;
  consent?: string;
}

function quoteSignature(district: string, thana: string, lineCount: number): string {
  return `${district.trim().toLowerCase()}|${thana.trim().toLowerCase()}|${lineCount}`;
}

export default function CheckoutPage() {
  const { items, hydrated, subtotalPoisha, clear } = useCart();
  const { accessToken } = useSession();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [district, setDistrict] = useState("");
  const [thana, setThana] = useState("");
  const [consentTerms, setConsentTerms] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteSig, setQuoteSig] = useState<string | null>(null);
  const [quoteStatus, setQuoteStatus] = useState<QuoteStatus>("idle");
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [couponCode, setCouponCode] = useState("");
  const [couponStatus, setCouponStatus] = useState<CouponStatus>("idle");
  const [couponError, setCouponError] = useState<string | null>(null);

  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderResponse | null>(null);

  // Generated once per page load and reused on every retry of the same
  // attempt — specs/checkout.md #8: the server dedupes a repeated key
  // instead of creating a second order.
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
  );

  const lines = useMemo(() => items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })), [items]);
  const currentSig = useMemo(() => quoteSignature(district, thana, lines.length), [district, thana, lines.length]);
  const quoteIsCurrent = quote !== null && quoteSig === currentSig;

  const handleCheckDelivery = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      const districtResult = districtSchema.safeParse(district);
      const thanaResult = thanaSchema.safeParse(thana);
      setFieldErrors((prev) => ({
        ...prev,
        district: districtResult.success ? undefined : districtResult.error.issues[0]?.message,
        thana: thanaResult.success ? undefined : thanaResult.error.issues[0]?.message,
      }));
      if (!districtResult.success || !thanaResult.success || lines.length === 0) return;

      const sigAtRequest = quoteSignature(districtResult.data, thanaResult.data, lines.length);
      setQuoteStatus("loading");
      setQuoteError(null);

      (async () => {
        try {
          const result = await fetchCheckoutQuote({
            district: districtResult.data,
            thana: thanaResult.data,
            lines,
          });
          setQuote(result);
          setQuoteSig(sigAtRequest);
          setQuoteStatus("idle");
        } catch (error) {
          setQuote(null);
          setQuoteSig(null);
          setQuoteError(friendlyErrorMessage(error));
          setQuoteStatus("error");
        }
      })();
    },
    [district, thana, lines]
  );

  const handleApplyCoupon = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      const trimmedCode = couponCode.trim();
      const districtResult = districtSchema.safeParse(district);
      const thanaResult = thanaSchema.safeParse(thana);
      if (!trimmedCode || !quoteIsCurrent || !quote || !districtResult.success || !thanaResult.success) return;

      const sigAtRequest = currentSig;
      const phoneResult = phoneSchema.safeParse(customerPhone);
      setCouponStatus("loading");
      setCouponError(null);

      (async () => {
        try {
          const result = await fetchCheckoutQuote({
            district: districtResult.data,
            thana: thanaResult.data,
            lines,
            couponCode: trimmedCode,
            phone: phoneResult.success ? phoneResult.data : undefined,
          });
          setQuote(result);
          setQuoteSig(sigAtRequest);
          setCouponStatus(result.couponRejectionReason ? "error" : "idle");
          setCouponError(result.couponRejectionReason);
        } catch (error) {
          setCouponStatus("error");
          setCouponError(friendlyErrorMessage(error));
        }
      })();
    },
    [couponCode, quoteIsCurrent, quote, currentSig, district, thana, lines, customerPhone]
  );

  const canPlaceOrder =
    hydrated &&
    items.length > 0 &&
    quoteIsCurrent &&
    quote !== null &&
    quote.zone.codEnabled &&
    !quote.zone.advanceRequired &&
    consentTerms &&
    submitStatus !== "loading";

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const nameResult = customerNameSchema.safeParse(customerName);
      const phoneResult = phoneSchema.safeParse(customerPhone);
      const addressResult = addressLineSchema.safeParse(addressLine);
      const districtResult = districtSchema.safeParse(district);
      const thanaResult = thanaSchema.safeParse(thana);

      const nextErrors: FieldErrors = {
        customerName: nameResult.success ? undefined : nameResult.error.issues[0]?.message,
        customerPhone: phoneResult.success ? undefined : phoneResult.error.issues[0]?.message,
        addressLine: addressResult.success ? undefined : addressResult.error.issues[0]?.message,
        district: districtResult.success ? undefined : districtResult.error.issues[0]?.message,
        thana: thanaResult.success ? undefined : thanaResult.error.issues[0]?.message,
        consent: consentTerms ? undefined : "Please accept the terms and return policy.",
      };
      setFieldErrors(nextErrors);

      if (
        !nameResult.success ||
        !phoneResult.success ||
        !addressResult.success ||
        !districtResult.success ||
        !thanaResult.success ||
        !consentTerms ||
        !canPlaceOrder ||
        !quote
      ) {
        return;
      }

      setSubmitStatus("loading");
      setSubmitError(null);

      (async () => {
        try {
          const result = await placeOrder(
            {
              customerName: nameResult.data,
              customerPhone: phoneResult.data,
              addressLine: addressResult.data,
              district: districtResult.data,
              thana: thanaResult.data,
              lines,
              paymentMethod: "cod",
              consentTermsAccepted: true,
              consentMarketingAccepted: consentMarketing,
              couponCode: quote.coupon ? quote.coupon.code : undefined,
            },
            idempotencyKeyRef.current,
            accessToken
          );
          setOrder(result);
          setSubmitStatus("idle");
          clear();
        } catch (error) {
          setSubmitError(friendlyErrorMessage(error));
          setSubmitStatus("error");
        }
      })();
    },
    [customerName, customerPhone, addressLine, district, thana, consentTerms, consentMarketing, canPlaceOrder, quote, lines, accessToken, clear]
  );

  if (order) {
    return <OrderConfirmation order={order} />;
  }

  if (!hydrated) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm text-midnight/60" aria-live="polite">
          Loading your cart…
        </p>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex max-w-sm flex-col items-center gap-4 px-4 py-24 text-center">
        <h1 className="font-heading text-2xl text-midnight">Your cart is empty</h1>
        <p className="text-sm text-midnight/70">Add something to your cart before checking out.</p>
        <Link
          href="/products"
          className="mt-2 inline-flex min-h-[44px] items-center rounded-md bg-deep-orchid px-6 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Continue shopping
        </Link>
      </main>
    );
  }

  const unavailableZoneMessage =
    quoteIsCurrent && quote && (!quote.zone.codEnabled || quote.zone.advanceRequired)
      ? !quote.zone.codEnabled
        ? "Cash on delivery isn't available for this area yet. Please try a different address or contact us on WhatsApp."
        : "This area requires an advance online payment, which isn't available yet. Please try a different address or contact us on WhatsApp."
      : null;

  const discountPoisha = quoteIsCurrent && quote?.coupon ? quote.coupon.discountPoisha : 0;
  const totalPoisha =
    quoteIsCurrent && quote ? quote.subtotalPoisha + quote.deliveryChargePoisha - discountPoisha : subtotalPoisha;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-heading text-2xl text-midnight">Checkout</h1>

      <section aria-label="Order summary" className="mt-6">
        <h2 className="text-sm font-semibold text-midnight">
          Order summary &middot; {items.length} {items.length === 1 ? "item" : "items"}
        </h2>
        <ul className="mt-3 flex flex-col divide-y divide-midnight/10 rounded-md border border-midnight/10">
          {items.map((item) => (
            <li key={item.variantId} className="flex items-center gap-3 p-3">
              <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md bg-petal">
                <ProductImage url={item.imageUrl} alt={item.productTitle} sizes="48px" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-midnight">{item.productTitle}</p>
                <p className="text-xs text-midnight/60">
                  {item.colour} &middot; Size {item.size} &middot; Qty {item.quantity}
                </p>
              </div>
              <span className="whitespace-nowrap text-sm text-midnight">
                {formatTaka(item.unitPricePoisha * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right text-xs text-midnight/60">
          <Link href="/cart" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            Edit cart
          </Link>
        </p>
      </section>

      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-6">
        <fieldset className="flex flex-col gap-4">
          <legend className="text-sm font-semibold text-midnight">Delivery details</legend>

          <TextField
            id="customerName"
            label="Full name"
            value={customerName}
            onChange={setCustomerName}
            autoComplete="name"
            error={fieldErrors.customerName}
            disabled={submitStatus === "loading"}
          />

          <TextField
            id="customerPhone"
            label="Phone number"
            value={customerPhone}
            onChange={setCustomerPhone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01712345678"
            error={fieldErrors.customerPhone}
            disabled={submitStatus === "loading"}
          />

          <TextField
            id="addressLine"
            label="Full address (house, road, area)"
            value={addressLine}
            onChange={setAddressLine}
            autoComplete="street-address"
            error={fieldErrors.addressLine}
            disabled={submitStatus === "loading"}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="district"
              label="District"
              value={district}
              onChange={(value) => {
                setDistrict(value);
                setQuote(null);
                setQuoteSig(null);
                setCouponError(null);
              }}
              placeholder="Dhaka"
              error={fieldErrors.district}
              disabled={submitStatus === "loading"}
            />
            <TextField
              id="thana"
              label="Thana / area"
              value={thana}
              onChange={(value) => {
                setThana(value);
                setQuote(null);
                setQuoteSig(null);
                setCouponError(null);
              }}
              placeholder="Dhanmondi"
              error={fieldErrors.thana}
              disabled={submitStatus === "loading"}
            />
          </div>

          <div>
            <button
              type="button"
              onClick={handleCheckDelivery}
              disabled={quoteStatus === "loading" || submitStatus === "loading"}
              className="min-h-[44px] rounded-md border border-deep-orchid px-4 text-sm font-semibold text-deep-orchid transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
            >
              {quoteStatus === "loading" ? "Checking…" : "Check delivery charge"}
            </button>
          </div>

          {quoteError ? (
            <p role="alert" className="text-sm text-deep-orchid">
              {quoteError}
            </p>
          ) : null}

          {quoteIsCurrent && quote ? (
            <div className="rounded-md border border-midnight/10 bg-petal/50 p-4 text-sm">
              <p className="font-medium text-midnight">{quote.zone.zoneName}</p>
              <p className="mt-1 text-midnight/80">
                Delivery charge: <span className="font-semibold">{formatTaka(quote.deliveryChargePoisha)}</span>
              </p>
              {unavailableZoneMessage ? (
                <p role="alert" className="mt-2 text-deep-orchid">
                  {unavailableZoneMessage}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-midnight/50">
              Enter your district and thana above and check the delivery charge before placing your order.
            </p>
          )}
        </fieldset>

        {quoteIsCurrent && quote ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-midnight">Coupon code</legend>
            <div className="flex gap-2">
              <input
                id="couponCode"
                name="couponCode"
                type="text"
                autoComplete="off"
                placeholder="SAVE10"
                value={couponCode}
                onChange={(event) => setCouponCode(event.target.value)}
                disabled={couponStatus === "loading" || submitStatus === "loading"}
                aria-invalid={couponError ? true : undefined}
                aria-describedby={couponError ? "couponCode-error" : undefined}
                className="min-h-[44px] flex-1 rounded-md border border-midnight/20 bg-white px-3 text-base text-midnight placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={couponStatus === "loading" || submitStatus === "loading" || !couponCode.trim()}
                className="min-h-[44px] rounded-md border border-deep-orchid px-4 text-sm font-semibold text-deep-orchid transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
              >
                {couponStatus === "loading" ? "Applying…" : "Apply"}
              </button>
            </div>
            {couponError ? (
              <p id="couponCode-error" role="alert" className="text-sm text-deep-orchid">
                {couponError}
              </p>
            ) : null}
            {quote.coupon ? (
              <p className="text-sm text-midnight/80">
                Coupon <span className="font-semibold">{quote.coupon.code}</span> applied &mdash; you save{" "}
                {formatTaka(quote.coupon.discountPoisha)}.
              </p>
            ) : null}
          </fieldset>
        ) : null}

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-midnight">Payment method</legend>
          <div className="rounded-md border border-midnight/20 bg-white p-3 text-sm text-midnight">
            Cash on delivery &mdash; pay the courier when your order arrives.
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Consent</legend>
          <label className="flex items-start gap-2 text-sm text-midnight/80">
            <input
              type="checkbox"
              checked={consentTerms}
              onChange={(event) => setConsentTerms(event.target.checked)}
              disabled={submitStatus === "loading"}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-midnight/30 text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
            />
            <span>
              I agree to the{" "}
              <Link href="/returns" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
                terms and return &amp; exchange policy
              </Link>
              .
            </span>
          </label>
          {fieldErrors.consent ? (
            <p role="alert" className="pl-7 text-sm text-deep-orchid">
              {fieldErrors.consent}
            </p>
          ) : null}

          <label className="flex items-start gap-2 text-sm text-midnight/80">
            <input
              type="checkbox"
              checked={consentMarketing}
              onChange={(event) => setConsentMarketing(event.target.checked)}
              disabled={submitStatus === "loading"}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-midnight/30 text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
            />
            <span>Send me order updates and offers by SMS/WhatsApp (optional).</span>
          </label>
        </fieldset>

        <dl className="flex flex-col gap-1.5 border-t border-midnight/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-midnight/60">Subtotal</dt>
            <dd className="text-midnight">{formatTaka(subtotalPoisha)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-midnight/60">Delivery charge</dt>
            <dd className="text-midnight">{quoteIsCurrent && quote ? formatTaka(quote.deliveryChargePoisha) : "Calculated above"}</dd>
          </div>
          {discountPoisha > 0 ? (
            <div className="flex justify-between">
              <dt className="text-midnight/60">Discount{quote?.coupon ? ` (${quote.coupon.code})` : ""}</dt>
              <dd className="text-midnight">-{formatTaka(discountPoisha)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold">
            <dt className="text-midnight">Total</dt>
            <dd className="text-midnight">{formatTaka(totalPoisha)}</dd>
          </div>
        </dl>

        {submitError ? (
          <p role="alert" aria-live="assertive" className="rounded-md border border-deep-orchid/30 bg-petal px-4 py-3 text-sm text-midnight">
            {submitError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!canPlaceOrder}
          className="sticky bottom-4 flex min-h-[44px] items-center justify-center rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white shadow-md transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitStatus === "loading" ? "Placing order…" : "Place order"}
        </button>
      </form>
    </main>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  type?: string;
  inputMode?: "text" | "tel";
  autoComplete?: string;
  placeholder?: string;
}

function TextField({ id, label, value, onChange, error, disabled, type = "text", inputMode, autoComplete, placeholder }: TextFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-midnight">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base text-midnight placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-deep-orchid">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OrderConfirmation({ order }: { order: OrderResponse }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-heading text-2xl text-midnight">Order placed!</h1>
        <p className="text-sm text-midnight/70">We will confirm on WhatsApp or by phone.</p>
      </div>

      <section aria-label="Order details" className="flex flex-col gap-4 rounded-md border border-midnight/10 p-5">
        <div>
          <p className="text-xs text-midnight/50">Order number</p>
          <p data-testid="order-number" className="font-heading text-lg text-midnight">
            {order.orderNumber}
          </p>
        </div>

        <ul className="flex flex-col divide-y divide-midnight/10 border-y border-midnight/10">
          {order.items.map((item, index) => (
            <li key={`${item.sku}-${index}`} className="flex items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-medium text-midnight">{item.sku}</p>
                <p className="text-xs text-midnight/60">
                  Size {item.size} &middot; Qty {item.quantity}
                </p>
              </div>
              <span className="text-midnight">{formatTaka(item.lineTotalPoisha)}</span>
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-midnight/60">Subtotal</dt>
            <dd className="text-midnight">{formatTaka(order.subtotalPoisha)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-midnight/60">Delivery charge</dt>
            <dd className="text-midnight">{formatTaka(order.deliveryChargePoisha)}</dd>
          </div>
          {order.discountPoisha > 0 ? (
            <div className="flex justify-between">
              <dt className="text-midnight/60">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
              <dd className="text-midnight">-{formatTaka(order.discountPoisha)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold">
            <dt className="text-midnight">Total (cash on delivery)</dt>
            <dd className="text-midnight">{formatTaka(order.totalPoisha)}</dd>
          </div>
          <div className="flex justify-between pt-2 text-xs text-midnight/60">
            <dt>Delivering to</dt>
            <dd>
              {order.thana}, {order.district}
            </dd>
          </div>
        </dl>

        <p className="text-xs text-midnight/50">
          Questions about an exchange or return? See our{" "}
          <Link href="/returns" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            returns &amp; exchange policy
          </Link>
          .
        </p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/track"
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Track this order
        </Link>
        <Link
          href="/products"
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-midnight/20 px-4 text-sm font-semibold text-midnight transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
