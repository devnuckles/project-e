import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ChangeStaffRole } from "../application/change-staff-role";
import { CreateStaffAccount } from "../application/create-staff-account";
import { DeactivateStaffAccount } from "../application/deactivate-staff-account";
import { ForceTotpReset } from "../application/force-totp-reset";
import { ListStaffAccounts } from "../application/list-staff-accounts";
import { ReactivateStaffAccount } from "../application/reactivate-staff-account";
import type { AccessTokenClaims } from "../domain/ports/token.service";
import type { StaffAccount } from "../domain/staff-account.entity";
import { ChangeStaffRoleDto, CreateStaffAccountDto, StaffAccountResponseDto } from "./dto/staff-management.dto";
import { CurrentUser } from "./guards/current-user.decorator";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { Roles } from "./guards/roles.decorator";
import { RolesGuard } from "./guards/roles.guard";

/**
 * specs/staff-management.md. Every route here is Owner-only — the
 * self-service `/auth/change-password` endpoint lives on IdentityController
 * instead, since it's an auth action any staff member can call on their own
 * account, not an admin-management one.
 */
@ApiTags("admin-staff")
@ApiBearerAuth()
@Controller("admin/staff")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner")
export class StaffManagementController {
  constructor(
    private readonly createStaffAccount: CreateStaffAccount,
    private readonly listStaffAccounts: ListStaffAccounts,
    private readonly changeStaffRole: ChangeStaffRole,
    private readonly deactivateStaffAccount: DeactivateStaffAccount,
    private readonly reactivateStaffAccount: ReactivateStaffAccount,
    private readonly forceTotpReset: ForceTotpReset
  ) {}

  @Post()
  @ApiOperation({ summary: "Create a staff account (specs/staff-management.md #1)" })
  async create(
    @Body() dto: CreateStaffAccountDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<StaffAccountResponseDto> {
    const account = await this.createStaffAccount.execute({
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      role: dto.role,
      temporaryPassword: dto.temporaryPassword,
      actorId: user.sub,
    });
    return toResponseDto(account);
  }

  @Get()
  @ApiOperation({ summary: "List staff accounts (specs/staff-management.md #2) — never includes secret fields" })
  async list(): Promise<StaffAccountResponseDto[]> {
    const accounts = await this.listStaffAccounts.execute();
    return accounts.map(toResponseDto);
  }

  @Patch(":id/role")
  @ApiOperation({ summary: "Change an account's role; bumps token_version (specs/staff-management.md #3)" })
  async changeRole(
    @Param("id") id: string,
    @Body() dto: ChangeStaffRoleDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<StaffAccountResponseDto> {
    const account = await this.changeStaffRole.execute({ staffAccountId: id, newRole: dto.role, actorId: user.sub });
    return toResponseDto(account);
  }

  @Post(":id/deactivate")
  @ApiOperation({ summary: "Deactivate an account; not self (specs/staff-management.md #4)" })
  async deactivate(
    @Param("id") id: string,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<StaffAccountResponseDto> {
    const account = await this.deactivateStaffAccount.execute({ staffAccountId: id, actorId: user.sub });
    return toResponseDto(account);
  }

  @Post(":id/reactivate")
  @ApiOperation({ summary: "Reactivate an account (specs/staff-management.md #5)" })
  async reactivate(
    @Param("id") id: string,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<StaffAccountResponseDto> {
    const account = await this.reactivateStaffAccount.execute({ staffAccountId: id, actorId: user.sub });
    return toResponseDto(account);
  }

  @Post(":id/force-totp-reset")
  @ApiOperation({ summary: "Clear TOTP enrollment, force re-setup next login (specs/staff-management.md #6)" })
  async forceTotpResetHandler(
    @Param("id") id: string,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<StaffAccountResponseDto> {
    const account = await this.forceTotpReset.execute({ staffAccountId: id, actorId: user.sub });
    return toResponseDto(account);
  }
}

/** Explicit field-by-field mapping — never a spread of the entity (specs/staff-management.md #2 / Security notes). */
function toResponseDto(account: StaffAccount): StaffAccountResponseDto {
  return {
    id: account.id,
    email: account.email,
    phone: account.phone,
    role: account.role,
    active: account.active,
    totpEnabled: account.totpEnabled,
    createdAt: account.createdAt.toISOString(),
  };
}
