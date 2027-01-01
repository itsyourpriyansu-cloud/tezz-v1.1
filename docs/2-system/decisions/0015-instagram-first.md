# 0015. Automatic replies begin with Instagram alone, and stay silent when unsure

**1 January 2027. In use.** Adds to [0008](0008-fixed-word-automations.md) and [0012](0012-flow-map.md), and builds [plan 58](../plans/messages/58-flow-map.md).

## What was decided

1. **Instagram only, for now.** A sentence with "Facebook" gets the answer "comes later". The tables know the channel already, so Facebook and WhatsApp can come beside it.
2. **One private message, and only then the line under the post.** If the person takes no messages, the comment goes to the seller and nothing is written in public. Plan 58 wanted the public line alone in that case, but it says "look in your messages", and that would not be true.
3. **Nothing is sent twice.** When Instagram does not say whether a message arrived, it stays "maybe not delivered", and the seller looks. We never try it again by ourselves.
4. **Not sure means: to the seller.** A comment gets the message when it has a clear word such as "price" or "kitna" and its meaning does not speak against it, or when the meaning alone is very clear. An answer gets the seller's fixed words only when it asks that one thing and nothing else. Danger, allergy, complaint and "I want a person" are looked for before all that.
5. **The approved words are kept as a version that the database does not let anybody change.** What the seller edits is a draft until the owner turns it on.
6. **Small on purpose:** three ways after the answer, one reminder, at most three automatic messages for one person in a day.

## What it costs us

- In my 100 test sentences, 57 of 60 comments and 37 of 40 answers were decided as they should be. One comment got the message without asking for it ("the price of fame"). I wrote these sentences myself, and some of them while I was improving the rules, so real ones will do worse.
- When an angry comment sounds like despair, it rings as danger too. "My last cake came late and nobody answered me" does. I leave that, because the other mistake is worse.
- The connection to Instagram is written from Meta's public pages. It has never met a real account.

## Not chosen

- **All channels at once.** Four roads to test without one real account.
- **Trying again when unsure.** Two equal messages look like spam, and can cost the seller the account.
