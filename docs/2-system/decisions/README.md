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
| [0008](0008-fixed-word-automations.md) | Approved fixed words may go out without a tap | Built for comments, answers and three short texts on Instagram. One rejected point changed by 0012 |
| [0009](0009-release-pipeline.md) | How a new version reaches the real server | Proposed, needs your yes |
| [0010](0010-addresses-and-own-domains.md) | Addresses for buyers, sellers and founder, and sellers' own domains | Built, own domains too. Tested on this PC only |
| [0011](0011-messages-kept-not-trained.md) | Messages are kept apart, and never train a shared AI | Proposed, needs your yes |
| [0012](0012-flow-map.md) | Automatic replies get a flow map, drawn from one sentence | Built for Instagram |
| [0013](0013-fresh-code.md) | The app is written new, with the old one beside it | In use |
| [0014](0014-replies-when-the-talk-is-opened.md) | Danger is heard by plain rules. A reply is worked out when the talk is opened, and again on Send | In use. One point changed by 0016 |
| [0015](0015-instagram-first.md) | Automatic replies begin with Instagram alone, and stay silent when unsure | In use |
| [0016](0016-many-at-once.md) | One page for all ready replies, and one Excel file for many changes | In use |
| [0017](0017-delete-my-data.md) | A buyer deletes their data alone. The bill stays without a name | Built. A lawyer has to check it |
| [0018](0018-the-helper.md) | The helper does several jobs from one sentence, and nothing before the tap | In use |
| [0019](0019-facebook-and-whatsapp.md) | Facebook and WhatsApp join the same inbox. On WhatsApp a person always answers | Built, with a pretend Meta only |
