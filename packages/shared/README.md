# @queens-export/shared

Pure TypeScript shared by every app in `apps/` — currency formatting today, more small cross-cutting helpers and types later (see AGENTS.md's non-negotiable rules, e.g. money as integer poisha). No React, no Next.js, no framework code: if it needs a DOM or a server, it belongs in the app, not here.

Consumed via the `workspace:*` protocol (Bun workspaces) — apps resolve this package's TypeScript source directly, no build step. Next.js apps must list it in `transpilePackages` in `next.config.mjs`.
