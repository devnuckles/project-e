export interface CredentialOverrideProps {
  readonly key: string;
  readonly valueEncrypted: string;
  readonly updatedAt: Date;
  readonly updatedBy: string | null;
}

/** A stored, encrypted credential — only exists once an Owner has set it at least once. */
export class CredentialOverride {
  constructor(private readonly props: CredentialOverrideProps) {}

  get key(): string {
    return this.props.key;
  }

  get valueEncrypted(): string {
    return this.props.valueEncrypted;
  }

  toProps(): CredentialOverrideProps {
    return { ...this.props };
  }
}
