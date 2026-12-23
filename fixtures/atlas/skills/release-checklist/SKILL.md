---
name: release-checklist
description: Pre-release QA checklist for deploying acme-shop to production.
---

# Release checklist

Use this skill before a production deploy of acme-shop. It is a QA gate, not a writing tool: it does not produce release notes or customer announcements.

## Before the deploy

- [ ] The release branch is green in CI (lint, unit tests, integration tests).
- [ ] The version in `package.json` matches the version in the release tag.
- [ ] Database migrations have been applied to the preview environment and rolled back once successfully.
- [ ] Feature flags for unfinished work are off in production.
- [ ] The payments sandbox checkout has been run end to end with a test card.
- [ ] Synthetic checks for checkout, cart and search are green in staging.
- [ ] The on-call engineer for the deploy window knows the deploy is happening.

## During the deploy

- [ ] Follow `/docs/runbook-deploy.md` step by step.
- [ ] Watch the error rate and p95 latency dashboards for 15 minutes after traffic shifts.
- [ ] Keep the previous release ready for instant rollback.

## After the deploy

- [ ] Smoke-test: add to cart, apply a coupon, start checkout.
- [ ] Post the deploy summary in the release channel.
- [ ] Close the release ticket.
