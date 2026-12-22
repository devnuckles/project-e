import { describe, expect, it } from "bun:test";
import { CaptchaGate } from "./captcha-gate";
import { CaptchaChallenge } from "../domain/captcha-challenge.entity";
import { InvalidCaptchaError } from "../domain/identity.errors";
import { FakeCaptchaChallengeRepository, FakeFeatureFlagReader, FakeSecretHasher } from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");

function setup(flagEnabled: boolean) {
  const challenges = new FakeCaptchaChallengeRepository();
  const secretHasher = new FakeSecretHasher();
  const gate = new CaptchaGate(challenges, secretHasher, new FakeFeatureFlagReader({ "auth.login_captcha": flagEnabled }));
  return { challenges, secretHasher, gate };
}

describe("CaptchaGate", () => {
  it("is a no-op when the flag is off, even with no challenge/answer given", async () => {
    const { gate } = setup(false);
    await expect(gate.verify({ now })).resolves.toBeUndefined();
  });

  it("rejects a missing challenge/answer when the flag is on", async () => {
    const { gate } = setup(true);
    await expect(gate.verify({ now })).rejects.toThrow(InvalidCaptchaError);
  });

  it("rejects an unknown challenge id", async () => {
    const { gate } = setup(true);
    await expect(gate.verify({ challengeId: "ghost", answer: "1234", now })).rejects.toThrow(InvalidCaptchaError);
  });

  it("rejects a wrong answer", async () => {
    const { challenges, secretHasher, gate } = setup(true);
    await challenges.create(
      new CaptchaChallenge({
        id: "c1",
        codeHash: secretHasher.hash("1234"),
        expiresAt: new Date(now.getTime() + 60_000),
        consumedAt: null,
      })
    );
    await expect(gate.verify({ challengeId: "c1", answer: "9999", now })).rejects.toThrow(InvalidCaptchaError);
  });

  it("rejects an expired challenge", async () => {
    const { challenges, secretHasher, gate } = setup(true);
    await challenges.create(
      new CaptchaChallenge({
        id: "c1",
        codeHash: secretHasher.hash("1234"),
        expiresAt: new Date(now.getTime() - 1),
        consumedAt: null,
      })
    );
    await expect(gate.verify({ challengeId: "c1", answer: "1234", now })).rejects.toThrow(InvalidCaptchaError);
  });

  it("accepts a correct answer once, then rejects reuse of the same challenge", async () => {
    const { challenges, secretHasher, gate } = setup(true);
    await challenges.create(
      new CaptchaChallenge({
        id: "c1",
        codeHash: secretHasher.hash("1234"),
        expiresAt: new Date(now.getTime() + 60_000),
        consumedAt: null,
      })
    );
    await expect(gate.verify({ challengeId: "c1", answer: "1234", now })).resolves.toBeUndefined();
    await expect(gate.verify({ challengeId: "c1", answer: "1234", now })).rejects.toThrow(InvalidCaptchaError);
  });
});
