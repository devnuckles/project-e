export interface CaptchaChallengeProps {
  readonly id: string;
  readonly codeHash: string;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
}

export class CaptchaChallenge {
  constructor(private readonly props: CaptchaChallengeProps) {}

  get id(): string {
    return this.props.id;
  }

  get codeHash(): string {
    return this.props.codeHash;
  }

  isUsable(now: Date): boolean {
    return this.props.consumedAt === null && now.getTime() < this.props.expiresAt.getTime();
  }

  toProps(): CaptchaChallengeProps {
    return { ...this.props };
  }
}
