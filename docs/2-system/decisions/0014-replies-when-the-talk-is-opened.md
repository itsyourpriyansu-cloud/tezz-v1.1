# 0014. A reply is worked out when the talk is opened

**State:** built on 1 January 2027 for the web talks. The founder asked for the AI with danger first. This way of building it is my choice.

**Why:** the plans prepare a reply for every message, keep it, and clean it up when a price changes. That needs a queue, fair turns between shops, and a rule for old replies. One reply takes our small AI 50 to 150 milliseconds on this PC, so nothing has to be kept.

**Decision**

1. **Danger words are plain rules.** They hear every message, order note, change and wish at once, inside the same step that saves it. They need no small model and no limit stops their alert.
2. **The AI listens too**, a few seconds later in the worker, for what the plain words do not know. It can only add danger, never take it away.
3. **A reply is worked out when the seller opens the talk**, from the prices and answers of that moment. It is never saved.
4. **On Send it is worked out again.** If a price changed or the buyer wrote something new, nothing goes out, and the seller sees the new reply.
5. Money off, allergies, illness, broken things, other dates and "are you a robot?" always go to a person. So does everything the shop has not written down.
6. A sad message gets no ready words. A dangerous one gets a button to call and calm words that an AI never changes.
7. The seller can turn prepared replies off. We can stop them in all shops from our desk. Listening for danger has no switch.

**Rejected:** saving replies in the background. It costs a queue and clean-up work, and an old price could still go out.

**We give up:** the inbox cannot show "a reply is ready" before the talk is opened, and ten ready replies cannot be sent with one tap.

**Look again when:** a reply takes longer than one second on the real server, or Instagram and WhatsApp messages arrive in such numbers that sellers ask for "send all".

Point 1 and 2 carry out step 1 of [plan 59](../plans/platform/59-build-plan.md). Point 3 replaces most of its step 6.
