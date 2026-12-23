# acme-shop architecture

## Overview

acme-shop is a Node web shop split into a small number of services that share one database and communicate over HTTP and a message queue.

```
Browser ──> CDN ──> storefront (SSR) ──> cart-api ──> database
                                   │            └──> inventory-service
                                   └──> search-service
cart-api ──> payments-gateway ──> payments provider
payments provider ──webhooks──> payments-gateway ──queue──> order-worker
```

## Services

- **storefront**: server-rendered pages for catalogue, product pages and checkout. Stateless; scales horizontally.
- **cart-api**: carts, coupons, bundles and saved carts across devices. Owns the cart tables.
- **inventory-service**: stock levels and reservations. Reservations expire after 10 minutes.
- **search-service**: product search backed by a hosted search index, rebuilt nightly and on product changes.
- **payments-gateway**: the only service that talks to the payments provider. Terminates TLS for webhooks and verifies webhook signatures.
- **order-worker**: consumes payment events from the queue, creates orders, sends confirmation emails and hands off to fulfilment.

## Data

- One relational database with a schema per service. Services never read another service's schema directly.
- Preview deploys get an isolated copy of the database.
- Cart data is also cached at the edge for 60 seconds to make the cart badge fast.

## Cross-cutting concerns

- **Feature flags**: every unfinished feature ships behind a flag; flags default to off.
- **Observability**: structured JSON logs, request ids propagated through all services, synthetic checks every minute for home, search, cart and checkout.
- **Secrets**: stored in the platform secret manager, rotated quarterly, never committed.

## Known weak spots

- payments-gateway is a single point of failure for checkout.
- Certificate renewal for payments-gateway was manual until INC-212.
- search-service reindexing can lag behind price changes by up to 5 minutes.
