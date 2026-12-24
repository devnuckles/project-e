import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";
import { STOREFRONT_THEME_KEYS, type StorefrontThemeKey } from "../../domain/storefront-theme-registry";

/** specs/store-settings.md #2 — PATCH, every field optional (partial update). */
export class UpdateStoreSettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() storeName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() tradeLicenceNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() businessId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactEmail?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactAddress?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyTermsBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyTermsEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyPrivacyBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyPrivacyEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyReturnExchangeBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() policyReturnExchangeEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() whatsappNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() facebookPageUsername?: string;
  @ApiPropertyOptional({ enum: STOREFRONT_THEME_KEYS })
  @IsOptional()
  @IsIn(STOREFRONT_THEME_KEYS)
  storefrontTheme?: StorefrontThemeKey;
}
