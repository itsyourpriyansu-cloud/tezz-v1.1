# ADR-0008: Recipes With Approved Fixed Words May Send Without a Tap

- **Status:** Accepted by the owner, not built
- **Date:** 2026-12-31
- **Changes one point of:** [ADR-0003](0003-local-classifier-human-approval.md), decision 3. The rest of it stays in force
- **Source Reference:** [blueprint/52-automatic-replies.md](../plans/messages/52-automatic-replies.md)

## Context
ADR-0003 says that the seller approves every reply. A comment "price?" at 11 pm therefore waits until morning. Sellers know tools that answer at once. The owner asked on 31 December to plan this for our sellers. Order news already goes out without a tap, with fixed words.

## Decision
1. **A recipe may send by itself, if its words are fixed and the owner of the shop has approved exactly these words.** A changed word needs a new approval. The database refuses an unapproved recipe.
2. **Words written by the AI still need a tap.** The AI may only decide *whether* a recipe fits. When unsure, the message goes to the seller.
3. Price, item and link come from the database **at the moment of sending**.
4. Danger, illness, allergy, complaint and refund never reach a recipe.
5. After a person of the shop has answered, the robot is quiet in that talk for 24 hours.
6. The first message says that it is automatic. No follow, like or share as a condition.
7. The sending line stays in PostgreSQL, with a pace for each account.

## Consequences
- **Positive:** Buyers get an answer in a minute, at any hour. No invented price can go out, because no free text goes out.
- **Negative:** A wrong match writes to somebody who did not ask. Limits for each person and a self-stop keep it small.
- **Risk:** `sendOne` and `post_message()` carry every reply of every shop. Tests for them come first.

## Rejected Alternatives
- **Sending AI words by itself:** the reason of ADR-0003 still holds.
- **A drawing board for flows:** busy sellers do not draw. Ready recipes cover the need.
- **Redis with BullMQ:** a second system for a line that sends one message in five seconds.
- **"Follow first, then the link":** forbidden by Meta's spam rule.
- **One WhatsApp bill paid by us, or a prepaid wallet:** we would carry the risk or hold others' money.
