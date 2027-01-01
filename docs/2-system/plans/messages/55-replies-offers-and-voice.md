# 55. Checking replies, making offers, and talking to Mimi

**Written 1 January 2027. All of it is built: offers and the page with all replies ([0016](../../decisions/0016-many-at-once.md)), and the helper, typed and spoken ([0018](../../decisions/0018-the-helper.md)).** It adds to [52](52-automatic-replies.md) (automatic replies) and 28 (old folder, `blueprint/28-zee-on-every-screen.md`) (the helper), and belongs to the [complete plan](../../../1-for-you/4-order-of-work.md).

The drawings: Brilliant, project **test 2**, canvases `9 Seller, more phone`, `tablet` and `laptop` (groups 15, 16 and 17), and screen 57 in `8 Buyer, more`.

## The short answer

| You asked for | How it works |
|---|---|
| Check, approve or cancel every written reply | One page with all replies. Ticked ones go with one tap. Each has a cross. Ten seconds to stop after the tap |
| Offers for an event | Pick the day, pick what the buyer gets, look at it as a buyer, turn it on. It ends by itself |
| Different rules in checkout | One offer for an order, always the better one. The reason is said when a code does not work |
| Speak, and the job gets done | Tap, speak, tap. Mimi shows what will change. You tap Yes. Undo for one day |

# A. Written replies

## 1. Two lanes, never mixed

| | Mimi writes it | Your own approved words |
|---|---|---|
| Example | "Yes, Saturday 9 Jan has room" | "Hi! The price is here: link" |
| Who sends it | **Always a person, with a tap** | Goes by itself, as decided in ADR 0008 |
| Where you see it | Inbox, Waiting | Inbox, then "Goes by itself" |
| How to stop it | The cross, or "Stop" within 10 seconds | Stop one, stop all, or turn it off |

## 2. The road of one reply

```text
buyer writes -> Mimi writes -> is it safe and sure?
   no  -> "Only you can answer": no words are offered
   yes -> Ready to read
            Send        -> waits 10 seconds (Stop) -> looks once more -> sent -> arrived -> seen
            Edit        -> your words, then the same road
            the cross   -> write it again, I write it myself, later, or no answer needed
```

**"Looks once more"** happens at the moment of your tap and again when the ten seconds are over: same price, day still free, order unchanged, no newer message from the buyer. If one of them changed, this reply does not go. Mimi writes it again and says why.

| What can go wrong | What you see |
|---|---|
| The buyer wrote again while you read | The old words are gone, new ones come |
| Somebody in your shop answered first | "Tara answered", nothing is sent twice |
| 24 hours are over | WhatsApp: one of your approved messages can still go. Instagram: copy the words, or answer under the comment |
| The platform refuses | A red line with the reason, "Try again" or "Copy the words" |
| The platform says nothing | "We do not know if it arrived". **Never sent again by itself**, or the buyer gets it twice |
| You sent something wrong | It cannot be taken back. I found no way for a shop's system to do this in Meta's documents. So: "Write a correction" |

## 3. Who may do what

| | Owner | Helper in the shop |
|---|---|---|
| Send, edit, put away a reply | Yes | Yes |
| Approve words that go by themselves, turn it on | Yes | No |
| Stop it all at once | Yes | Yes. Stopping is never dangerous |

Every reply keeps: who tapped, when, the words, and if Mimi or a person wrote them. You find it under "Went out".

## 4. Ticks, as on WhatsApp

| Sign | Means |
|---|---|
| A clock | Waiting for the internet |
| One grey tick | Sent |
| Two grey ticks | Arrived on their phone |
| Two blue ticks | Seen |
| Red, "Not sent" and why | Did not go |

Instagram only tells us "seen". There one tick turns into two blue ones, and two grey ones never show.

# B. Offers

## 5. What the seller chooses

| Question | Choices |
|---|---|
| For which day? | The next festivals, my shop's birthday, no special day |
| What do buyers get? | Percent off, rupees off, or free courier |
| From when, until when? | Filled in from the event **minus your days of notice**. Valentine's Day with 3 days of notice ends on Thu 11 February, so that everything is ready on Sunday |
| Does it need a code? | No: everybody gets it. Yes: 4 to 12 letters and numbers, large or small letters are the same |
| More, closed at first | Smallest order, only some items, how many times in all, once for each person |

Then "See it as a buyer", and only there "Turn it on".

## 6. The rules for the money

1. **One offer for an order.** If two fit, the one that saves more counts.
2. The smallest order counts items only, without the courier. Percent and rupees are taken from items, never from the courier.
3. A saving is rounded up to a full rupee, for the buyer. An order never falls below ₹1.
4. The part paid now is worked out **after** the saving.
5. What counts is the day of the order, not the day it is picked up.
6. Somebody who is paying keeps the price for the 15 minutes the day is kept. If the offer ends before, the page says so and shows the new price **before** they pay.
7. An offer is counted as used when the money arrives. If the order is cancelled, it is free again.
8. Money back is what was paid, not the old price.
9. Old orders never change. Prices you gave by hand take no offer.
10. Once for each person is checked with the phone number.
11. Above 50% the app asks once more. At most 5 offers at a time and 90 days for each.
12. Five wrong codes, then ten minutes of waiting. Otherwise somebody guesses codes with a machine.
13. Only the owner makes, changes or stops an offer.

## 7. What the buyer reads in checkout

| What happened | Words |
|---|---|
| It fits | New Year, 10%: − ₹250 |
| Bag got too small | "HELLO100 was taken out. It works from ₹1,000" |
| Another one saves more | "You already save ₹250. HELLO100 would save ₹100" |
| It ended while they looked | "The New Year offer ended at midnight. The price is ₹1,600 again. Nothing was paid" |
| No such code, over, used up, not for these items, already used | Each has its own sentence, and "Go on without it" |

**Left out on purpose:** running clocks, "only 2 left" that is not true, a higher old price that was never asked, extras that are ticked before you look. India's rules against tricks in shops of 30 November 2023 name false urgency and things slipped into the basket.

## 8. What the system needs

| Part | Change |
|---|---|
| Table `offers` | shop, name, event, kind, value, code, from, until, smallest order, items, times, once for each person, stopped |
| Table `offer_uses` | offer, order, phone, state (kept, used, given back), saved paise. One row for an order |
| The old table `coupons` | Not used by any screen, and made for one buyer only. Replace it, do not keep both |
| The price | Worked out on the server only, in one function that page, bag, payment and AI all ask |
| Replies | Mimi may say today's real price with the offer. She may **not** promise a discount. Today's check blocks the word "offer", so it must learn the one real offer first |
| Festival days | A list for each year, checked with an official calendar. Websites give two days for Holi 2027 |

# C. Talking to Mimi

## 9. How it goes

Tap, speak up to 30 seconds, tap again. It hears English and Hindi, as built and online in the private demo. The other nine languages are typed. The sound is not kept.

| You say | What Mimi does |
|---|---|
| A question: "What is on Saturday?" | Answers at once |
| A change: "Key ring ka price 280 kar do" | Shows ₹250 to ₹280. **You tap Yes** |
| A message: "Tell Kiran the hamper is ready" | Shows the exact words. **You tap Send** |
| Three jobs in one sentence | A list with ticks. What needs a look first is not ticked |
| "Make a 10% offer for Valentine's Day" | Fills in the offer and opens it. You turn it on there |
| Something is missing | Asks one question |
| Two orders fit | Shows both, you choose |
| Money back, closing the shop, turning on offers | Never by voice. Opens the right page |
| "Yes", spoken | Changes nothing. A noisy shop can sound like a yes. A spoken "no" does stop |

Everything Mimi did is listed under "What Mimi did", with who asked, and Undo for a day. If somebody changed the same thing since, Undo does nothing and says so.

**New, not in the code yet:** several jobs in one sentence, and making an offer. All else in this table was built and tested before (plan 28).

# D. What was tested

Two small programs walk through the rules, outside the app. They check the rules as written here, not finished code.

| Test | Result |
|---|---|
| Life of a reply: 15 states, 47 steps | Every state can be reached, and none is a dead end. **With every person taken away, nothing that Mimi wrote can be sent.** Without an approved recipe, no automatic message leaves |
| Offers: 15 cases with the numbers from the screens | All right |
| Offers: 200,000 random bags | Never below ₹1, never more off than the price, both parts always add up, always full rupees |

The test is kept: ux/tests/rules.test.mjs (old folder, `ux/tests/rules.test.mjs`). Run it with `node ux/tests/rules.test.mjs`.

**Not tested:** real sellers, real WhatsApp and Instagram errors, two people tapping at the same moment in a real database. The last one must be a test in the app when it is built.

## Your decisions, later

1. Is ten seconds to stop right? Longer feels slow, shorter is hard to catch.
2. May a helper in the shop send replies? Drawn: yes.
3. Who pays for free courier? Drawn: the shop.

## Sources

- WhatsApp error codes: https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes
- WhatsApp ticks: https://faq.whatsapp.com/665923838265756/
- Instagram events: https://developers.facebook.com/docs/instagram-messaging/webhooks
- How Shopify lets codes work: https://help.shopify.com/en/manual/discounts/discount-codes/usage-limits
- India's rules against tricks: https://www.scconline.com/blog/wp-json/wp/v2/posts/308381
- Festival days: https://www.officeholidays.com/countries/india/2027 and https://calendarific.com/holidays/2027/IN
