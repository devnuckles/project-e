export interface UploadedMedia {
  readonly filename: string;
  readonly mimeType: string;
  readonly data: Buffer;
}

export interface StoredMedia {
  readonly url: string;
}

/**
 * specs/catalog.md #6. Resizing/compression (e.g. the `sharp` package) uses
 * native bindings with uncertain Bun compatibility — the same category of
 * risk Identity deliberately avoided for password hashing by using Bun's
 * built-in Bun.password instead of the `argon2` npm package. No such
 * resize/compress step is implemented yet; whatever adapter is bound here
 * decides how (or whether) it processes the file before storing it.
 */
export interface MediaStorage {
  upload(media: UploadedMedia): Promise<StoredMedia>;
}
