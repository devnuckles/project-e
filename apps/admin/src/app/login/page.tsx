"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { StaffLoginResult, TotpLoginResult } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { CredentialsForm } from "./_components/credentials-form";
import { TotpCodeForm } from "./_components/totp-code-form";
import { TotpEnroll, type EnrollMode } from "./_components/totp-enroll";

// One route, internal step state — chosen over separate /login/totp and
// /login/enroll routes because the pending-login token and (for the
// reenrollment branch) the access token are only ever held in memory here,
// never put in the URL or sessionStorage. A page reload mid-flow just
// restarts login, which is the safer default for a secret-bearing token.
type Step =
  | { kind: "credentials"; notice?: string }
  | { kind: "totp"; pendingLoginToken: string }
  | { kind: "enroll"; mode: EnrollMode; notice?: string };

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const [step, setStep] = useState<Step>({ kind: "credentials" });

  // Already signed in (e.g. silent refresh on load succeeded) — don't show
  // the login form.
  useEffect(() => {
    if (auth.status === "authenticated") {
      router.replace("/");
    }
  }, [auth.status, router]);

  function handleCredentialsSuccess(result: StaffLoginResult) {
    if (result.status === "session_issued") {
      auth.setSession(result.accessToken);
      router.replace("/");
      return;
    }
    if (result.status === "requires_totp_code") {
      setStep({ kind: "totp", pendingLoginToken: result.pendingLoginToken });
      return;
    }
    setStep({ kind: "enroll", mode: { kind: "first-time", pendingLoginToken: result.pendingLoginToken } });
  }

  function handleTotpSuccess(result: TotpLoginResult) {
    if (result.mustReenrollTotp) {
      setStep({
        kind: "enroll",
        mode: { kind: "reenroll", accessToken: result.accessToken },
        notice: "You used a backup code — set up a new authenticator before continuing.",
      });
      return;
    }
    auth.setSession(result.accessToken);
    router.replace("/");
  }

  function handleExpired() {
    setStep({ kind: "credentials", notice: "Your login session expired — please start again." });
  }

  function handleEnrollSuccess(accessToken: string) {
    auth.setSession(accessToken);
    router.replace("/");
  }

  if (auth.status === "authenticated") {
    return null;
  }

  if (step.kind === "credentials") {
    return <CredentialsForm onSuccess={handleCredentialsSuccess} noticeMessage={step.notice} />;
  }

  if (step.kind === "totp") {
    return (
      <TotpCodeForm pendingLoginToken={step.pendingLoginToken} onSuccess={handleTotpSuccess} onExpired={handleExpired} />
    );
  }

  return (
    <TotpEnroll mode={step.mode} noticeMessage={step.notice} onSuccess={handleEnrollSuccess} onExpired={handleExpired} />
  );
}
