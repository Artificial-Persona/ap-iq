# Design sync — 2026-11-24

Attendees: Product Designer, Frontend Engineers, Product Manager

## Topics

1. Apple Pay button placement
2. Saved cart indicator
3. Gift wrapping flow

## Notes

- Apple Pay button sits above the card form on supported devices, below the order summary on mobile.
- Saved cart indicator: small cloud icon next to the cart badge when the cart is synced. Usability tests showed people did not notice it; keep it, but add a toast on first sync.
- Gift wrapping: one checkbox per order, not per item. Message field limited to 200 characters.
- Accessibility check on the checkout page found two contrast issues on the coupon field.

## Decisions

- Toast on first sync: "Your cart is saved. Pick up where you left off on any device."
- Gift wrapping stays behind a flag until after the holiday freeze.

## Action items

- Frontend: fix the coupon field contrast before 2.3.0.
- Designer: final copy for the gift message field.
