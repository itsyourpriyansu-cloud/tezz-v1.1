# 3. Buying

From looking to paid. The price is worked out on the server, in one place.

## 3.1 Choose and pay

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer opens an item | The order is booked | 02 to 09 | [50](../2-system/plans/shops/50-bakery-and-food.md), [55](../2-system/plans/messages/55-replies-offers-and-voice.md) | 8 and 9 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant K as Bank
  participant S as Seller
  B->>A: Item, choices, exact words
  A->>D: Which days have room, after the days of notice?
  A->>B: Only those days, and hours inside the opening time
  B->>A: Day, hour, name, phone
  A->>D: Order and place in one step, kept for some minutes
  A->>B: Read it once more: words, day, price, rule for cancelling
  B->>K: Pays the advance
  K->>A: Paid, signed
  A->>D: Kept becomes booked, work day is found
  A->>B: You are booked
  A->>S: New order
```

| If | Then |
|---|---|
| Somebody took the last place | "Just taken", with the nearest days. The words stay typed |
| The bank is slow | "Do not pay again." We ask the bank by ourselves |
| The time to pay is over | The place is free again. If money still arrives, it goes back or the seller is asked |
| Paid twice | The second payment goes back |

## 3.2 Ask for a price

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer wants something that is not on the page | Paid, or the offer has ended | 20 to 22, S24 | [50](../2-system/plans/shops/50-bakery-and-food.md), [51](../2-system/plans/orders/51-work-plan-and-moving-orders.md) | 8 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant S as Seller
  participant D as Database
  B->>A: Photo, day, how many, wish
  A->>S: New request. What is missing is marked
  S->>B: One message that asks for all missing things
  B->>S: The answers
  S->>A: Price, perhaps a second simpler one, and how much of a day it takes
  A->>D: Is that day and hour possible?
  A->>B: Your price, open for 48 hours
  B->>A: Yes to one of them
  Note over B,K: Then pay, as in map 3.1
```

| If | Then |
|---|---|
| The hour is outside the shop's time | The seller is told when sending, not the buyer when paying |
| Nobody says yes | One reminder, then it ends |
| The cloth got more expensive | A new price, and the buyer must say yes again |

## 3.3 An offer or a code

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller turns an offer on | It is counted once, when the money arrives | S76 to S78, 04, 57 | [55](../2-system/plans/messages/55-replies-offers-and-voice.md) | 11 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant B as Buyer
  participant D as Database
  participant K as Bank
  S->>A: For which day, how much off, from when until when
  A->>S: See it as a buyer, then turn it on
  B->>A: Bag, perhaps with a code
  A->>D: Every offer of this shop, today
  A->>A: The one that saves more counts. Never two
  A->>B: The new price, and which offer it is
  B->>K: Pays
  K->>A: Paid
  A->>D: Offer used once by this phone number
```

| If | Then |
|---|---|
| The offer ends while they look | The page says so and shows the new price before paying |
| Wrong code five times | Wait ten minutes |
| The order is cancelled | The offer is free again. Money back is what was paid |

## 3.4 Save an item, and sign in

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer taps the heart | The item is saved, on this phone or on every phone | 46 to 51 | [database](../2-system/database.md) | built |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant P as Their phone
  participant A as App
  participant D as Database
  B->>P: Taps the heart. Nobody has to sign in
  P->>A: Saved page: how are these items today?
  A->>P: Price of today, or not for sale any more
  B->>A: Signs in with a code
  P->>A: The hearts of this phone
  A->>D: They join the ones this person has already
  A->>B: The same list on every phone, orders, messages, shops, address
  B->>P: Signs out
  P->>P: Hearts, bag, name and address are gone here
```

| If | Then |
|---|---|
| The line breaks right after signing in | The hearts stay on the phone and are sent again the next time |
| Another person signs in on the same phone | They see nothing of the first one |
| Somebody ordered without signing in, then another number signs in | Hearts and bag join. The name, number and address of the first one go |
| The sign-in is over | The phone forgets this person as soon as a page asks who is there |
| On a seller's own domain | The list stays on this phone. Signing in is always on our address |

## 3.5 Delete my data

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer opens "Your data" | No shop knows them any more, and the bills are still right | 52 | [0017](../2-system/decisions/0017-delete-my-data.md) | built |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant W as Worker
  B->>A: What do you keep about me?
  A->>B: The list, and one file to download
  B->>A: Delete my data
  A->>D: Is an order open, or money on its way?
  A->>B: A fresh code, only for this
  B->>A: The code
  A->>D: One shop after the other, each in one step
  A->>D: Does any shop know this number again? Then once more
  A->>D: The sign-in goes last
  A->>B: Your data is gone
  W->>W: Takes the photos from the disk within the hour
```

| If | Then |
|---|---|
| An order is open, or money still goes back | Nothing is deleted. The page names the order and the reason |
| Money comes later for an order that was never paid | It goes back. The order does not wake up |
| A message is written at the same moment | It is finished first, and then goes too |
| It stops in the middle | The buyer is still signed in and taps again. What is gone stays gone |
| They also work in a shop | That sign-in stays |
