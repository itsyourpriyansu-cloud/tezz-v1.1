# Decisions with reasons

Never rewrite one. If a decision changes, add a new number and write "replaced by" in the old one.

| | Decision | State |
|---|---|---|
| [0001](0001-cashfree-embedded-zero-buyer-fee.md) | Cashfree, money goes straight to the seller, no fee for the buyer | In use |
| [0002](0002-modular-monolith-node-postgres.md) | One app: Node 24, TypeScript, PostgreSQL 18 | In use |
| [0003](0003-local-classifier-human-approval.md) | Our own small AI, and a person taps Send | In use. Point 3 changed by 0008 |
| [0004](0004-rule-driven-shop-types-and-rls.md) | Kinds of shops are rules, and the database separates shops | In use |
| 0005 | The old look with Manrope and pink buttons | **Not brought along.** The look is now in [design](../../4-design/README.md) |
| [0006](0006-speciality-stores-as-rules.md) | Speciality shops share abilities | Built for bakery and gift shop |
| [0007](0007-one-shop-many-ways-to-sell.md) | The item decides how it is sold | Built for made to order, ready box and price on request |
| [0008](0008-fixed-word-automations.md) | Approved fixed words may go out without a tap | Accepted, not built. One rejected point changed by 0012 |
| [0009](0009-release-pipeline.md) | How a new version reaches the real server | Proposed, needs your yes |
| [0010](0010-addresses-and-own-domains.md) | Addresses for buyers, sellers and founder, and sellers' own domains | Accepted in part. Three hosts and shop names are built, own domains are not |
| [0011](0011-messages-kept-not-trained.md) | Messages are kept apart, and never train a shared AI | Proposed, needs your yes |
| [0012](0012-flow-map.md) | Automatic replies get a flow map, drawn from one sentence | Accepted, not built |
| [0013](0013-fresh-code.md) | The app is written new, with the old one beside it | In use |
