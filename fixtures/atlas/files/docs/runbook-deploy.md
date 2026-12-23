# Deploy runbook

Use this runbook for every production deploy of acme-shop. Run the release-checklist first.

## Preconditions

- The release tag exists and CI is green on it.
- You are the deploy driver for this window and the on-call engineer knows.
- No open SEV1 or SEV2 incident.

## Steps

1. Announce the deploy in the release channel with the version and the expected window.
2. Trigger the production pipeline for the release tag.
3. Watch the migration step. If a migration fails, stop; the pipeline rolls back automatically.
4. The pipeline shifts traffic in three steps: 10 percent, 50 percent, 100 percent, with 5 minutes between steps.
5. At each step, check:
   - error rate below 0.5 percent,
   - p95 latency for checkout below 800 ms,
   - synthetic checks green.
6. If any check fails, press "Roll back" in the pipeline. Do not try to fix forward during a deploy.
7. After 100 percent, watch dashboards for 15 more minutes.
8. Post the summary in the release channel: version, start and end time, any anomalies.

## Rollback

- Rollback restores the previous release image and routes all traffic to it within 2 minutes.
- Database migrations are written to be backwards compatible for one release, so rollback never needs a down-migration.

## Freeze windows

- No deploys on Fridays after 14:00 CET.
- No deploys from 2026-12-20 to 2027-01-06 (holiday freeze), except approved hotfixes.
- No deploys during announced campaign launches.

## Hotfixes

A hotfix needs approval from the Engineering Manager or the Tech Lead. Hotfixes follow the same steps, with the 10 percent step shortened to 2 minutes.
