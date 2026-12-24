// Thin fetch wrapper for apps/api's Identity module (specs/auth.md). Every
// call includes credentials so the httpOnly refresh-token + csrf_token
// cookies round-trip, and every error is normalised to `ApiError` so callers
// can switch on `code` (see ./api-errors for the copy mapping) instead of
// parsing response bodies themselves.
//
// Kept local to apps/admin on purpose — this is not shared with apps/web or
// apps/api.

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type ErrorBody = { message?: string; code?: string };

const HTTP_NO_CONTENT = 204;

function readCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    // Network failure (API unreachable, CORS, offline, etc.) — never leak
    // the underlying error to the UI.
    throw new ApiError(0, "Network request failed");
  }

  if (response.status === HTTP_NO_CONTENT) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ErrorBody;
    throw new ApiError(response.status, errorBody.message ?? "Request failed", errorBody.code);
  }

  return body as T;
}

function post<T>(path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: extraHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function get<T>(path: string, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, { method: "GET", headers: extraHeaders });
}

function patch<T>(path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, {
    method: "PATCH",
    headers: extraHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function put<T>(path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, {
    method: "PUT",
    headers: extraHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function del<T>(path: string, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, { method: "DELETE", headers: extraHeaders });
}

function authHeader(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

function toQueryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

// --- Login captcha (specs/auth.md, Owner-toggleable via auth.login_captcha) ---
// `enabled: false` means the flag is off: don't render anything, and don't
// send captchaChallengeId/captchaAnswer on the next request either — the API
// accepts it without them in that case.
export type CaptchaChallenge =
  | { enabled: false }
  | { enabled: true; challengeId: string; digits: string };

export function fetchCaptchaChallenge(): Promise<CaptchaChallenge> {
  return post<CaptchaChallenge>("/auth/captcha/challenge");
}

// --- Step 1: password check --------------------------------------------
export type StaffLoginResult =
  | { status: "session_issued"; accessToken: string }
  | { status: "requires_totp_code"; pendingLoginToken: string }
  | { status: "requires_totp_setup"; pendingLoginToken: string };

export function staffLogin(
  identifier: string,
  password: string,
  captcha?: { challengeId: string; answer: string }
): Promise<StaffLoginResult> {
  return post<StaffLoginResult>("/auth/staff/login", {
    identifier,
    password,
    ...(captcha ? { captchaChallengeId: captcha.challengeId, captchaAnswer: captcha.answer } : {}),
  });
}

// --- Step 2: TOTP (or backup code) check --------------------------------
export type TotpLoginResult = { accessToken: string; mustReenrollTotp: boolean };

export function staffLoginTotp(pendingLoginToken: string, code: string): Promise<TotpLoginResult> {
  return post<TotpLoginResult>("/auth/staff/login/totp", { pendingLoginToken, code });
}

// --- First-time enrollment (no session yet) -----------------------------
export type TotpEnrollmentMaterial = { otpauthUri: string; backupCodes: string[] };

export function totpSetupStart(pendingLoginToken: string): Promise<TotpEnrollmentMaterial> {
  return post<TotpEnrollmentMaterial>("/auth/staff/totp/setup/start", { pendingLoginToken });
}

export function totpSetupConfirm(pendingLoginToken: string, code: string): Promise<TotpLoginResult> {
  return post<TotpLoginResult>("/auth/staff/totp/setup/confirm", { pendingLoginToken, code });
}

// --- Re-enrollment for an already-authenticated account ------------------
export function totpEnroll(accessToken: string): Promise<TotpEnrollmentMaterial> {
  return post<TotpEnrollmentMaterial>("/auth/staff/totp/enroll", undefined, authHeader(accessToken));
}

export function totpConfirm(accessToken: string, code: string): Promise<void> {
  return post<void>("/auth/staff/totp/confirm", { code }, authHeader(accessToken));
}

// --- Session lifecycle ----------------------------------------------------
export function refreshSession(): Promise<{ accessToken: string }> {
  return post<{ accessToken: string }>("/auth/refresh", undefined, { "x-csrf-token": readCsrfCookie() });
}

export function logoutSession(): Promise<void> {
  return post<void>("/auth/logout", undefined, { "x-csrf-token": readCsrfCookie() });
}

// --- Self-service password change (specs/staff-management.md #7) ----------
export function changeOwnPassword(
  accessToken: string,
  input: { currentPassword: string; newPassword: string }
): Promise<void> {
  return post<void>("/auth/change-password", input, authHeader(accessToken));
}

// --- Staff management (specs/staff-management.md) — Owner-role only, apart
// from changeOwnPassword above. Every call takes the caller's accessToken
// explicitly (same pattern as totpEnroll/totpConfirm) since this module has
// no React context of its own.
export const STAFF_ROLES = ["owner", "manager", "order_desk", "packer", "support", "content_editor"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export type StaffAccount = {
  id: string;
  email: string | null;
  phone: string | null;
  role: StaffRole;
  active: boolean;
  totpEnabled: boolean;
  createdAt: string;
};

export function listStaffAccounts(accessToken: string): Promise<StaffAccount[]> {
  return get<StaffAccount[]>("/admin/staff", authHeader(accessToken));
}

export function createStaffAccount(
  accessToken: string,
  input: { email: string | null; phone: string | null; role: StaffRole; temporaryPassword: string }
): Promise<StaffAccount> {
  return post<StaffAccount>("/admin/staff", input, authHeader(accessToken));
}

export function changeStaffRole(accessToken: string, staffAccountId: string, role: StaffRole): Promise<StaffAccount> {
  return patch<StaffAccount>(`/admin/staff/${staffAccountId}/role`, { role }, authHeader(accessToken));
}

export function deactivateStaffAccount(accessToken: string, staffAccountId: string): Promise<StaffAccount> {
  return post<StaffAccount>(`/admin/staff/${staffAccountId}/deactivate`, undefined, authHeader(accessToken));
}

export function reactivateStaffAccount(accessToken: string, staffAccountId: string): Promise<StaffAccount> {
  return post<StaffAccount>(`/admin/staff/${staffAccountId}/reactivate`, undefined, authHeader(accessToken));
}

export function forceTotpReset(accessToken: string, staffAccountId: string): Promise<StaffAccount> {
  return post<StaffAccount>(`/admin/staff/${staffAccountId}/force-totp-reset`, undefined, authHeader(accessToken));
}

// --- Catalog (specs/catalog.md) — product/variant management. Reads
// (list/detail) are open to any authenticated staff role (view-only roles
// per the PRD permissions table); writes are role-gated server-side to
// owner/manager/content_editor and simply 403 for anyone else — the UI
// handles that defensively (see copyForApiError in ./api-errors) rather than
// trying to duplicate the role table client-side.
export type ProductStatus = "draft" | "published" | "scheduled";

export type AdminProduct = {
  id: string;
  slug: string;
  categoryId: string;
  titleBn: string | null;
  titleEn: string | null;
  descriptionBn: string | null;
  descriptionEn: string | null;
  fit: string | null;
  fabricComposition: string | null;
  fabricWeightGsm: number | null;
  shippingWeightGrams: number | null;
  careNotesBn: string | null;
  careNotesEn: string | null;
  qcDate: string | null;
  qcStitchingNotes: string | null;
  sizeChartId: string | null;
  status: ProductStatus;
  scheduledPublishAt: string | null;
  featured: boolean;
  publishedAt: string | null;
  metaTitleBn: string | null;
  metaTitleEn: string | null;
  metaDescriptionBn: string | null;
  metaDescriptionEn: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminVariant = {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colour: string;
  pricePoisha: number;
  compareAtPricePoisha: number | null;
  active: boolean;
};

export type Category = { id: string; slug: string; nameBn: string; nameEn: string };

export type AdminProductImage = {
  id: string;
  productId: string;
  url: string;
  altTextBn: string | null;
  altTextEn: string | null;
  position: number;
  isVideo: boolean;
};

export type ProductForAdmin = { product: AdminProduct; variants: AdminVariant[]; images: AdminProductImage[] };

export type CreateProductInput = {
  slug: string;
  categoryId: string;
  titleBn?: string;
  titleEn?: string;
  descriptionBn?: string;
  descriptionEn?: string;
  fit?: string;
  fabricComposition?: string;
  fabricWeightGsm?: number;
  shippingWeightGrams?: number;
  careNotesBn?: string;
  careNotesEn?: string;
  qcDate?: string;
  qcStitchingNotes?: string;
  featured?: boolean;
  metaTitleBn?: string;
  metaTitleEn?: string;
  metaDescriptionBn?: string;
  metaDescriptionEn?: string;
};

export type UpdateProductInput = Partial<CreateProductInput>;

export type CreateVariantInput = {
  sku: string;
  size: string;
  colour: string;
  pricePoisha: number;
  compareAtPricePoisha?: number;
};

export type UpdateVariantInput = Partial<CreateVariantInput>;

// The six fixed R1 categories — public, unauthenticated endpoint
// (apps/api/src/modules/catalog/interface/catalog.controller.ts).
export function listCategories(): Promise<Category[]> {
  return get<Category[]>("/catalog/categories");
}

// specs/catalog.md "Admin API": GET /admin/catalog/products — query shape
// mirrors ProductListFilter (domain/ports/product.repository.ts).
export function listAdminProducts(
  accessToken: string,
  filter: { status?: ProductStatus; categoryId?: string } = {}
): Promise<AdminProduct[]> {
  const qs = toQueryString({ status: filter.status, categoryId: filter.categoryId });
  return get<AdminProduct[]>(`/admin/catalog/products${qs}`, authHeader(accessToken));
}

export function getAdminProduct(accessToken: string, productId: string): Promise<ProductForAdmin> {
  return get<ProductForAdmin>(`/admin/catalog/products/${productId}`, authHeader(accessToken));
}

export function createAdminProduct(accessToken: string, input: CreateProductInput): Promise<AdminProduct> {
  return post<AdminProduct>("/admin/catalog/products", input, authHeader(accessToken));
}

export function updateAdminProduct(
  accessToken: string,
  productId: string,
  input: UpdateProductInput
): Promise<void> {
  return patch<void>(`/admin/catalog/products/${productId}`, input, authHeader(accessToken));
}

export function publishAdminProduct(accessToken: string, productId: string): Promise<void> {
  return post<void>(`/admin/catalog/products/${productId}/publish`, undefined, authHeader(accessToken));
}

export function unpublishAdminProduct(accessToken: string, productId: string): Promise<void> {
  return post<void>(`/admin/catalog/products/${productId}/unpublish`, undefined, authHeader(accessToken));
}

export function createAdminVariant(
  accessToken: string,
  productId: string,
  input: CreateVariantInput
): Promise<AdminVariant> {
  return post<AdminVariant>(`/admin/catalog/products/${productId}/variants`, input, authHeader(accessToken));
}

export function updateAdminVariant(
  accessToken: string,
  variantId: string,
  input: UpdateVariantInput
): Promise<void> {
  return patch<void>(`/admin/catalog/variants/${variantId}`, input, authHeader(accessToken));
}

export function deactivateAdminVariant(accessToken: string, variantId: string): Promise<void> {
  return del<void>(`/admin/catalog/variants/${variantId}`, authHeader(accessToken));
}

// --- Product images (specs/catalog.md #6) --------------------------------
export function addAdminProductImage(
  accessToken: string,
  productId: string,
  input: { filename: string; mimeType: string; dataBase64: string; altTextBn?: string; altTextEn?: string }
): Promise<AdminProductImage> {
  return post<AdminProductImage>(`/admin/catalog/products/${productId}/images`, input, authHeader(accessToken));
}

export function reorderAdminProductImages(
  accessToken: string,
  productId: string,
  orderedImageIds: string[]
): Promise<void> {
  return patch<void>(
    `/admin/catalog/products/${productId}/images/order`,
    { orderedImageIds },
    authHeader(accessToken)
  );
}

export function deleteAdminProductImage(accessToken: string, productId: string, imageId: string): Promise<void> {
  return del<void>(`/admin/catalog/products/${productId}/images/${imageId}`, authHeader(accessToken));
}

// --- Orders (specs/order-management.md) — the staff-facing half of
// specs/checkout.md. List/detail are open to any authenticated staff role
// (Owner/Manager/Order desk/Packer/Support per the PRD permissions table;
// Content editor is excluded server-side); confirm/cancel are additionally
// role-gated to Owner/Manager/Order desk. Same precedent as Catalog: the UI
// doesn't duplicate that table client-side — a 403 renders the generic
// FORBIDDEN_MESSAGE via copyForApiError.
//
// ordering.types.ts (apps/api) is backend-only, so these literal unions are
// redeclared client-side — same precedent as StaffRole/ProductStatus above.
export const ORDER_STATUSES = [
  "pending_confirmation",
  "confirmed",
  "packed",
  "dispatched",
  "delivered",
  "cancelled",
  "refused",
  "exchange",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ["website", "messenger", "whatsapp", "instagram", "ai_agent", "staff"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const PAYMENT_METHODS = ["cod", "online", "advance_cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["unpaid", "advance_paid", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const RISK_FLAGS = [
  "duplicate_order",
  "blocklisted_phone",
  "incomplete_address",
  "first_time_high_value_order_outside_dhaka",
] as const;
export type RiskFlag = (typeof RISK_FLAGS)[number];

export type AdminOrderItem = {
  sku: string;
  size: string;
  quantity: number;
  unitPricePoisha: number;
  lineTotalPoisha: number;
};

// GET /admin/orders and GET /admin/orders/:id return the same admin-facing
// shape (apps/api's ordering-read-models.ts AdminOrderResponse).
export type AdminOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  source: OrderSource;
  aiDraft: boolean;
  customerName: string;
  customerPhone: string;
  addressLine: string;
  district: string;
  thana: string;
  deliveryZone: string;
  items: AdminOrderItem[];
  subtotalPoisha: number;
  deliveryChargePoisha: number;
  couponCode: string | null;
  discountPoisha: number;
  totalPoisha: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  advancePaidPoisha: number;
  riskFlags: RiskFlag[];
  cancelledReason: string | null;
  createdAt: string;
};

export type AdminOrderDetail = AdminOrder;

export type AdminOrderListFilter = {
  status?: OrderStatus;
  source?: OrderSource;
  search?: string;
  sort?: "newest" | "oldest";
};

export function listAdminOrders(accessToken: string, filter: AdminOrderListFilter = {}): Promise<AdminOrder[]> {
  const qs = toQueryString({
    status: filter.status,
    source: filter.source,
    search: filter.search,
    sort: filter.sort,
  });
  return get<AdminOrder[]>(`/admin/orders${qs}`, authHeader(accessToken));
}

export function getAdminOrder(accessToken: string, id: string): Promise<AdminOrderDetail> {
  return get<AdminOrderDetail>(`/admin/orders/${id}`, authHeader(accessToken));
}

export function confirmAdminOrder(accessToken: string, id: string): Promise<{ confirmed: boolean }> {
  return post<{ confirmed: boolean }>(`/admin/orders/${id}/confirm`, undefined, authHeader(accessToken));
}

export function cancelAdminOrder(accessToken: string, id: string, reason: string): Promise<{ cancelled: boolean }> {
  return post<{ cancelled: boolean }>(`/admin/orders/${id}/cancel`, { reason }, authHeader(accessToken));
}

// --- Release notes — read-only, any authenticated staff role ---------------
export type ReleaseSummary = { version: string; date: string | null; stage: string | null };
export type ReleaseDetail = ReleaseSummary & { markdown: string };

export function listReleases(accessToken: string): Promise<ReleaseSummary[]> {
  return get<ReleaseSummary[]>("/admin/releases", authHeader(accessToken));
}

export function getRelease(accessToken: string, version: string): Promise<ReleaseDetail> {
  return get<ReleaseDetail>(`/admin/releases/${encodeURIComponent(version)}`, authHeader(accessToken));
}

// --- Feature flags (specs/feature-flags.md) — Owner-only, no exceptions.
// GET itself is the access gate: a 403 means "not an Owner", same pattern as
// staff/_components/owner-gate.tsx.
export type FeatureFlag = {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

export function listFeatureFlags(accessToken: string): Promise<FeatureFlag[]> {
  return get<FeatureFlag[]>("/admin/feature-flags", authHeader(accessToken));
}

export function setFeatureFlag(accessToken: string, key: string, enabled: boolean): Promise<void> {
  return put<void>(`/admin/feature-flags/${encodeURIComponent(key)}`, { enabled }, authHeader(accessToken));
}

// --- Tracking settings (PRD "Settings → Tracking (R1)") — Owner/Manager,
// Meta Pixel id + GA4 measurement id + an enabled toggle. The Conversions
// API access token is a secret and deferred to the encrypted
// payment-credentials-style store, not covered here.
export type TrackingSettings = {
  metaPixelId: string | null;
  ga4MeasurementId: string | null;
  trackingEnabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type UpdateTrackingSettingsInput = Partial<Omit<TrackingSettings, "updatedAt" | "updatedBy">>;

export function getTrackingSettings(accessToken: string): Promise<TrackingSettings> {
  return get<TrackingSettings>("/admin/settings/tracking", authHeader(accessToken));
}

export function updateTrackingSettings(
  accessToken: string,
  input: UpdateTrackingSettingsInput
): Promise<TrackingSettings> {
  return patch<TrackingSettings>("/admin/settings/tracking", input, authHeader(accessToken));
}

// --- Phone blocklist (PRD "Customers → Blocklist (R1)") — Owner/Manager/Order
// desk can view and change, Support can view only, same role split as the
// orders admin screen's VIEW_ROLES/ACTION_ROLES.
export type BlocklistedPhone = {
  id: string;
  phone: string;
  reason: string;
  createdBy: string;
  createdAt: string;
};

export function listBlocklistedPhones(accessToken: string): Promise<BlocklistedPhone[]> {
  return get<BlocklistedPhone[]>("/admin/blocklist", authHeader(accessToken));
}

export function addBlocklistedPhone(accessToken: string, phone: string, reason: string): Promise<BlocklistedPhone> {
  return post<BlocklistedPhone>("/admin/blocklist", { phone, reason }, authHeader(accessToken));
}

export function removeBlocklistedPhone(accessToken: string, phone: string): Promise<void> {
  return del<void>(`/admin/blocklist/${encodeURIComponent(phone)}`, authHeader(accessToken));
}

// --- Courier booking (specs/courier-booking.md) — Owner/Manager/Packer can
// book, bulk-book and download labels; Order desk can additionally trigger
// a refresh (view-only otherwise). ordering.types.ts-style redeclare: these
// unions are backend-only, so they're repeated client-side here too.
export const COURIERS = ["pathao", "steadfast"] as const;
export type Courier = (typeof COURIERS)[number];

export type CourierBooking = {
  id: string;
  orderId: string;
  courier: Courier;
  consignmentId: string | null;
  trackingCode: string | null;
  status: string;
  statusCheckedAt: string | null;
  codAmountPoisha: number;
  bookedBy: string | null;
  bookedAt: string | null;
  lastError: string | null;
  retryCount: number;
  needsManualRetry: boolean;
};

export type BulkBookCourierResult = {
  orderId: string;
  success: boolean;
  consignmentId?: string;
  error?: string;
};

export type CourierDistrictDefault = {
  district: string;
  courier: Courier;
  updatedAt: string;
  updatedBy: string | null;
};

export function getCourierBooking(accessToken: string, orderId: string): Promise<CourierBooking | null> {
  return get<CourierBooking | null>(`/admin/orders/${orderId}/courier`, authHeader(accessToken));
}

export function bookCourier(accessToken: string, orderId: string, courier?: Courier): Promise<CourierBooking> {
  return post<CourierBooking>(`/admin/orders/${orderId}/courier/book`, courier ? { courier } : undefined, authHeader(accessToken));
}

export function bulkBookCourier(
  accessToken: string,
  orderIds: string[],
  courier?: Courier
): Promise<BulkBookCourierResult[]> {
  return post<BulkBookCourierResult[]>(
    "/admin/orders/bulk/courier/book",
    { order_ids: orderIds, ...(courier ? { courier } : {}) },
    authHeader(accessToken)
  );
}

export function refreshCourierStatus(accessToken: string, orderId: string): Promise<CourierBooking> {
  return post<CourierBooking>(`/admin/orders/${orderId}/courier/refresh`, undefined, authHeader(accessToken));
}

// Retries a booking stuck in queued_for_retry/needs_manual_retry in place — never books a second one.
export function retryCourierBooking(accessToken: string, orderId: string): Promise<CourierBooking> {
  return post<CourierBooking>(`/admin/orders/${orderId}/courier/retry`, undefined, authHeader(accessToken));
}

// Binary PDF response — doesn't go through the JSON `request()` wrapper above.
export async function downloadCourierDocument(
  accessToken: string,
  orderId: string,
  kind: "label" | "invoice"
): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/admin/orders/${orderId}/courier/label?kind=${kind}`, {
      method: "GET",
      credentials: "include",
      headers: authHeader(accessToken),
    });
  } catch {
    throw new ApiError(0, "Network request failed");
  }
  if (!response.ok) {
    const text = await response.text();
    let body: ErrorBody = {};
    try {
      body = text ? (JSON.parse(text) as ErrorBody) : {};
    } catch {
      body = {};
    }
    throw new ApiError(response.status, body.message ?? "Request failed", body.code);
  }
  return response.blob();
}

export function listCourierDistrictDefaults(accessToken: string): Promise<CourierDistrictDefault[]> {
  return get<CourierDistrictDefault[]>("/admin/settings/courier-district-defaults", authHeader(accessToken));
}

// --- Banners (specs/merchandising.md) — Owner/Manager/Content editor. Admin
// read/write always shows every banner, any schedule state, ordered by
// sort_order — the public "is it live right now" check (specs/merchandising.md
// #7) only applies to the storefront's own read, not this admin list.
export type Banner = {
  id: string;
  mediaUrl: string;
  altText: string | null;
  headline: string;
  linkTarget: string;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateBannerInput = {
  mediaUrl: string;
  altText?: string;
  headline: string;
  linkTarget: string;
  startsAt?: string;
  endsAt?: string;
  active?: boolean;
  sortOrder?: number;
};

export type UpdateBannerInput = Partial<CreateBannerInput>;

export function listAdminBanners(accessToken: string): Promise<Banner[]> {
  return get<Banner[]>("/admin/content/banners", authHeader(accessToken));
}

export function createAdminBanner(accessToken: string, input: CreateBannerInput): Promise<Banner> {
  return post<Banner>("/admin/content/banners", input, authHeader(accessToken));
}

export function updateAdminBanner(accessToken: string, bannerId: string, input: UpdateBannerInput): Promise<void> {
  return patch<void>(`/admin/content/banners/${bannerId}`, input, authHeader(accessToken));
}

export function deleteAdminBanner(accessToken: string, bannerId: string): Promise<void> {
  return del<void>(`/admin/content/banners/${bannerId}`, authHeader(accessToken));
}

export function reorderAdminBanners(accessToken: string, orderedBannerIds: string[]): Promise<void> {
  return patch<void>("/admin/content/banners/order", { orderedBannerIds }, authHeader(accessToken));
}

// --- Home layout (specs/home-layout.md) — Owner/Manager/Content editor,
// same role gate as banners. `sections` is the whole ordered list every
// time: PUT is a full replace, not a per-key patch.
export type HomeLayoutSection = {
  key: string;
  enabled: boolean;
};

export type HomeLayout = {
  sections: HomeLayoutSection[];
  updatedAt: string | null;
  updatedBy: string | null;
};

export function getAdminHomeLayout(accessToken: string): Promise<HomeLayout> {
  return get<HomeLayout>("/admin/content/home-layout", authHeader(accessToken));
}

export function updateAdminHomeLayout(accessToken: string, sections: HomeLayoutSection[]): Promise<HomeLayout> {
  return put<HomeLayout>("/admin/content/home-layout", { sections }, authHeader(accessToken));
}

export function setCourierDistrictDefault(
  accessToken: string,
  district: string,
  courier: Courier
): Promise<CourierDistrictDefault> {
  return put<CourierDistrictDefault>(
    `/admin/settings/courier-district-defaults/${encodeURIComponent(district)}`,
    { courier },
    authHeader(accessToken)
  );
}

// --- Dynamic delivery charge (specs/checkout.md #5a) --------------------
export const DELIVERY_ZONE_CHARGE_TYPES = ["fixed", "free", "per_kg"] as const;
export type DeliveryZoneChargeType = (typeof DELIVERY_ZONE_CHARGE_TYPES)[number];

export type DeliveryZone = {
  id: string;
  district: string;
  thana: string;
  zoneName: string;
  chargeType: DeliveryZoneChargeType;
  deliveryChargePoisha: number;
  perKgBasePoisha: number | null;
  perKgRatePoisha: number | null;
  codEnabled: boolean;
  advanceRequired: boolean;
};

export type DeliveryZoneInput = {
  district: string;
  thana: string;
  zoneName: string;
  chargeType: DeliveryZoneChargeType;
  deliveryChargePoisha: number;
  perKgBasePoisha?: number;
  perKgRatePoisha?: number;
  codEnabled: boolean;
  advanceRequired: boolean;
};

export function listDeliveryZones(accessToken: string): Promise<DeliveryZone[]> {
  return get<DeliveryZone[]>("/admin/settings/delivery-zones", authHeader(accessToken));
}

export function createDeliveryZone(accessToken: string, input: DeliveryZoneInput): Promise<DeliveryZone> {
  return post<DeliveryZone>("/admin/settings/delivery-zones", input, authHeader(accessToken));
}

export function updateDeliveryZone(
  accessToken: string,
  id: string,
  input: DeliveryZoneInput
): Promise<DeliveryZone> {
  return put<DeliveryZone>(`/admin/settings/delivery-zones/${encodeURIComponent(id)}`, input, authHeader(accessToken));
}

export type ShippingSettings = {
  freeShippingThresholdPoisha: number | null;
};

export function getShippingSettings(accessToken: string): Promise<ShippingSettings> {
  return get<ShippingSettings>("/admin/settings/shipping", authHeader(accessToken));
}

export function updateShippingSettings(
  accessToken: string,
  freeShippingThresholdPoisha: number | null
): Promise<ShippingSettings> {
  return put<ShippingSettings>("/admin/settings/shipping", { freeShippingThresholdPoisha }, authHeader(accessToken));
}

// --- Coupons (specs/coupons.md) — Owner/Manager only, same gate as
// courier-district-defaults/delivery-zones.
export const COUPON_TYPES = ["percent", "fixed"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const COUPON_SCOPES = ["all", "category", "product"] as const;
export type CouponScope = (typeof COUPON_SCOPES)[number];

export type AdminCoupon = {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minOrderPoisha: number | null;
  maxUsesTotal: number | null;
  usesTotal: number;
  maxUsesPerCustomer: number | null;
  validFrom: string | null;
  validUntil: string | null;
  scope: CouponScope;
  scopeIds: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateCouponInput = {
  code: string;
  type: CouponType;
  value: number;
  minOrderPoisha?: number;
  maxUsesTotal?: number;
  maxUsesPerCustomer?: number;
  validFrom?: string;
  validUntil?: string;
  scope?: CouponScope;
  scopeIds?: string[];
};

export type UpdateCouponInput = {
  code?: string;
  type?: CouponType;
  value?: number;
  minOrderPoisha?: number | null;
  maxUsesTotal?: number | null;
  maxUsesPerCustomer?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  scope?: CouponScope;
  scopeIds?: string[];
  active?: boolean;
};

export function listCoupons(accessToken: string): Promise<AdminCoupon[]> {
  return get<AdminCoupon[]>("/admin/coupons", authHeader(accessToken));
}

export function createCoupon(accessToken: string, input: CreateCouponInput): Promise<AdminCoupon> {
  return post<AdminCoupon>("/admin/coupons", input, authHeader(accessToken));
}

export function updateCoupon(accessToken: string, id: string, input: UpdateCouponInput): Promise<AdminCoupon> {
  return put<AdminCoupon>(`/admin/coupons/${encodeURIComponent(id)}`, input, authHeader(accessToken));
}

// --- Store settings (specs/store-settings.md) — store/legal facts and logo,
// Owner/Manager. GET itself is the access gate: a 403 means neither role.
export type StoreSettings = {
  storeName: string;
  logoUrl: string | null;
  tradeLicenceNumber: string | null;
  businessId: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  contactAddress: string | null;
  policyTermsBn: string | null;
  policyTermsEn: string | null;
  policyPrivacyBn: string | null;
  policyPrivacyEn: string | null;
  policyReturnExchangeBn: string | null;
  policyReturnExchangeEn: string | null;
  whatsappNumber: string | null;
  facebookPageUsername: string | null;
  storefrontTheme: StorefrontThemeKey;
  updatedAt: string | null;
  updatedBy: string | null;
};

// Must match STOREFRONT_THEME_KEYS in apps/api's store-settings registry.
export type StorefrontThemeKey = "queens-classic" | "clean-neutral" | "eid-festive";

export function updateStorefrontTheme(accessToken: string, storefrontTheme: StorefrontThemeKey): Promise<StoreSettings> {
  return patch<StoreSettings>("/admin/settings/store", { storefrontTheme }, authHeader(accessToken));
}

export type UpdateStoreSettingsInput = Partial<
  Omit<StoreSettings, "logoUrl" | "updatedAt" | "updatedBy">
>;

export function getStoreSettings(accessToken: string): Promise<StoreSettings> {
  return get<StoreSettings>("/admin/settings/store", authHeader(accessToken));
}

export function updateStoreSettings(accessToken: string, input: UpdateStoreSettingsInput): Promise<StoreSettings> {
  return patch<StoreSettings>("/admin/settings/store", input, authHeader(accessToken));
}

export function uploadStoreLogo(
  accessToken: string,
  input: { filename: string; mimeType: string; dataBase64: string }
): Promise<StoreSettings> {
  return post<StoreSettings>("/admin/settings/store/logo", input, authHeader(accessToken));
}

// --- Payment/courier credentials (specs/store-settings.md) — Owner only.
// A saved value is never returned; only isSet/maskedValue.
export type CredentialProvider = "sslcommerz" | "sms" | "pathao" | "steadfast" | "meta";

export type PaymentCredential = {
  key: string;
  label: string;
  description: string;
  provider: CredentialProvider;
  isSet: boolean;
  maskedValue: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

export function listPaymentCredentials(accessToken: string): Promise<PaymentCredential[]> {
  return get<PaymentCredential[]>("/admin/settings/payment-credentials", authHeader(accessToken));
}

export function setPaymentCredential(accessToken: string, key: string, value: string): Promise<void> {
  return put<void>(`/admin/settings/payment-credentials/${encodeURIComponent(key)}`, { value }, authHeader(accessToken));
}

export function clearPaymentCredential(accessToken: string, key: string): Promise<void> {
  return del<void>(`/admin/settings/payment-credentials/${encodeURIComponent(key)}`, authHeader(accessToken));
}

// --- Message templates (specs/store-settings.md) — Owner/Manager.
export const MESSAGE_CHANNELS = ["sms", "whatsapp", "email"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const MESSAGE_LANGUAGES = ["bn", "en"] as const;
export type MessageLanguage = (typeof MESSAGE_LANGUAGES)[number];

export type MessageTemplate = {
  key: string;
  label: string;
  description: string;
  channel: MessageChannel;
  language: MessageLanguage;
  variables: string[];
  body: string;
  active: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

export function listMessageTemplates(accessToken: string): Promise<MessageTemplate[]> {
  return get<MessageTemplate[]>("/admin/settings/message-templates", authHeader(accessToken));
}

export function setMessageTemplate(
  accessToken: string,
  key: string,
  channel: MessageChannel,
  language: MessageLanguage,
  input: { body: string; active: boolean }
): Promise<void> {
  return put<void>(
    `/admin/settings/message-templates/${encodeURIComponent(key)}/${channel}/${language}`,
    input,
    authHeader(accessToken)
  );
}

// --- Dashboard and reports (specs/dashboard-reports.md) — Owner/Manager/
// Order desk per the PRD's "Reports" permissions row; Packer/Support/
// Content editor get a 403 (copyForApiError's generic FORBIDDEN_MESSAGE).
export type LowStockVariant = {
  variantId: string;
  productId: string;
  sku: string;
  size: string;
  colour: string;
  productTitleEn: string | null;
  productTitleBn: string | null;
  available: number;
};

export type AdminDashboard = {
  todayOrderCount: number;
  todayRevenuePoisha: number;
  pendingConfirmationCount: number;
  readyToDispatchCount: number;
  codDueFromCouriers: { orderCount: number; amountPoisha: number };
  lowStockVariants: LowStockVariant[];
};

export function getAdminDashboard(accessToken: string): Promise<AdminDashboard> {
  return get<AdminDashboard>("/admin/dashboard", authHeader(accessToken));
}

export const SALES_REPORT_GROUP_BYS = ["day", "category", "product", "channel"] as const;
export type SalesReportGroupBy = (typeof SALES_REPORT_GROUP_BYS)[number];

export type SalesReportRow = {
  key: string;
  label: string;
  orderCount: number;
  itemsSold: number;
  revenuePoisha: number;
};

export type SalesReport = {
  groupBy: SalesReportGroupBy;
  from: string;
  to: string;
  rows: SalesReportRow[];
};

export type SalesReportFilter = { groupBy: SalesReportGroupBy; from?: string; to?: string };

export function getSalesReport(accessToken: string, filter: SalesReportFilter): Promise<SalesReport> {
  const qs = toQueryString({ group_by: filter.groupBy, from: filter.from, to: filter.to });
  return get<SalesReport>(`/admin/reports/sales${qs}`, authHeader(accessToken));
}

// Binary CSV response — doesn't go through the JSON `request()` wrapper, same
// precedent as downloadCourierDocument's PDF blob fetch above.
export async function downloadSalesReportCsv(accessToken: string, filter: SalesReportFilter): Promise<Blob> {
  const qs = toQueryString({ group_by: filter.groupBy, from: filter.from, to: filter.to, format: "csv" });
  let response: Response;
  try {
    response = await fetch(`${API_URL}/admin/reports/sales${qs}`, {
      method: "GET",
      credentials: "include",
      headers: authHeader(accessToken),
    });
  } catch {
    throw new ApiError(0, "Network request failed");
  }
  if (!response.ok) {
    const text = await response.text();
    let body: ErrorBody = {};
    try {
      body = text ? (JSON.parse(text) as ErrorBody) : {};
    } catch {
      body = {};
    }
    throw new ApiError(response.status, body.message ?? "Request failed", body.code);
  }
  return response.blob();
}
