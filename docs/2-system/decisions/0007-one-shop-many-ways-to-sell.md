# ADR-0007: One Shop May Sell in Several Ways

- **Status:** Accepted by the owner, not built
- **Date:** 2026-12-31
- **Extends:** [ADR-0004](0004-rule-driven-shop-types-and-rls.md), which stays in force
- **Source Reference:** [blueprint/49-booking-calendar.md](../plans/orders/49-booking-calendar.md#1-mixed-shops)

## Context
Real sellers mix: a bridal shop sells lehengas, earrings, makeup visits and a course. Today the code asks the shop's type how something is sold, in 23 places in 7 files. `offerings.kind` already exists for each item, but these places do not ask it. The owner said on 31 December: "we can also have mixed shops".

## Decision
1. **The way of selling belongs to the item** (`offerings.kind`). The shop's type gives only starting values, words and the AI's subjects.
2. **A booked time is always its own order.** The bag holds goods only. Only a quote may join goods and visits.
3. The refund rule is taken from the item and frozen on the order, as today.
4. Day places (goods) and a person's time (visits) stay two separate limits.
5. One food item makes the food licence number necessary for the whole shop.

## Consequences
- **Positive:** No new table. Existing shops change nothing, because all their items have the kind of their shop.
- **Negative:** A buyer who wants earrings and a visit pays twice. The page must say so before the first payment.
- **Risk:** All 23 places must change together, with tests for a shop that sells in every way.

## Rejected Alternatives
- **Two shops for one seller:** two pages, two inboxes, two payment accounts to check.
- **One order for goods and visits:** two dates, two refund rules and two endings in one order state.
- **A shop type "mixed":** it would need every rule of every type, and ADR-0004 forbids such forks.
