export interface FeatureFlagDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly defaultEnabled: boolean;
}

/**
 * specs/feature-flags.md #1: a flag only exists once a feature registers it
 * here — PUT /admin/feature-flags/:key 404s for any key not listed, it is
 * never created on the fly.
 */
export const FEATURE_FLAG_REGISTRY: readonly FeatureFlagDefinition[] = [
  {
    key: "checkout.guest_checkout",
    label: "Guest checkout",
    description:
      "Allow placing an order without signing in first (specs/checkout.md #17). Turning this off requires every customer to sign in by phone code before checking out.",
    defaultEnabled: true,
  },
  {
    key: "auth.customer_otp_login",
    label: "Customer sign-in by phone code",
    description:
      "Allow customers to sign in with a phone number + OTP code (specs/auth.md #15). Turning this off disables both the request-code and verify-code endpoints; staff login is unaffected.",
    defaultEnabled: true,
  },
  {
    key: "auth.login_captcha",
    label: "Login captcha",
    description:
      "Show a 4-digit number captcha before staff login and customer OTP requests (specs/auth.md). Turning this off hides the captcha step from both frontends and the API accepts the request without one, exactly as before this flag existed.",
    defaultEnabled: false,
  },
  {
    key: "courier.pathao_enabled",
    label: "Pathao courier bookings",
    description:
      "Owner kill-switch for Pathao (specs/courier-booking.md). Turning this off rejects any new booking that would use Pathao (an explicit override or a district default) with FEATURE_DISABLED, without touching courier_district_defaults or a redeploy.",
    defaultEnabled: true,
  },
  {
    key: "courier.steadfast_enabled",
    label: "Steadfast courier bookings",
    description:
      "Owner kill-switch for Steadfast (specs/courier-booking.md). Turning this off rejects any new booking that would use Steadfast (an explicit override or a district default) with FEATURE_DISABLED, without touching courier_district_defaults or a redeploy.",
    defaultEnabled: true,
  },
  {
    key: "auth.totp_required.owner",
    label: "Mandatory 2FA — Owner",
    description:
      "Require TOTP two-factor setup before an Owner account can log in (specs/auth.md #8a). Off by default — until an Owner turns this on, Owner login works with password alone (TOTP stays available to enroll voluntarily; once enrolled, it's always checked).",
    defaultEnabled: false,
  },
  {
    key: "auth.totp_required.manager",
    label: "Mandatory 2FA — Manager",
    description: "Same as auth.totp_required.owner, for the Manager role.",
    defaultEnabled: false,
  },
  {
    key: "auth.totp_required.order_desk",
    label: "Mandatory 2FA — Order desk",
    description: "Same as auth.totp_required.owner, for the Order desk role.",
    defaultEnabled: false,
  },
  {
    key: "auth.totp_required.packer",
    label: "Mandatory 2FA — Packer/dispatcher",
    description: "Same as auth.totp_required.owner, for the Packer/dispatcher role.",
    defaultEnabled: false,
  },
  {
    key: "auth.totp_required.support",
    label: "Mandatory 2FA — Support agent",
    description: "Same as auth.totp_required.owner, for the Support agent role.",
    defaultEnabled: false,
  },
  {
    key: "auth.totp_required.content_editor",
    label: "Mandatory 2FA — Content editor",
    description: "Same as auth.totp_required.owner, for the Content editor role.",
    defaultEnabled: false,
  },
];
