# Setup and daily use

## 1. Install
1. Unzip into your project folder so you have CLAUDE.md, AGENTS.md, .claude/, docs/ and specs/ at the root.
2. `git init` and make a first commit.
3. Skills and agents in .claude/ are project-level, so Claude Code finds them automatically. If you also saved the same three skills to your Claude account from the cards, remove the account copies to avoid duplicate descriptions.

## 2. Save tokens
- Disable plugins and skills this project does not use (video, Remotion, Google Workspace and similar).
- Keep frontend-design if you like it. Enable Backend Design or audit-suite only for a one-off deep review, then turn them off.

## 3. Next documents (ask Claude to write each, using docs/PRD.md)
1. docs/TRD.md: stack, data model, APIs, hosting, security, integrations.
2. docs/design-system.md: tokens, type, buttons, product card, page layouts.
3. specs/: one spec per R1 feature, starting with checkout, stock reservation, courier booking and the AI agent guardrails.

## 4. Session routine (for every feature)
1. Prompt: "Build specs/<feature>.md. Follow AGENTS.md."
2. Claude builds, runs typecheck, lint and tests.
3. Ask for the security-reviewer agent on backend changes and the ui-reviewer agent on screen changes.
4. Ask the release-manager agent to update CHANGELOG.md.
5. Commit with `type(scope): summary` (feat, fix, sec, docs, chore).

## 5. Releasing
Ask the release-manager agent for the release note, check the PRD gate for the stage (for example 50 real orders shipped for R1), tag the version in git, and deploy to staging before production.

## 6. Deployment (after R1 is built)
Follow deploy/VPS-SETUP.md: harden the VPS, set the .env, add the GitHub secrets, then tag a version to deploy. CI runs on every pull request, and a version tag builds the images, asks for your approval and deploys with a backup, migration, health check and automatic rollback of the app. Ask the devops-engineer agent to adapt the files to the final TRD stack. These files have not been run against a real server yet, so deploy to a staging VPS first.

## Keeping the PRD current
The PRD also lives as a Claude Doc. If scope changes, update the PRD first, then the specs, then the code.
