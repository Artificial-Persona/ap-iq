# acme-shop error codes

All errors returned by acme-shop services use the `AP-44xx` range. The code appears in API responses (`error.code`), in logs and on the customer-facing error page. Codes that are not listed here are reserved.

| Code | Meaning | Fix |
|---|---|---|
| AP-4400 | Malformed request body | Check the request against /docs/api.md; the body must be valid JSON |
| AP-4401 | Session token missing or expired | Sign the customer in again; check the session TTL in the auth config |
| AP-4403 | Customer not allowed to view this order | Verify the order belongs to the signed-in customer |
| AP-4404 | Product or cart not found | Confirm the SKU or cart id; the cart may have expired after 60 days of inactivity |
| AP-4409 | Cart was modified concurrently | Reload the cart and retry the change |
| AP-4410 | Product discontinued | Remove the item from the cart and suggest a replacement |
| AP-4412 | Price changed since the item was added | Refresh the cart so the customer sees the new price |
| AP-4415 | Unsupported image format on product upload | Upload JPEG, PNG or WebP |
| AP-4418 | Inventory reservation timed out | Retry the reservation; check the inventory service latency |
| AP-4420 | Coupon code not found | Check the code spelling and that the campaign is active |
| AP-4421 | Coupon expired | Offer the current campaign code instead |
| AP-4422 | Coupon not valid for items in cart | Check the campaign's product rules, including bundle rules |
| AP-4429 | Rate limit exceeded | Back off and retry; raise the limit in the gateway config only for trusted partners |
| AP-4431 | Shipping address not deliverable | Ask the customer to correct the postcode or choose a pickup point |
| AP-4433 | Shipping quote unavailable | Carrier API is down; fall back to the flat-rate table |
| AP-4440 | Payment declined by issuer | Ask the customer to use another card or payment method |
| AP-4442 | Payment requires additional authentication | Redirect the customer to complete 3-D Secure |
| AP-4450 | Payments gateway unreachable | Check the payments-gateway health and its TLS certificate |
| AP-4455 | Duplicate order submission | Show the existing order instead of creating a new one |
| AP-4460 | Refund amount exceeds captured amount | Recalculate the refund; partial refunds cannot exceed the capture |
| AP-4466 | Order already shipped, cannot cancel | Start a return instead of a cancellation |
| AP-4471 | Payment webhook signature mismatch | Rotate the webhook secret in the payments dashboard and redeploy |
| AP-4478 | Saved cart sync conflict between devices | The newest cart wins; ask the customer to review the merged cart |
| AP-4480 | Search index unavailable | Serve the cached category pages; reindex from the admin panel |
| AP-4488 | Feature flag service unreachable | Flags fall back to defaults; check the flag service status |
| AP-4499 | Unexpected internal error | Capture the request id and open an incident if the rate is above 0.5 percent |

## Conventions

- 440x codes are request and authentication problems.
- 441x to 443x codes are catalogue, coupon and shipping problems.
- 444x to 447x codes are payment and order problems.
- 448x and above are platform problems.

## Adding a new code

1. Pick the next free code in the right range.
2. Add a row to this table in the same pull request that introduces the code.
3. Add a translated customer-facing message in the storefront strings file.
