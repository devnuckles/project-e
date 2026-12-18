import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

/**
 * specs/store-settings.md #3 — same base64-JSON shape as Catalog's
 * AddProductImageDto; no multer needed for a stand-in storage adapter.
 */
export class UploadStoreLogoDto {
  @ApiProperty() @IsString() filename!: string;
  @ApiProperty() @IsString() mimeType!: string;
  @ApiProperty({ description: "Base64-encoded file bytes" }) @IsString() dataBase64!: string;
}
