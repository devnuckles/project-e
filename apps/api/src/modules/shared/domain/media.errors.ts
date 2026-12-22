import { DomainError } from "./domain-error";

/** The upload's actual bytes don't match one of the allowed image signatures, or the claimed mimeType doesn't match. */
export class UnsupportedMediaTypeError extends DomainError {
  readonly code = "UNSUPPORTED_MEDIA_TYPE";
}

/** The upload exceeds the app-wide max image size. */
export class MediaTooLargeError extends DomainError {
  readonly code = "MEDIA_TOO_LARGE";
}
