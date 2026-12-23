# Architecture review: saved carts — 2026-10-20

Attendees: Tech Lead, Backend Engineers, Platform Engineer

## Proposal

Saved carts are stored server-side per customer. On sign-in, the guest cart is merged into the saved cart through a new merge endpoint in cart-api.

## Discussion

- Conflict rule: newest item quantity wins; coupons are not copied from the guest cart if the saved cart has one. (Note added after INC-205: this rule was not implemented in 2.2.1.)
- Edge cache for the cart badge must be invalidated on merge, otherwise the badge shows the old count.
- Saved carts expire after 60 days without activity.
- Load estimate: merges are rare (about one per sign-in), no scaling concern.

## Decisions

- Merge happens server-side only; the client never sends a merged cart.
- Sync conflicts get their own error code.

## Action items

- Backend: implement merge endpoint behind a flag.
- Platform: add a dashboard for merge errors.
- Tech Lead: update /docs/api.md.
