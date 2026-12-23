# Feature flags

acme-shop uses a hosted feature flag service. Every unfinished or risky feature ships behind a flag.

## Naming

`<area>.<feature>` in kebab-case, for example `checkout.apple-pay`, `cart.saved-carts`, `checkout.gift-wrapping`.

## Lifecycle

1. **Created** with the first pull request for the feature. Default off in every environment.
2. **Testing**: on in preview and staging, off in production.
3. **Rollout**: on for staff, then 10 percent, 50 percent, 100 percent of customers.
4. **Cleanup**: remove the flag and the dead code path within two sprints of reaching 100 percent.

## Current flags

| Flag | State in production | Owner role |
|---|---|---|
| cart.saved-carts | 100 percent (cleanup due January) | Backend Engineers |
| checkout.apple-pay | 100 percent on supported devices | Frontend Engineers |
| checkout.gift-wrapping | Off (holiday freeze) | Frontend Engineers |
| search.typo-tolerance | Staff only | Backend Engineers |
| cart.merge-coupon-dedupe | 100 percent | Backend Engineers |

## Rules

- Never use a flag as a permanent configuration switch; use config for that.
- A flag that is off must leave the old behaviour fully working.
- When the flag service is unreachable, flags fall back to their defaults (AP-4488).
