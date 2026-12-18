import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { ListMessageTemplates } from "../application/list-message-templates";
import { SetMessageTemplate } from "../application/set-message-template";
import type { MessageChannel, MessageLanguage } from "../domain/message-template-registry";
import { SetMessageTemplateDto } from "./dto/set-message-template.dto";

/** specs/store-settings.md #12-17 — Owner/Manager. */
@ApiTags("admin-message-templates")
@ApiBearerAuth()
@Controller("admin/settings/message-templates")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class MessageTemplatesController {
  constructor(
    private readonly listMessageTemplates: ListMessageTemplates,
    private readonly setMessageTemplate: SetMessageTemplate
  ) {}

  @Get()
  @ApiOperation({ summary: "List every registry key x allowed-channel x language combination (specs/store-settings.md #13)" })
  async list() {
    return this.listMessageTemplates.execute();
  }

  @Put(":key/:channel/:language")
  @ApiOperation({ summary: "Save a template's body/active state (specs/store-settings.md #14)" })
  async set(
    @Param("key") key: string,
    @Param("channel") channel: MessageChannel,
    @Param("language") language: MessageLanguage,
    @Body() dto: SetMessageTemplateDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<void> {
    await this.setMessageTemplate.execute({
      key,
      channel,
      language,
      body: dto.body,
      active: dto.active,
      actorId: user.sub,
    });
  }
}
