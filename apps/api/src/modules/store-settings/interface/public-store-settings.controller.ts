import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { GetPublicStoreSettings } from "../application/get-public-store-settings";

/**
 * specs/social-order-buttons.md #1 — no auth: `apps/web`'s product page
 * needs this to build the "Order on WhatsApp"/"Order on Messenger" links
 * before a customer is signed in to anything. Deliberately not nested under
 * `/admin` and not reusing `StoreSettingsController` (that one is
 * `@Roles("owner","manager")` at the class level) — a separate controller
 * keeps "public" and "staff-only" never sharing a guard decision.
 */
@ApiTags("public-store-settings")
@Controller("store-settings/public")
export class PublicStoreSettingsController {
  constructor(private readonly getPublicStoreSettings: GetPublicStoreSettings) {}

  @Get()
  @ApiOperation({ summary: "Read the storefront-safe subset of store settings (specs/social-order-buttons.md #1)" })
  async get() {
    return this.getPublicStoreSettings.execute();
  }
}
