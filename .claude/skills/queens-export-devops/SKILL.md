---
name: queens-export-devops
description: Docker, CI/CD and VPS deployment for Queen's Export: Dockerfiles, compose, GitHub Actions, backups, rollback, server hardening. Use for any deploy, infrastructure, pipeline or release task.
---

# DevOps standard

Files live in deploy/ and .github/workflows/. Read deploy/VPS-SETUP.md for the full steps. Adapt them to the TRD stack instead of rewriting from scratch.

## Images
- Multi-stage builds, small base (node alpine), non-root user, HEALTHCHECK, no secrets or .env in the image, .dockerignore kept current.
- Pin major versions. Tag images with the release version (v1.2.3), never rely on latest in production.

## Compose and server
- One VPS: Caddy (automatic HTTPS), web, api, Postgres, Redis. Only ports 22, 80 and 443 are open. Database and Redis publish no ports.
- Secrets only in /opt/queens-export/.env with chmod 600. .env.example lists every variable with no real values.
- Server: non-root deploy user, SSH keys only, no root login, ufw, fail2ban, unattended upgrades, Docker log limits, timezone Asia/Dhaka.

## CI (on every pull request and push to main)
- Install, typecheck, lint, tests (api with a Postgres service), build, dependency audit, secret scan, and a test build of both images. Main is protected: merging requires green CI.

## CD (on a version tag)
- Build and push both images to GHCR, wait for approval on the production environment, copy deploy files, run deploy.sh over SSH.
- deploy.sh order: pull, start db and redis, backup, migrate, start app, health check, record the tag. On a failed health check roll the app back to the previous tag.
- Migrations must stay backward compatible so a code rollback is safe (expand, migrate, contract).

## Backups and recovery
- Daily database dump plus one before every deploy, 14 days kept locally, offsite copy through rclone. Test a restore before launch and after big changes.

## Rules
- Never commit secrets. Use a dedicated CI deploy key. Pin or review third-party actions.
- Staging mirrors production (separate keys and database). Test deploy and rollback on staging first.
- Every release has release notes (queens-export-release-notes) and passes the security checklist (queens-export-backend-security) before the tag.
- Report what changed in under 15 lines. State what could not be tested.
