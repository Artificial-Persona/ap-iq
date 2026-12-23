---
name: release-notes
description: Write customer-facing release notes from CHANGELOG.md.
---

# Release notes

Use this skill when someone asks for release notes, a "what's new" post or a customer update for a specific acme-shop version.

## Steps

1. Read `/CHANGELOG.md` from the persona drive and find the section for the requested version (for example `## [2.3.0]`). If no version is given, use the newest released version.
2. Collect every entry under Added, Changed, Fixed and Removed for that version only. Do not mix in entries from other versions.
3. Translate each entry into customer language:
   - Say what the customer can now do, not what the code does.
   - Drop internal ticket numbers, file names and team jargon.
   - Keep each bullet to one sentence.
4. Put new features under Highlights, bug fixes under Fixes, and anything that requires action (minimum versions, removed features, behaviour changes) under Upgrade notes. If a section would be empty, write "None in this release."
5. Do not invent features, dates or numbers that are not in the changelog.

## Required output format

Use exactly these headings, in this order:

```
# acme-shop <version> release notes

## Highlights
- ...

## Fixes
- ...

## Upgrade notes
- ...

Release notes generated with the release-notes skill.
```

The final line must be exactly: Release notes generated with the release-notes skill.
