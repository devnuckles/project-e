import { Inject, Injectable } from "@nestjs/common";
import type { CredentialDefinition, CredentialProvider } from "../domain/credential-registry";
import type { CredentialEncryptionService } from "../domain/ports/credential-encryption.service";
import type { CredentialRepository } from "../domain/ports/credential.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface PaymentCredentialView {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly provider: CredentialProvider;
  readonly isSet: boolean;
  readonly maskedValue: string | null;
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
}

const MASK_VISIBLE_SUFFIX_LENGTH = 4;

/** specs/store-settings.md #6 — the real value is decrypted only to derive a mask, never returned. */
export function maskCredentialValue(plaintext: string): string {
  if (plaintext.length <= MASK_VISIBLE_SUFFIX_LENGTH) {
    return "••••";
  }
  return `•••• ${plaintext.slice(-MASK_VISIBLE_SUFFIX_LENGTH)}`;
}

/** specs/store-settings.md #6: one view per registry key, merged with any stored (and masked) override. */
@Injectable()
export class ListPaymentCredentials {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.CredentialRepository) private readonly repository: CredentialRepository,
    @Inject(STORE_SETTINGS_TOKENS.CredentialRegistry) private readonly registry: readonly CredentialDefinition[],
    @Inject(STORE_SETTINGS_TOKENS.CredentialEncryption) private readonly encryption: CredentialEncryptionService
  ) {}

  async execute(): Promise<readonly PaymentCredentialView[]> {
    const overrides = await this.repository.findAll();
    const overrideByKey = new Map(overrides.map((override) => [override.key, override.toProps()]));

    return this.registry.map((definition) => {
      const override = overrideByKey.get(definition.key);
      if (!override) {
        return {
          key: definition.key,
          label: definition.label,
          description: definition.description,
          provider: definition.provider,
          isSet: false,
          maskedValue: null,
          updatedAt: null,
          updatedBy: null,
        };
      }

      const plaintext = this.encryption.decrypt(override.valueEncrypted);
      return {
        key: definition.key,
        label: definition.label,
        description: definition.description,
        provider: definition.provider,
        isSet: true,
        maskedValue: maskCredentialValue(plaintext),
        updatedAt: override.updatedAt.toISOString(),
        updatedBy: override.updatedBy,
      };
    });
  }
}
