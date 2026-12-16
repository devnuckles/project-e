---
name: queens-export-release-notes
description: Write and maintain release notes and CHANGELOG for Queen's Export. Use at the end of every feature session or release, when bumping a version, or when asked what changed.
---

# Release notes standard

Two files, two readers.
- `CHANGELOG.md` (root): short, technical, newest first, format Keep a Changelog. Sections: Added, Changed, Fixed, Security, Removed, Deprecated.
- `docs/releases/vX.Y.Z.md`: one note per release for the owner, in plain English.

## Versioning
Semantic versions. Patch for fixes, minor for new features, major for breaking changes. Map to PRD releases: R1 is 1.x, R2 is 2.x and so on, with pre-launch builds as 0.x. Tag the release in git.

## When
At the end of each feature session add the entry under Unreleased in CHANGELOG.md. At release time, move it under the new version with the date and write the release note.

## Sources (do not guess)
Use git log since the last tag, the spec and PRD feature ids, and the test results. Do not invent changes. Ignore pure refactors unless they affect behaviour.

## Release note template
```
# vX.Y.Z (date)
Release: R1 MVP (or the PRD stage)

## What is new for customers
## What is new for the shop team (admin)
## Fixes
## Security
## Needs your action (settings, keys, data changes, training)
## Known issues and limits
## How to roll back
## Checked before release (tests, mobile check, security checklist result)
## Spec and PRD items covered (ids)
```

## Rules
- Lead with what the owner and customers can now do, not file names.
- Every breaking change, migration and new environment variable is listed under Needs your action.
- Security fixes are described without exploit detail.
- If a PRD gate for the stage is met or not met, say so (for example, 50 real orders shipped).
- On request, add a short customer announcement in English and Bangla.
- Commit messages use the form `type(scope): summary` (feat, fix, sec, docs, chore) so the log is easy to summarise.
