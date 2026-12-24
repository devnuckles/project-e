import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { authenticator } from "otplib";
import { randomBangladeshiPhone } from "./helpers/phone";

/**
 * Admin happy path: sign in as the seeded Owner (password + TOTP), find a
 * pending order by its order number, and confirm it.
 *
 * Setup (arrange phase, not what this test is verifying) places a fresh
 * guest order directly against the real api service — the exact same
 * `POST /checkout/order` contract apps/e2e's customer-checkout.spec.ts
 * drives through a real browser. Re-driving that whole browser flow again
 * here just to get an order to confirm would only duplicate Stage 1's
 * coverage; what Stage 2 actually needs is a real, server-persisted order
 * in "pending_confirmation" status to find and act on.
 *
 * Credentials come from apps/api/.seed-output.json (gitignored, written by
 * apps/api/scripts/seed-local.ts — see docs/local-dev-seed.md). The TOTP
 * secret is re-enrolled fresh on every seed run, so the 6-digit code must be
 * computed at test time, not hardcoded.
 */

const API_BASE_URL = "http://localhost:4000";
const PRODUCT_VARIANT_ID_LOOKUP_PATH = "/catalog/products/seed-navy-wide-leg-jeans";

interface SeedOutput {
  readonly ownerEmail: string;
  readonly ownerPassword: string;
  readonly ownerTotpSecret?: string;
  readonly deliveryDistrict: string;
  readonly deliveryThana: string;
}

function readSeedOutput(): SeedOutput {
  const seedPath = path.resolve(__dirname, "../../api/.seed-output.json");
  return JSON.parse(readFileSync(seedPath, "utf8")) as SeedOutput;
}

async function placeFreshGuestOrder(request: APIRequestContext, seed: SeedOutput): Promise<string> {
  const productResponse = await request.get(`${API_BASE_URL}${PRODUCT_VARIANT_ID_LOOKUP_PATH}`);
  expect(productResponse.ok()).toBeTruthy();
  const product = await productResponse.json();
  const variantId: string = product.variants[0].id;

  const orderResponse = await request.post(`${API_BASE_URL}/checkout/order`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      customerName: "Admin Stage2 Test Customer",
      customerPhone: randomBangladeshiPhone(),
      addressLine: "House 9, Road 3, Dhanmondi",
      district: seed.deliveryDistrict,
      thana: seed.deliveryThana,
      lines: [{ variantId, quantity: 1 }],
      paymentMethod: "cod",
      consentTermsAccepted: true,
      consentMarketingAccepted: false,
    },
  });
  expect(orderResponse.ok(), await orderResponse.text()).toBeTruthy();
  const order = await orderResponse.json();
  return order.orderNumber as string;
}

test("owner signs in and confirms a pending order", async ({ page, request }) => {
  const seed = readSeedOutput();
  const orderNumber = await placeFreshGuestOrder(request, seed);

  await page.goto("http://localhost:3001/login");

  await page.getByLabel("Email or phone").fill(seed.ownerEmail);
  await page.getByLabel("Password").fill(seed.ownerPassword);
  await page.getByRole("button", { name: "Sign in" }).click();

  // The local seed leaves TOTP disabled; only an older seed output has a secret.
  if (seed.ownerTotpSecret) {
    await page.getByLabel("Authentication code").fill(authenticator.generate(seed.ownerTotpSecret));
    await page.getByRole("button", { name: "Verify" }).click();
  }

  // Signed in -> dashboard home, protected by the (dashboard) layout.
  await expect(page).toHaveURL("http://localhost:3001/");

  await page.goto("http://localhost:3001/orders");
  await page.getByLabel("Search orders").fill(orderNumber);
  await page.getByRole("link", { name: new RegExp(orderNumber) }).click();

  await expect(page).toHaveURL(/\/orders\/[^/]+$/);
  await expect(page.getByRole("heading", { name: orderNumber })).toBeVisible();
  await expect(page.getByText("Pending confirmation")).toBeVisible();

  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm order" })).toHaveCount(0);
});
