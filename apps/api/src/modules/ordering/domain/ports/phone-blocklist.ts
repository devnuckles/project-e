/**
 * specs/checkout.md #10/#24: the `blocklisted_phone` risk flag. The real
 * blocklist (who's on it, how they got added) is owned by the Customers
 * bounded context — this port just lets Ordering trigger the check and
 * attach the flag, per the spec's own framing ("blocklist lookup itself is
 * owned by the future Customers feature; checkout only triggers the
 * check"). See `CustomersBackedPhoneBlocklist` for the real adapter.
 */
export interface PhoneBlocklist {
  isBlocked(phone: string): Promise<boolean>;
}
