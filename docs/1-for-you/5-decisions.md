# Your decisions

What you have decided, in one place. A new decision gets a new line. Nothing is deleted.

## The product

| Decision | Since |
|---|---|
| Any niche shop counts as a speciality shop. System and AI are shared by all | 31 Dec 2026 |
| One shop may sell in several ways | 31 Dec 2026 |
| Bakery and food come first | 31 Dec 2026 |
| At the start, food and speciality shops can sign up. Salon, coach, services and electronics stay hidden | 31 Dec 2026 |
| First service sellers: the wedding five | 31 Dec 2026 |
| **Only bakery and gift shop open first**, with everything prepared for them. This replaces "all speciality shops at the start" | 1 Jan 2027 |
| Buyers: `thezeroapp.store/<shop>`. Sellers: `seller.thezeroapp.store/<shop>` | 1 Jan 2027 |
| A seller may use their own domain | 1 Jan 2027 |
| Free for now. No price until you decide | 31 Dec 2026 |
| The first test runs without a domain, on a free address made from the server's number | 2 Jan 2027 |

## Orders

| Decision | Since |
|---|---|
| The app suggests who can wait, the seller taps | 31 Dec 2026 |
| A new date always needs the buyer's yes. No answer keeps the old date | 31 Dec 2026 |
| A helper may move work and ask a buyer. "We already agreed" and "all money back" are for the owner only | 31 Dec 2026 |
| Each seller chooses until when cancelling is free. The rule is fixed when the buyer pays | 31 Dec 2026 |
| Nobody came: the owner of the shop decides each time | 31 Dec 2026 |
| No cake order without a choice about egg, when the cake offers both | 31 Dec 2026 |
| Two reminders, and a buyer may move a visit alone at most twice | 31 Dec 2026 |
| Without the code at the door, only the owner can hand over. The order says so | 1 Jan 2027 |

## Messages and AI

| Decision | Since |
|---|---|
| Fixed approved words go out alone. AI words always need a tap | 31 Dec 2026 |
| No "follow first, then the link" | 31 Dec 2026 |
| Messages are kept apart, with cheap copies in different places | 1 Jan 2027 |
| Real shops get ready replies from the first day. Automatic replies are off until the seller turns them on | 31 Dec 2026 |
| The helper is a cat, lion or dog, chosen and named by the seller | 1 Jan 2027 |
| **Danger first, then the other AI work.** Ready replies are worked out when the talk is opened, and nothing is sent without a tap. How it is built was my choice ([0014](../2-system/decisions/0014-replies-when-the-talk-is-opened.md)) | 1 Jan 2027 |
| **The page with all ready replies and the Excel file now, voice later.** How they are built was my choice ([0016](../2-system/decisions/0016-many-at-once.md)) | 1 Jan 2027 |

## Look

| Decision | Since |
|---|---|
| Apple's rules as the base, Geist letters, Phosphor icons | 31 Dec 2026 |
| Blue can be tapped, yellow needs you, pink is for the buyer, green is money | 1 Jan 2027 |
| A web app for phone, tablet and laptop | 31 Dec 2026 |
| The logo is put aside | 31 Dec 2026 |
| News comes as a card on top, like Apple's island: one at a time, or a stack | 1 Jan 2027 |
| "Mark as done" is on every notice of the seller. Only danger has none | 1 Jan 2027 |
| Quiet hours are a setting. Each seller and helper sets their own. Start value 9 PM to 8 AM | 1 Jan 2027 |
| **Automatic replies get a flow map like n8n**, on phone and laptop, one flow for each post, set up by one sentence to the helper | 1 Jan 2027 |
| **Mark-3 may choose one of the seller's own approved answers and send it alone.** Never words the AI wrote | 1 Jan 2027 |
| **Only the owner turns a flow on.** Shop helpers can prepare it and stop it | 1 Jan 2027 |
| Own domain, offers and automatic replies are built one after another, with an Instagram that exists only in the tests | 1 Jan 2027 |

## Running it

| Decision | Since |
|---|---|
| Only AWS | Dec 2026 |
| A copy of the database every few minutes, from the first real order | 31 Dec 2026 |
| **This folder is for the real site only. No demo, no made-up shops** | 1 Jan 2027 |
| **The app is written new, with the planned design, and a second agent keeps reviewing it** ([0013](../2-system/decisions/0013-fresh-code.md)) | 1 Jan 2027 |
| **The GitHub project stays public until all the code is finished.** Then you make it private | 1 Jan 2027 |

**What "no demo" changes:** the plans say that steps 0 to 11 use a pretend bank and pretend Meta. Here they may exist **only inside the tests**. The real site starts only with real keys, and the pipeline stops a version that still has demo parts in it. The old folder keeps the demo.

## Still open

| Question | Needed before |
|---|---|
| **Messages from WhatsApp, Instagram and Facebook may not train our shared AI. Meta forbids it.** Do you agree to the four allowed ways? [57, section 6](../2-system/plans/messages/57-message-storage-and-training.md#6-training-what-is-allowed) | Before anything is collected for training |
| One name for each shop on both links, or two? **Built with one**, until you say otherwise. [56](../2-system/plans/platform/56-addresses-and-own-domains.md#1-the-short-answer) | The first real shop |
| A food licence has ended, and the seller types a new number. May the shop open at once (as it is now), or only after you have checked it? I suggest the check | The first real shop |
| A buyer who wrote "I feel ill" deletes their data before the shop has read it. Now the message goes too. May it stay, without the name? I suggest yes, and a lawyer says if we may | The first real shop |
| The way releases work, [decision 0009](../2-system/decisions/0009-release-pipeline.md) | The first release |
| Sound for a new order: off at the start, or asked on the first day? [Notices, section 9](../4-design/15-notices-on-top.md#9-not-decided) | Step 5 |
| How long old talks are kept. I suggest 12 months | Step 12 |
| Rules for cancelling and for buyers who do not come, read by a lawyer | Step 12 |
| Which food mark a cake shows that comes with and without egg (ask an FSSAI consultant) | Step 8 |

Next: [only you can do](6-only-you-can-do.md)
