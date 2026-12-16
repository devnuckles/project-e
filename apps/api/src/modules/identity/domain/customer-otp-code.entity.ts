export interface CustomerOtpCodeProps {
  readonly id: string;
  readonly phone: string;
  readonly codeHash: string;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly requestedIp: string | null;
}

export class CustomerOtpCode {
  constructor(private readonly props: CustomerOtpCodeProps) {}

  get id(): string {
    return this.props.id;
  }

  get codeHash(): string {
    return this.props.codeHash;
  }

  isUsable(now: Date): boolean {
    return this.props.consumedAt === null && now.getTime() < this.props.expiresAt.getTime();
  }

  toProps(): CustomerOtpCodeProps {
    return { ...this.props };
  }
}
