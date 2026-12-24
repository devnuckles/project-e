"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  getStoreSettings,
  updateStorefrontTheme,
  type StorefrontThemeKey,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  ErrorBanner,
  GhostButton,
  LoadingState,
  PageHeading,
  PrimaryButton,
  SuccessBanner,
} from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; saved: StorefrontThemeKey };

type ThemeOption = {
  key: StorefrontThemeKey;
  name: string;
  description: string;
  // Preview only — real values live in packages/tokens/themes.ts; keep in sync.
  swatch: { background: string; foreground: string; primary: string; accent: string; inverse: string };
};

const THEMES: readonly ThemeOption[] = [
  {
    key: "queens-classic",
    name: "Queen's Classic",
    description: "Brand colours used sparingly: white base, deep orchid on buttons.",
    swatch: { background: "#FFFFFF", foreground: "#1E0B36", primary: "#D61A7F", accent: "#FFF1F7", inverse: "#1E0B36" },
  },
  {
    key: "clean-neutral",
    name: "Clean Neutral",
    description: "Monochrome and minimal, lets product photos do the talking.",
    swatch: { background: "#FFFFFF", foreground: "#18181B", primary: "#1E0B36", accent: "#F4F4F5", inverse: "#18181B" },
  },
  {
    key: "eid-festive",
    name: "Eid Festive",
    description: "Warm ivory with plum and gold, for Eid and festive campaigns.",
    swatch: { background: "#FFFCF5", foreground: "#2B083D", primary: "#3B0B52", accent: "#F5C04A", inverse: "#3B0B52" },
  },
];

/** docs/ui-improvement-plan.md decision 6 — Owner/Manager pick the storefront theme; same gate as settings/store. */
export default function StorefrontThemePage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [selected, setSelected] = useState<StorefrontThemeKey>("queens-classic");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getStoreSettings(accessToken)
      .then((settings) => {
        if (cancelled) return;
        setState({ status: "ready", saved: settings.storefrontTheme });
        setSelected(settings.storefrontTheme);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setSaveError(null);
    setJustSaved(false);
    try {
      const settings = await updateStorefrontTheme(accessToken, selected);
      setState({ status: "ready", saved: settings.storefrontTheme });
      setJustSaved(true);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Storefront theme"
        subtitle="Choose how the customer website looks. The admin panel keeps its own look and isn't affected."
      />

      {state.status === "loading" ? <LoadingState label="Loading theme…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="font-heading text-sm font-semibold text-foreground">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The storefront theme can only be changed by Owner and Manager accounts.
          </p>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={state.message} />
          <GhostButton type="button" onClick={reload}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {state.status === "ready" ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {saveError ? <ErrorBanner message={saveError} /> : null}
          {justSaved ? (
            <SuccessBanner message="Theme saved. The storefront switches to it within about a minute." />
          ) : null}

          <fieldset className="grid gap-4 sm:grid-cols-3" disabled={saving}>
            <legend className="sr-only">Storefront theme</legend>
            {THEMES.map((theme) => {
              const isSelected = selected === theme.key;
              return (
                <label
                  key={theme.key}
                  className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-card transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring ${
                    isSelected ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/30"
                  }`}
                >
                  <input
                    type="radio"
                    name="storefront-theme"
                    value={theme.key}
                    checked={isSelected}
                    onChange={() => {
                      setSelected(theme.key);
                      setJustSaved(false);
                    }}
                    className="sr-only"
                  />
                  <ThemePreview swatch={theme.swatch} />
                  <span className="flex flex-col gap-1 p-4">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-heading text-sm font-semibold text-foreground">{theme.name}</span>
                      {state.saved === theme.key ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          Live
                        </span>
                      ) : null}
                    </span>
                    <span className="text-sm text-muted-foreground">{theme.description}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <div>
            <PrimaryButton type="submit" pending={saving} disabled={selected === state.saved}>
              Apply theme
            </PrimaryButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function ThemePreview({ swatch }: { swatch: ThemeOption["swatch"] }) {
  return (
    <span aria-hidden="true" className="block border-b border-border" style={{ background: swatch.background }}>
      <span className="block h-3" style={{ background: swatch.inverse }} />
      <span className="flex flex-col gap-2 p-4">
        <span className="block h-2 w-2/3 rounded-full" style={{ background: swatch.foreground, opacity: 0.85 }} />
        <span className="block h-2 w-1/2 rounded-full" style={{ background: swatch.foreground, opacity: 0.35 }} />
        <span className="mt-1 flex items-center gap-2">
          <span className="block h-6 w-16 rounded-md" style={{ background: swatch.primary }} />
          <span className="block h-6 w-10 rounded-md" style={{ background: swatch.accent }} />
        </span>
      </span>
    </span>
  );
}
