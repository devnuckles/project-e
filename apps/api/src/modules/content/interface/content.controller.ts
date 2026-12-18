import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ListActiveBanners } from "../application/list-active-banners";

/** specs/merchandising.md #7: only currently-live banners, sort_order ascending — public, unauthenticated. */
@ApiTags("content")
@Controller("content")
export class ContentController {
  constructor(private readonly listActiveBanners: ListActiveBanners) {}

  @Get("banners/active")
  @ApiOperation({ summary: "Currently-live banners (active + within schedule), sort_order ascending" })
  async activeBanners() {
    return this.listActiveBanners.execute();
  }
}
