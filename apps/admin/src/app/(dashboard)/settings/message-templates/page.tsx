"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  listMessageTemplates,
  setMessageTemplate,
  type MessageTemplate,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ErrorBanner, GhostButton, LoadingState, PageHeading, Panel, PrimaryButton, StatusPill, TextArea } from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; templates: MessageTemplate[] };

const CHANNEL_LABEL: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", email: "Email" };
const LANGUAGE_LABEL: Record<string, string> = { bn: "Bangla", en: "English" };

function comboKey(t: MessageTemplate): string {
  return `${t.key}::${t.channel}::${t.language}`;
}

/** specs/store-settings.md #12-17 — Owner/Manager. Storage + CRUD only; nothing here sends a real message yet. */
export default function MessageTemplatesPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, { body: string; active: boolean }>>({});
  const [busyCombo, setBusyCombo] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    listMessageTemplates(accessToken)
      .then((templates) => {
        if (cancelled) return;
        setState({ status: "ready", templates });
        setDrafts(Object.fromEntries(templates.map((t) => [comboKey(t), { body: t.body, active: t.active }])));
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

  async function handleSave(template: MessageTemplate) {
    if (!accessToken) return;
    const key = comboKey(template);
    const draft = drafts[key] ?? { body: template.body, active: template.active };
    setBusyCombo(key);
    setRowError((prev) => ({ ...prev, [key]: "" }));
    try {
      await setMessageTemplate(accessToken, template.key, template.channel, template.language, draft);
      reload();
    } catch (error) {
      setRowError((prev) => ({
        ...prev,
        [key]: error instanceof ApiError ? copyForApiError(error, "messageTemplates") : "Something went wrong, try again.",
      }));
    } finally {
      setBusyCombo(null);
    }
  }

  const grouped =
    state.status === "ready"
      ? Object.values(
          state.templates.reduce<Record<string, { label: string; description: string; items: MessageTemplate[] }>>(
            (acc, t) => {
              acc[t.key] ??= { label: t.label, description: t.description, items: [] };
              acc[t.key]!.items.push(t);
              return acc;
            },
            {}
          )
        )
      : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Message templates"
        subtitle="SMS, WhatsApp and email text in Bangla and English."
      />

      {state.status === "loading" ? <LoadingState label="Loading templates…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Message templates are limited to Owner and Manager accounts. Ask one of them if you need access.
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

      {state.status === "ready"
        ? grouped.map((group) => (
            <Panel key={group.label}>
              <p className="text-sm font-semibold text-foreground">{group.label}</p>
              <p className="mb-4 text-xs text-muted-foreground">{group.description}</p>
              <div className="flex flex-col gap-5">
                {group.items.map((template) => {
                  const key = comboKey(template);
                  const draft = drafts[key] ?? { body: template.body, active: template.active };
                  return (
                    <div key={key} className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {CHANNEL_LABEL[template.channel] ?? template.channel} — {LANGUAGE_LABEL[template.language] ?? template.language}
                        </span>
                        <StatusPill on={draft.active} onLabel="Active" offLabel="Inactive" />
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Variables: {template.variables.length > 0 ? template.variables.join(", ") : "none"}
                      </p>

                      {rowError[key] ? <ErrorBanner message={rowError[key]!} /> : null}

                      <TextArea
                        label="Body"
                        rows={3}
                        value={draft.body}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: { ...draft, body: e.target.value } }))}
                        disabled={busyCombo === key}
                      />

                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm text-foreground">
                          <input
                            type="checkbox"
                            checked={draft.active}
                            onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: { ...draft, active: e.target.checked } }))}
                            disabled={busyCombo === key}
                            className="h-5 w-5 rounded border-input accent-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                          />
                          Active
                        </label>
                        <PrimaryButton type="button" pending={busyCombo === key} onClick={() => handleSave(template)}>
                          Save
                        </PrimaryButton>
                      </div>

                      {template.updatedAt ? (
                        <p className="text-xs text-muted-foreground">
                          Last changed {new Date(template.updatedAt).toLocaleString()}
                          {template.updatedBy ? ` by ${template.updatedBy}` : ""}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Panel>
          ))
        : null}
    </div>
  );
}
