import { test, expect } from "@playwright/test";
import { randomBangladeshiPhone } from "./helpers/phone";

/**
 * Full guest-checkout happy path against the real local Docker dev stack
 * (docker-compose.dev.yml) and the seed data documented in
 * docs/local-dev-seed.md / apps/api/.seed-output.json:
 *   - product slug "seed-navy-wide-leg-jeans", variant SKU
 *     "SEED-NAVY-WIDE-LEG-M" (size M), 20 in stock
 *   - delivery zone Dhaka / Dhanmondi, fixed charge, COD enabled
 *   - coupon "SEEDWELCOME10", 10% off
 *
 * Flow: home -> shop listing -> product page -> add to cart -> /cart ->
 * /checkout -> delivery-charge quote -> coupon -> place order (COD) ->
 * confirmation screen with a real order number.
 *
 * The home page's "New arrivals"/"Best sellers" rails are statically
 * prerendered at image build time (no generateStaticParams/dynamic export on
 * that route), so they never reflect data seeded after the image was built.
 * The storefront's own "Shop" nav link to /products (a dynamic route, since
 * it reads `searchParams`) is the real, working path from the home page to
 * the catalog, so the flow below goes through that nav link rather than
 * assuming the seed product appears in a home-page rail.
 *
 * Phone format: apps/web's client-side BD_PHONE_REGEX
 * (lib/validation/auth.ts) and apps/api's domain-level phone validator
 * (modules/ordering/domain/phone.ts) disagree on which bare-national forms
 * are valid — the client regex accepts a bare "1XXXXXXXXX" (no leading 0)
 * that the domain layer's `normalizeBangladeshiPhone` then rejects with
 * VALIDATION_ERROR (confirmed by hand against the live API: "1712345678"
 * passes the client check and the DTO's class-validator regex, but 400s at
 * `/checkout/order` since the domain layer only accepts the leading-zero
 * local form "01XXXXXXXXX" or a full "+880"/"880"-prefixed number). The one
 * format both layers actually accept is the full international form, so
 * this test uses "+8801712345678" rather than the UI's own
 * "01712345678" placeholder hint.
 */

const PRODUCT_SLUG = "seed-navy-wide-leg-jeans";
const PRODUCT_PATH = `/products/${PRODUCT_SLUG}`;
const DELIVERY_DISTRICT = "Dhaka";
const DELIVERY_THANA = "Dhanmondi";
const COUPON_CODE = "SEEDWELCOME10";

test("guest places a COD order end to end", async ({ page }) => {
  // Home page loads for real.
  await page.goto("/");
  await expect(page).toHaveTitle(/Queen's Export/);

  // Home -> shop listing, via the real header nav (not a direct goto — the
  // home page's own product rails are statically frozen, see file docblock).
  await page.getByRole("navigation", { name: "Shop" }).getByRole("link", { name: "Shop" }).click();
  await expect(page).toHaveURL(/\/products(\?.*)?$/);

  // Shop listing -> the seeded product's detail page.
  await page.locator(`a[href="${PRODUCT_PATH}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`${PRODUCT_PATH}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Navy Wide-Leg Jeans");

  // Select the seeded size and add to cart.
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "M" }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("button", { name: "Added" })).toBeVisible();

  // -> /cart
  await page.getByRole("link", { name: "Cart," }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText("Navy Wide-Leg Jeans")).toBeVisible();

  // -> /checkout
  await page.getByRole("link", { name: "Proceed to checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  await page.getByLabel("Full name").fill("Rex Test Customer");
  await page.getByLabel("Phone number").fill(randomBangladeshiPhone());
  await page.getByLabel("Full address (house, road, area)").fill("House 12, Road 5, Dhanmondi");
  await page.getByLabel("District").fill(DELIVERY_DISTRICT);
  await page.getByLabel("Thana / area").fill(DELIVERY_THANA);

  // Live delivery-charge quote against the seeded Dhaka/Dhanmondi zone.
  await page.getByRole("button", { name: "Check delivery charge" }).click();
  await expect(page.getByText("Delivery charge:")).toBeVisible();

  // Apply the seeded coupon.
  const couponField = page.locator("#couponCode");
  await couponField.fill(COUPON_CODE);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText(`Coupon ${COUPON_CODE} applied`)).toBeVisible();

  // Mandatory terms consent, then place the order (COD).
  await page.getByLabel(/terms and return/i).check();
  const placeOrderButton = page.getByRole("button", { name: "Place order" });
  await expect(placeOrderButton).toBeEnabled();
  await placeOrderButton.click();

  // Confirmation screen with a real order number.
  await expect(page.getByRole("heading", { name: "Order placed!" })).toBeVisible();
  const orderNumber = page.getByTestId("order-number");
  await expect(orderNumber).toBeVisible();
  await expect(orderNumber).toHaveText(/^QE-\d{4}-\d{6}$/);
});
