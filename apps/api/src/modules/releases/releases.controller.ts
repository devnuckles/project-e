import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../identity/interface/guards/jwt-auth.guard";
import { RolesGuard } from "../identity/interface/guards/roles.guard";
import { ReleasesService } from "./releases.service";

/** Read-only, any authenticated staff role (no @Roles() on either route) — internal operational transparency, nothing sensitive. */
@ApiTags("admin-releases")
@ApiBearerAuth()
@Controller("admin/releases")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  @Get()
  @ApiOperation({ summary: "List release notes, newest first" })
  async list() {
    return this.releases.list();
  }

  @Get(":version")
  @ApiOperation({ summary: "Read one release note's full text" })
  async get(@Param("version") version: string) {
    return this.releases.get(version);
  }
}
