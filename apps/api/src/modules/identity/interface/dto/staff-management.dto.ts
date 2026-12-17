import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsOptional,
  IsString,
  MinLength,
  Validate,
  type ValidationArguments,
  type ValidatorConstraintInterface,
  ValidatorConstraint,
} from "class-validator";
import { STAFF_ROLES, type StaffRole } from "../../domain/identity.types";

/** Minimum password length for both account-creation and change-password (specs/staff-management.md's proposed default). */
export const MIN_PASSWORD_LENGTH = 12;

/** Mirrors the DB's staff_accounts_identifier_chk — never validated differently than the constraint it stands in for. */
@ValidatorConstraint({ name: "atLeastOneIdentifier", async: false })
class AtLeastOneIdentifierConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const dto = args.object as CreateStaffAccountDto;
    return Boolean(dto.email) || Boolean(dto.phone);
  }

  defaultMessage(): string {
    return "At least one of email or phone is required.";
  }
}

export class CreateStaffAccountDto {
  @ApiPropertyOptional({ example: "staff@queensexport.com" })
  @IsOptional()
  @IsString()
  email?: string | null;

  @ApiPropertyOptional({ example: "+8801xxxxxxxxx" })
  @IsOptional()
  @IsString()
  phone?: string | null;

  // Attached to `role` (always required, never @IsOptional-gated) rather
  // than to email/phone themselves: class-validator's @IsOptional() skips
  // every other decorator on *that same property* when its value is
  // undefined, which would silently skip this cross-field check whenever
  // email was omitted — exactly the case it exists to catch.
  @ApiProperty({ enum: STAFF_ROLES })
  @IsIn(STAFF_ROLES)
  @Validate(AtLeastOneIdentifierConstraint)
  role!: StaffRole;

  @ApiProperty({ description: "Owner sets this directly and relays it out of band — no auto-generation/delivery." })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  temporaryPassword!: string;
}

export class ChangeStaffRoleDto {
  @ApiProperty({ enum: STAFF_ROLES })
  @IsIn(STAFF_ROLES)
  role!: StaffRole;
}

/** Explicit, field-by-field — never a spread of the entity (never password_hash/totp_secret_encrypted/backup_code_hashes). */
export class StaffAccountResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ nullable: true, type: String }) email!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ enum: STAFF_ROLES }) role!: StaffRole;
  @ApiProperty() active!: boolean;
  @ApiProperty() totpEnabled!: boolean;
  @ApiProperty() createdAt!: string;
}
