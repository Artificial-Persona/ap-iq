---
name: weekly-report
description: Write the weekly acme-shop status report from meeting notes, the changelog and previous reports.
---

# Weekly report

Use this skill when someone asks for the weekly report, a weekly status update or "what happened this week" for acme-shop.

## Steps

1. Read the most recent report in `/reports/` (files named `weekly-YYYY-MM-DD.md`) to see what was in progress last week.
2. Read the meeting notes in `/notes/` dated within the last seven days, and the newest entries in `/CHANGELOG.md`.
3. Sort what you find into three buckets:
   - Shipped: merged and deployed to production this week.
   - In progress: started but not yet in production. Carry over unfinished items from last week's report.
   - Risks: anything blocked, late, or with an open incident or vendor issue.
4. Keep each bullet to one line and link to the source file where possible.
5. Save the report as `/reports/weekly-<YYYY-MM-DD>.md`, using the Friday of the current week.

## Required output format

```
# acme-shop weekly report — <YYYY-MM-DD>

## Shipped
- ...

## In progress
- ...

## Risks
- ...
```
