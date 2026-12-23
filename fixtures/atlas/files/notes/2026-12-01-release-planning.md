# 2.3.0 release planning — 2026-12-01

Attendees: Product Manager, Tech Lead, Engineering Manager, Platform Engineer

## Scope check

- Saved carts across devices: done, in QA.
- Apple Pay at checkout: waiting on domain verification, expected 2026-12-04.
- Coupon codes for bundles: fixed.
- Cart badge off by one: fixed (edge cache invalidation on merge).
- Node 22 minimum: CI and two services remaining.
- Gift wrapping: out of scope, stays behind flag.

## Dates

- Release candidate: 2026-12-08.
- Go/no-go: 2026-12-09.
- Production deploy: 2026-12-10 (Thursday), morning window.
- Holiday freeze starts 2026-12-20.

## Risks

- If Apple Pay verification slips past 2026-12-08, ship 2.3.0 without it behind a flag.

## Action items

- Product Manager: request customer-facing release notes once the changelog is final.
- Platform Engineer: finish Node 22 upgrade.
- Tech Lead: run the release-checklist on the release candidate.
