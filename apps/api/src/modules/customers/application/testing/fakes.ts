import type {
  AddBlocklistedPhoneInput,
  BlocklistedPhoneRepository,
} from "../../domain/ports/blocklisted-phone.repository";
import type { BlocklistedPhone } from "../../domain/customers.types";

let fakeBlocklistedPhoneIdCounter = 0;

export class FakeBlocklistedPhoneRepository implements BlocklistedPhoneRepository {
  private readonly entries: BlocklistedPhone[] = [];

  seed(entry: BlocklistedPhone): void {
    this.entries.push(entry);
  }

  async isBlocked(phone: string): Promise<boolean> {
    return this.entries.some((e) => e.phone === phone);
  }

  async findByPhone(phone: string): Promise<BlocklistedPhone | null> {
    return this.entries.find((e) => e.phone === phone) ?? null;
  }

  async list(): Promise<readonly BlocklistedPhone[]> {
    return [...this.entries];
  }

  async add(input: AddBlocklistedPhoneInput): Promise<BlocklistedPhone> {
    fakeBlocklistedPhoneIdCounter += 1;
    const entry: BlocklistedPhone = {
      id: `fake-blocklisted-phone-${fakeBlocklistedPhoneIdCounter}`,
      phone: input.phone,
      reason: input.reason,
      createdBy: input.createdBy,
      createdAt: new Date(),
    };
    this.entries.push(entry);
    return entry;
  }

  async remove(phone: string): Promise<boolean> {
    const index = this.entries.findIndex((e) => e.phone === phone);
    if (index === -1) return false;
    this.entries.splice(index, 1);
    return true;
  }
}

export function buildBlocklistedPhone(overrides: Partial<BlocklistedPhone> = {}): BlocklistedPhone {
  return {
    id: "blocked-1",
    phone: "+8801812345678",
    reason: "Refused 3 COD parcels",
    createdBy: "owner-1",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}
