import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { GetHomeLayout } from "../application/get-home-layout";
import { ListActiveBanners } from "../application/list-active-banners";

/**
 * specs/merchandising.md #7: only currently-live banners, sort_order
 * ascending — public, unauthenticated. specs/home-layout.md: same no-auth
 * read for the home-page section order, for the storefront.
 */
@ApiTags("content")
@Controller("content")
export class ContentController {
  constructor(
    private readonly listActiveBanners: ListActiveBanners,
    private readonly getHomeLayout: GetHomeLayout
  ) {}

  @Get("banners/active")
  @ApiOperation({ summary: "Currently-live banners (active + within schedule), sort_order ascending" })
  async activeBanners() {
    return this.listActiveBanners.execute();
  }

  @Get("home-layout")
  @ApiOperation({ summary: "Current home-page section order/enabled state (specs/home-layout.md)" })
  async homeLayout() {
    return this.getHomeLayout.execute();
  }
}
