# cart-api reference

Base URL: `/api/v2`. All requests and responses are JSON. Errors use the codes in /docs/errors.md.

## Authentication

Requests from the storefront carry the session cookie. Server-to-server requests use a bearer token issued by the platform; tokens are scoped per service.

## Endpoints

### GET /carts/{cartId}

Returns the cart with items, coupon and totals.

```json
{
  "id": "c_81f2",
  "items": [{ "sku": "KET-200", "price": 49900, "quantity": 1, "bundle": null }],
  "coupon": null,
  "total": 49900,
  "currency": "SEK"
}
```

### POST /carts/{cartId}/items

Adds an item. Body: `{ "sku": string, "quantity": number, "bundle": string | null }`. The price is looked up server-side; client prices are ignored.

### DELETE /carts/{cartId}/items/{sku}

Removes the item completely.

### POST /carts/{cartId}/coupon

Applies a coupon. Body: `{ "code": string }`. Returns the cart with the discount applied, or an error from the 442x range.

### POST /carts/{cartId}/merge

Merges a guest cart into the signed-in customer's saved cart. Used by saved carts across devices.

### POST /checkout/{cartId}

Starts checkout. Returns a payment session id for the payments provider's hosted fields or wallet button.

## Pagination

List endpoints accept `limit` (max 100) and `cursor`. The response includes `nextCursor` when more results exist.

## Rate limits

Storefront traffic is limited to 20 requests per second per session. Partner integrations get their own limits.

## Versioning

Breaking changes go into a new major path (`/api/v3`). `/api/v1` was removed in 2.0.0.
