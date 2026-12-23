# Changelog

All notable changes to acme-shop are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Gift wrapping option at checkout (behind feature flag).

## [2.3.0] - 2026-12-10

### Added
- Saved carts across devices.
- Apple Pay at checkout.

### Fixed
- Coupon codes ignored for bundles.
- Cart badge count off by one.

### Changed
- Minimum Node version is now 22.

## [2.2.0] - 2026-10-22

### Added
- Product comparison for up to four items.
- Pickup point selection for Nordic deliveries.

### Fixed
- Search results ignored the "in stock only" filter.
- Order confirmation emails used the wrong currency symbol for EUR orders.

### Changed
- Product images are now served as WebP where the browser supports it.

## [2.1.0] - 2026-08-27

### Added
- Wishlists for signed-in customers.
- Klarna-style "pay later" option at checkout.

### Fixed
- Checkout page jumped when the address autocomplete opened.
- Out-of-stock items could be added to the cart from the quick-view dialog.

### Removed
- Legacy `/api/v1` endpoints (deprecated since 2.0.0).

[Unreleased]: https://git.example.com/acme/acme-shop/compare/v2.3.0...HEAD
[2.3.0]: https://git.example.com/acme/acme-shop/compare/v2.2.0...v2.3.0
[2.2.0]: https://git.example.com/acme/acme-shop/compare/v2.1.0...v2.2.0
[2.1.0]: https://git.example.com/acme/acme-shop/releases/tag/v2.1.0
