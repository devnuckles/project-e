import { Pool } from "pg";

/**
 * One-time bootstrap: every other staff account is created by an owner
 * through the (future) staff-management screens, but the very first owner
 * account has no one to create it. Run with:
 *   OWNER_EMAIL=you@example.com OWNER_PASSWORD=... bun run seed:owner
 * Idempotent — re-running with the same email resets that account's
 * password instead of failing, so it also works as a local password reset.
 */
async function main(): Promise<void> {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  const phone = process.env.OWNER_PHONE ?? null;

  if (!email || !password) {
    console.error("Set OWNER_EMAIL and OWNER_PASSWORD (optionally OWNER_PHONE) and re-run.");
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("OWNER_PASSWORD must be at least 12 characters.");
    process.exit(1);
  }

  const passwordHash = await Bun.password.hash(password, {
    algorithm: "argon2id",
    timeCost: 3,
    memoryCost: 65536,
  });

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const result = await pool.query<{ id: string }>(
      `INSERT INTO staff_accounts (id, email, phone, password_hash, role, active)
       VALUES (gen_random_uuid(), $1, $2, $3, 'owner', true)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash, active = true
       RETURNING id`,
      [email, phone, passwordHash]
    );
    console.log(`Owner account ready: ${email} (id ${result.rows[0]?.id}).`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
