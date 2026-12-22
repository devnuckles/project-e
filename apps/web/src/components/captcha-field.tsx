"use client";

/**
 * Rendered only when POST /auth/captcha/challenge comes back `enabled: true`
 * (the `auth.login_captcha` flag) — a plain 4-digit code the shopper re-types,
 * not a distorted image captcha (same no-native-image-library reasoning as
 * the API's MediaStorage comment). It's bot friction on top of the existing
 * rate limits, not a replacement for them.
 */
export function CaptchaField({
  digits,
  answer,
  onAnswerChange,
  onRefresh,
  disabled,
  error,
}: {
  digits: string;
  answer: string;
  onAnswerChange: (value: string) => void;
  onRefresh: () => void;
  disabled?: boolean;
  error?: string | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="captcha-answer" className="text-sm font-medium text-midnight">
        Enter the 4 digits shown
      </label>
      <div className="flex items-center gap-3">
        <div
          aria-hidden
          className="select-none rounded-md border border-midnight/20 bg-petal px-4 py-2 font-mono text-xl font-bold tracking-[0.4em] text-midnight"
          style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(30,11,54,0.06) 0 2px, transparent 2px 8px)" }}
        >
          {digits}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={disabled}
          className="min-h-[44px] px-2 text-sm text-deep-orchid underline-offset-2 hover:underline disabled:opacity-60"
        >
          New code
        </button>
      </div>
      <input
        id="captcha-answer"
        name="captcha-answer"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoComplete="off"
        placeholder="0000"
        value={answer}
        onChange={(event) => onAnswerChange(event.target.value.replace(/[^0-9]/g, ""))}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "captcha-answer-error" : undefined}
        className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base tracking-[0.3em] text-midnight placeholder:tracking-normal placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
      />
      {error ? (
        <p id="captcha-answer-error" className="text-sm text-deep-orchid">
          {error}
        </p>
      ) : null}
    </div>
  );
}
