/**
 * Money is always an integer count of poisha (1/100 taka) — per AGENTS.md's
 * "Money is stored as integers (poisha), never floats." A float here would
 * silently reintroduce the rounding-error class this type exists to remove.
 */
export class Money {
  private constructor(private readonly poisha: number) {}

  static fromPoisha(poisha: number): Money {
    if (!Number.isInteger(poisha)) {
      throw new TypeError(`Money.fromPoisha requires an integer, got ${poisha}`);
    }
    if (poisha < 0) {
      throw new RangeError(`Money.fromPoisha requires a non-negative value, got ${poisha}`);
    }
    return new Money(poisha);
  }

  static zero(): Money {
    return new Money(0);
  }

  toPoisha(): number {
    return this.poisha;
  }

  add(other: Money): Money {
    return Money.fromPoisha(this.poisha + other.poisha);
  }

  subtract(other: Money): Money {
    return Money.fromPoisha(this.poisha - other.poisha);
  }

  multiply(factor: number): Money {
    if (!Number.isInteger(factor) || factor < 0) {
      throw new RangeError(`Money.multiply requires a non-negative integer factor, got ${factor}`);
    }
    return Money.fromPoisha(this.poisha * factor);
  }

  equals(other: Money): boolean {
    return this.poisha === other.poisha;
  }

  isGreaterThan(other: Money): boolean {
    return this.poisha > other.poisha;
  }

  /** `৳1,290.50`-style display. Formatting only — never parse this back. */
  formatTaka(): string {
    const taka = Math.floor(this.poisha / 100);
    const poishaRemainder = this.poisha % 100;
    const takaFormatted = taka.toLocaleString("en-US");
    return poishaRemainder === 0
      ? `৳${takaFormatted}`
      : `৳${takaFormatted}.${poishaRemainder.toString().padStart(2, "0")}`;
  }
}
