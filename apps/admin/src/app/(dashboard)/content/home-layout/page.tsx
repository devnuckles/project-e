"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getAdminHomeLayout, updateAdminHomeLayout, type HomeLayout, type HomeLayoutSection } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { Icon } from "../../_components/icons";
import {
  CheckboxField,
  EmptyState,
  ErrorBanner,
  GhostButton,
  IconButton,
  LoadingState,
  PageHeading,
  Panel,
  PrimaryButton,
  StickyActionBar,
  useToast,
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
  const [dirty, setDirty] = useState(false);
  const [toast, showToast] = useToast();

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getAdminHomeLayout(accessToken)
      .then((layout: HomeLayout) => {
        if (cancelled) return;
        setSections(layout.sections);
        setDirty(false);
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
    setDirty(true);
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
    setDirty(true);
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
      setDirty(false);
      showToast("Home layout saved");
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
      {toast}
      <PageHeading
        title="Home page layout"
        subtitle="Choose which home sections show and in what order."
      />

      {state.status === "loading" ? <LoadingState label="Loading home layout…" /> : null}

      {state.status === "forbidden" ? (
        <EmptyState
          title="Owner, Manager or Content editor access only"
          message="Home layout is limited to Owner, Manager and Content editor accounts. Ask one of them if you need access."
        />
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
          <Panel title="Sections" description="Top of the list shows first on the home page." flush>
            <ol className="divide-y divide-border">
              {sections.map((section, index) => (
                <li
                  key={section.key}
                  className="flex items-center gap-3 px-4 py-3 sm:px-5"
                >
                  <span className="w-6 shrink-0 text-center text-sm font-medium tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                  <CheckboxField
                    label={labelFor(section.key)}
                    checked={section.enabled}
                    onChange={() => handleToggle(section.key)}
                    disabled={saving}
                  />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <IconButton
                      onClick={() => handleMove(section.key, "up")}
                      disabled={saving || index === 0}
                      label={`Move ${labelFor(section.key)} up`}
                    >
                      <Icon name="chevronDown" className="h-4 w-4 rotate-180" />
                    </IconButton>
                    <IconButton
                      onClick={() => handleMove(section.key, "down")}
                      disabled={saving || index === sections.length - 1}
                      label={`Move ${labelFor(section.key)} down`}
                    >
                      <Icon name="chevronDown" className="h-4 w-4" />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <StickyActionBar
            message={dirty ? <span className="font-medium text-foreground">Unsaved changes</span> : saved ? "All changes saved" : undefined}
          >
            <PrimaryButton type="button" onClick={handleSave} pending={saving} disabled={!dirty}>
              Save changes
            </PrimaryButton>
          </StickyActionBar>
        </div>
      ) : null}
    </div>
  );
}
