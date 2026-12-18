import type { CredentialOverride } from "../credential.entity";

export interface CredentialRepository {
  findAll(): Promise<readonly CredentialOverride[]>;
  findByKey(key: string): Promise<CredentialOverride | null>;
  upsert(key: string, valueEncrypted: string, updatedBy: string | null): Promise<CredentialOverride>;
  clear(key: string): Promise<void>;
}
