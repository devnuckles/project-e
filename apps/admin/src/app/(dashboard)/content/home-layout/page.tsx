"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getAdminHomeLayout, updateAdminHomeLayout, type HomeLayout, type HomeLayoutSection } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  CheckboxField,
  ErrorBanner,
  GhostButton,
  LoadingState,
  PageHeading,
  Panel,
  PrimaryButton,
  SuccessBanner,
} from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready" };

// Display-only labels — the API only ever carries { key, enabled } per
// specs/home-layout.md's security notes (no PII/secret, nothing beyond
// what's already visible on the home page itself). The registry's own keys
// are the source of truth (apps/api's HOME_SECTION_REGISTRY); this map just
// makes the five fixed keys readable here.
const SECTION_LABELS: Record<string, string> = {
  hero: "Hero / current drop",
  trust_strip: "Trust strip",
  categories: "Category grid",
  new_arrivals: "New arrivals rail",
  best_sellers: "Best sellers rail",
};

function labelFor(key: string): string {
  return SECTION_LABELS[key] ?? key;
}

/**
 * specs/home-layout.md — Owner/Manager/Content-editor: turn home-page
 * sections on or off and reorder them. Reorder uses plain move-up/move-down
 * buttons, same pattern as the banners admin screen's BannerRow — no
 * drag-and-drop library, fully keyboard-operable. Save is always a
 * full-replace PUT of the whole section list (never a partial patch).
 */
export default function HomeLayoutPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [sections, setSections] = useState<HomeLayoutSection[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getAdminHomeLayout(accessToken)
      .then((layout: HomeLayout) => {
        if (cancelled) return;
        setSections(layout.sections);
        setState({ status: "ready" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message:
            error instanceof ApiError ? copyForApiError(error, "homeLayout") : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  function handleMove(key: string, direction: "up" | "down") {
    setSaved(false);
    setSections((current) => {
      const index = current.findIndex((s) => s.key === key);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapWith < 0 || swapWith >= current.length) return current;
      const reordered = [...current];
      const moved = reordered.splice(index, 1)[0];
      if (!moved) return current;
      reordered.splice(swapWith, 0, moved);
      return reordered;
    });
  }

  function handleToggle(key: string) {
    setSaved(false);
    setSections((current) => current.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)));
  }

  async function handleSave() {
    if (!accessToken) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const layout = await updateAdminHomeLayout(accessToken, sections);
      setSections(layout.sections);
      setSaved(true);
    } catch (error) {
      setSaveError(
        error instanceof ApiError ? copyForApiError(error, "homeLayout") : "Something went wrong, try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Home page layout"
        subtitle="Turn home-page sections on or off and reorder them — changes apply to the storefront immediately, no redeploy."
      />

      {state.status === "loading" ? <LoadingState label="Loading home layout…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner, Manager or Content editor access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Home layout is limited to Owner, Manager and Content editor accounts. Ask one of them if you need access.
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
        <div className="flex flex-col gap-6">
          {saveError ? <ErrorBanner message={saveError} /> : null}
          {saved ? <SuccessBanner message="Saved." /> : null}

          <Panel>
            <ul className="divide-y divide-midnight/10">
              {sections.map((section, index) => (
                <li
                  key={section.key}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <CheckboxField
                    label={labelFor(section.key)}
                    checked={section.enabled}
                    onChange={() => handleToggle(section.key)}
                    disabled={saving}
                  />
                  <div className="flex shrink-0 items-center gap-2">
                    <GhostButton
                      type="button"
                      onClick={() => handleMove(section.key, "up")}
                      disabled={saving || index === 0}
                      aria-label={`Move ${labelFor(section.key)} up`}
                    >
                      ↑
                    </GhostButton>
                    <GhostButton
                      type="button"
                      onClick={() => handleMove(section.key, "down")}
                      disabled={saving || index === sections.length - 1}
                      aria-label={`Move ${labelFor(section.key)} down`}
                    >
                      ↓
                    </GhostButton>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <div>
            <PrimaryButton type="button" onClick={handleSave} pending={saving}>
              Save changes
            </PrimaryButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
