# ADR-0006: Speciality Stores Are Shop Types with Shared Capabilities

- **Status:** Accepted by the owner, not built
- **Date:** 2026-12-31
- **Extends:** [ADR-0004](0004-rule-driven-shop-types-and-rls.md), which stays in force
- **Source Reference:** [blueprint/42-speciality-stores.md](../plans/shops/42-speciality-stores.md)

## Context
The owner wants every major kind of speciality store (clothing, sarees, jewellery, gifts, decor, toys, bags, candles, home food) on one backend and one AI. The type registry already allows this, but `tailored` joins two separate rules: body measurements, and a refund that ends when work starts. Delivery ways and notice are also fixed for a whole type or shop, and design previews exist only for project work.

## Decision
1. Each speciality is **one entry in `src/shop-types.ts`**. Existing keys (`boutique`, `bakery`) never change, because `stores.vertical` holds them.
2. Split `tailored` into **`measured`** and **`custom`**, and add **`proof`** (design approval). Code asks for a capability, never a type's name.
3. The seller chooses when free cancelling ends: when work starts, some hours before, or not free. It is frozen at purchase as `refund_rule`. `custom` items start with `until_work`. Old orders keep `until_cutting`.
4. Add four columns, each nullable or with a safe default: `orders.needs_approval`, `orders.approved_at`, `stores.handover`, `offerings.notice_hours`. The approval rule is enforced in `guard_order_state()`.
5. A type's `answers` may list only topics the trained model knows. Anything else is a saved buyer question.
6. The AI **reads** a seller's columns for each message and is never trained on one shop's facts. A filled column on a named product beats "ask the seller", except for safety words and complaints.

## Consequences
- **Positive:** No new tables or RLS policies. Existing orders keep their rules. A new speciality is configuration, words and test questions.
- **Trade-off:** One shop has one type for its starting values, words and AI subjects. How an item is sold belongs to the item ([ADR-0007](0007-one-shop-many-ways-to-sell.md)).
- **Trade-off:** `until_cutting` and `until_work` live side by side until the last old order has ended.
- **Risk:** New item fields are found by matching words, not by training. In a small probe `mark-3` answered 39 of 57 questions correctly and 1 wrongly, with saved buyer questions, so each speciality needs its own test questions before launch.

## Rejected Alternatives
- **A table for each speciality:** more RLS policies, joins and migrations for data that fits in `offerings.attributes`.
- **A speciality on each item:** steps, refund rules and AI topics are all read from the shop today, so this changes far more code.
- **Training the model for each shop:** slow, and a changed value would stay wrong until the next training.
- **Marking every speciality `tailored`:** it would ask jewellery buyers for body measurements.
