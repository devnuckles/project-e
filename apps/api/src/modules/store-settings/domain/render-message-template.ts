/**
 * Renders a saved template `body` (message-template-registry.ts's
 * `{{variable}}` placeholder syntax — the same syntax every registry
 * definition's `variables` array already documents) against a concrete set
 * of values. A placeholder with no matching value renders as an empty
 * string rather than being left literally in the outgoing message — a
 * customer should never see a raw `{{tracking_url}}` because this build
 * didn't have one to fill in yet.
 */
export function renderMessageTemplate(body: string, variables: Readonly<Record<string, string>>): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, name: string) => variables[name] ?? "");
}
