export interface FeatureFlagOverrideProps {
  readonly key: string;
  readonly enabled: boolean;
  readonly updatedAt: Date;
  readonly updatedBy: string | null;
}

/** A stored override row — only exists once an Owner has toggled a flag at least once. */
export class FeatureFlagOverride {
  constructor(private readonly props: FeatureFlagOverrideProps) {}

  get key(): string {
    return this.props.key;
  }

  get enabled(): boolean {
    return this.props.enabled;
  }

  toProps(): FeatureFlagOverrideProps {
    return { ...this.props };
  }
}
