import { describe, expect, it } from "bun:test";
import { MAX_IMAGE_BYTES, validateImageUpload } from "./media-validation";
import { MediaTooLargeError, UnsupportedMediaTypeError } from "./media.errors";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const GIF = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const ICO = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]);
const AVIF = Buffer.concat([Buffer.from([0x00, 0x00, 0x00, 0x1c]), Buffer.from("ftyp", "ascii"), Buffer.from("avif", "ascii")]);

describe("validateImageUpload", () => {
  it("accepts a real png/jpeg/gif/ico/avif", () => {
    expect(() => validateImageUpload({ mimeType: "image/png", data: PNG })).not.toThrow();
    expect(() => validateImageUpload({ mimeType: "image/jpeg", data: JPEG })).not.toThrow();
    expect(() => validateImageUpload({ mimeType: "image/gif", data: GIF })).not.toThrow();
    expect(() => validateImageUpload({ mimeType: "image/x-icon", data: ICO })).not.toThrow();
    expect(() => validateImageUpload({ mimeType: "image/avif", data: AVIF })).not.toThrow();
  });

  it("rejects bytes that don't match any allowed signature (e.g. SVG text)", () => {
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    expect(() => validateImageUpload({ mimeType: "image/svg+xml", data: svg })).toThrow(UnsupportedMediaTypeError);
  });

  it("rejects a mismatched mimeType even when the bytes are a real allowed signature", () => {
    expect(() => validateImageUpload({ mimeType: "image/png", data: JPEG })).toThrow(UnsupportedMediaTypeError);
  });

  it("rejects an upload over the 5MB cap", () => {
    const oversized = Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)]);
    expect(() => validateImageUpload({ mimeType: "image/png", data: oversized })).toThrow(MediaTooLargeError);
  });

  it("rejects plain garbage bytes", () => {
    expect(() => validateImageUpload({ mimeType: "image/png", data: Buffer.from("not-an-image") })).toThrow(UnsupportedMediaTypeError);
  });
});
