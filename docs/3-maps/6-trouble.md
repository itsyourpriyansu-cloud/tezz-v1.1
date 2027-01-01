# 6. When something goes wrong

The app never decides about money alone, except for the rule shown before paying.

## 6.1 Somebody cancels

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Buyer or seller taps Cancel | The money is back, or the rule says it stays | 19, S6, S34, S64 | [45](../2-system/plans/platform/45-low-level-designs.md), [50](../2-system/plans/shops/50-bakery-and-food.md) | 9 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant W as Worker
  participant K as Bank
  participant S as Seller
  B->>A: Cancel
  A->>D: Which rule was fixed when they paid?
  A->>B: What comes back, before the last tap
  B->>A: Yes, cancel
  A->>D: Cancelled. The day is free again
  W->>K: Money back, in its own lane
  K->>A: Done
  A->>B: It is on its way, with the bank's time
  A->>S: Cancelled. Your own task for it: still needed?
```

| If | Then |
|---|---|
| The seller cancels | Everything goes back. No setting changes that |
| The bank says: too little balance | On hold, the seller is told, tried up to 12 times |
| The bank does not answer | Tried 5 times, then it stands on the founder's desk |
| It was paid by direct UPI | The seller sends it back and taps Done |

## 6.2 Nobody came

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Food: after closing time of the next day. Visits: 30 minutes after the start | The owner has chosen | S25, S41 | [49](../2-system/plans/orders/49-booking-calendar.md), [50](../2-system/plans/shops/50-bakery-and-food.md) | 10, visits in 13 |

```mermaid
sequenceDiagram
  participant W as Worker
  participant B as Buyer
  participant S as Seller
  participant A as App
  participant D as Database
  participant K as Bank
  W->>B: Your cake is waiting until 7 PM
  W->>S: Not collected. Your decision
  S->>A: A new day, all back, a part back, or nothing back
  A->>D: Who, when, how much, why
  W->>K: Money back, if any
  A->>B: The amount and the reason
```

| If | Then |
|---|---|
| The seller does nothing | It stays open on Today. Nothing happens by itself |
| The buyer says: I was there | The money stays where it is, and the founder looks |
| A helper taps it | Not possible. Only the owner |

## 6.3 Something is wrong

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer taps "Something is wrong" | Made again, a part is back, or explained | 16, S6 | [50](../2-system/plans/shops/50-bakery-and-food.md) | 10 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant S as Seller
  participant D as Database
  participant W as Worker
  participant K as Bank
  B->>A: What, a few words, a photo
  A->>S: Above all other messages
  S->>A: Make it again, give back a part, or write
  A->>D: At most what was paid, once for each payment
  W->>K: Money back
  A->>B: What the shop decided
```

| If | Then |
|---|---|
| The shop does not answer | The founder's desk shows it |
| More than what was paid | The database refuses it |

## 6.4 Somebody is ill, or in danger

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A message about illness after eating, or the button on the buyer's page | A person has called or answered | 16, S22, A2 | [50](../2-system/plans/shops/50-bakery-and-food.md) | 1 and 10 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant S as Seller
  participant F as Founder
  B->>A: We all ate the cake and my son is vomiting
  A->>B: On the page: call 112 now, keep the rest of the food
  A->>S: Urgent, at any hour
  A->>S: Careful words, ready to send. Nothing about the cause
  A->>F: Urgent: shop and item
  S->>B: Calls
  S->>A: Nobody can order this cake for now
```

| If | Then |
|---|---|
| The seller does not react | The founder calls the seller, and can take this one item off |
| The AI has an answer | It is never used here |

## 6.5 Meta or the bank is down

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Three failures in a row | It works again, nothing is lost or sent twice | A10 | [46](../2-system/plans/platform/46-four-layers.md) | 3 |

```mermaid
sequenceDiagram
  participant W as Worker
  participant M as Meta
  participant D as Database
  participant F as Founder
  W->>M: A message
  M->>W: No answer, three times
  W->>W: Leave it alone for 30 seconds, then one try
  W->>D: Messages wait in their lanes
  W->>F: Alarm, if it lasts
  M->>W: Works again
  W->>M: The waiting ones, at a calm pace
```

| If | Then |
|---|---|
| Nobody knows if it arrived | Marked "unknown". Never sent again by itself |
| The bank is down | The buyer reads: do not pay again. We ask later |
