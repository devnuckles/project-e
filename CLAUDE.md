@AGENTS.md

# Claude Code additions

## Skills (in .claude/skills, loaded when the work matches)
- queens-export-dev: brand, UI, frontend, workflow, done checklist. Use for any code or UI task.
- queens-export-backend-security: backend design, database, auth, payments, webhooks, AI agent safety, security checklist.
- queens-export-release-notes: CHANGELOG and release notes at the end of each feature and release.
- queens-export-devops: Docker, CI/CD, VPS deployment, backups and rollback.

## Agents (in .claude/agents)
Delegate to keep this chat small: backend-engineer for server work, security-reviewer before merging backend changes, ui-reviewer after UI changes, release-manager at the end of a feature or release, devops-engineer for Docker, pipelines and the VPS.

## Token habits
- Start each session with the feature and spec to build. Read the spec and only the PRD sections it names.
- Do not re-read unchanged files. Summarise instead of pasting. Short replies.
- Use /compact when a long session drifts. Start a new session for the next feature.
- Ask a question only when blocked.
