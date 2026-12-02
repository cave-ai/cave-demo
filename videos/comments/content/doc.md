# Release plan: Checkout v2

Checkout v2 moves payment to a single page and adds Apple Pay.

## Rollout

- **Stage 1 (Monday):** 10% of customers. Support watches checkout tickets.
- **Stage 2 (Thursday):** 50% of customers, if conversion holds.
- **Stage 3 (next week):** everyone.

## Success metrics

- Conversion at least matches v1 in every stage.
- Fewer than 5 checkout tickets a day.

## Rollback

Switch the `checkout_v2` flag off. Orders in flight finish on v2.
