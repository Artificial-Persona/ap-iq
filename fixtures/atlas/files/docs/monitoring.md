# Monitoring and alerting

## Dashboards

- **Checkout health**: checkout starts, completions, payment errors by code, p95 latency.
- **Cart**: add-to-cart rate, merge errors, sync conflicts.
- **Platform**: CPU, memory, queue depth for order-worker, database connections.
- **Business**: orders per hour, average order value, average discount.

## Synthetic checks

Run every minute from three regions:

- Home page loads and shows products.
- Search for a known product returns results.
- Add to cart and view cart.
- Checkout reaches the payment step with a test card in the sandbox.

## Alerts

| Alert | Threshold | Severity |
|---|---|---|
| Checkout synthetic failing | 2 consecutive failures in 2 regions | Page |
| Error rate | above 2 percent for 5 minutes | Page |
| p95 checkout latency | above 1,500 ms for 10 minutes | Ticket |
| Certificate expiry | 30, 14 and 7 days before expiry | Ticket, then page at 7 days |
| Search document count | drop over 20 percent | Page |
| Average discount per order | above campaign maximum | Ticket |
| order-worker queue depth | above 1,000 for 10 minutes | Page |

## On-call

Pages go to the primary on-call engineer, then to the secondary after 10 minutes without acknowledgement. See the standing instructions for how the rotation works.
