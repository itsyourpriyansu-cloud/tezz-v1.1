# 5. Booking a visit

A service sells time. **The time is kept before paying and booked after it.**

## 5.1 Book a time

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer picks a free time | The visit is booked | 28 to 32 | [49](../2-system/plans/orders/49-booking-calendar.md) | 13 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant G as Google
  participant K as Bank
  participant W as Worker
  B->>A: Which service, where, with whom
  A->>D: Hours, days off, other visits, time to clean up
  A->>G: Busy right now? Wait 2 seconds at most
  A->>B: Free times
  B->>A: Friday 5 PM, name, phone
  A->>D: Order and time in one step, kept for 5 minutes
  B->>K: Pays the advance
  K->>A: Paid
  A->>D: Kept becomes booked
  A->>B: Booked, and add it to your calendar
  W->>G: A copy, without the name
```

| If | Then |
|---|---|
| Just taken | Three other times |
| The seller wants to say yes first | Nothing is kept until the yes. Then 2 hours to pay |
| The clock ran out | The time is free again |
| A pack of ten | Paid first, then the times are picked one by one |

## 5.2 Move or cancel a visit

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Buyer or seller wants a change | The new time is booked, or the old one stays | 33 to 35, S43 | [49](../2-system/plans/orders/49-booking-calendar.md) | 13 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant S as Seller
  participant W as Worker
  participant G as Google
  B->>A: Another time
  A->>D: Before the last hour for changes, and moved less than twice?
  A->>D: Take the new time, give back the old one, in one step
  A->>B: Your new time
  A->>S: Moved
  W->>G: The copy is changed
```

| If | Then |
|---|---|
| The new time is just gone | The old one stays |
| Too late to move alone | The buyer asks, the seller decides |
| The seller moves it | Same as map 4.3: the buyer must say yes |

## 5.3 Reminders

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A visit or pick-up comes near | Told once, or thrown away | 40, S44 | [49](../2-system/plans/orders/49-booking-calendar.md) | 9 for pick-ups, 13 for visits |

```mermaid
sequenceDiagram
  participant W as Worker
  participant D as Database
  participant B as Buyer
  participant S as Seller
  W->>D: A reminder is due
  W->>D: Still booked, and at the same time?
  W->>W: Not between 9 PM and 8 AM
  W->>B: The day before: coming? Move or cancel here
  W->>B: Two hours before, with map or link
  W->>S: At 8 PM: one list for tomorrow
```

| If | Then |
|---|---|
| It was moved or cancelled | The reminder is thrown away |
| No permission for WhatsApp | In the open Instagram talk. Otherwise the seller sees: not reminded, call them |
| The month's limit is near | Reminders stop first, news about an order last. The seller is told at 80% |

## 5.4 A visit at the buyer's place

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller travels | Done, with the code | S51, 30, 31 | [48](../2-system/plans/shops/48-service-sellers.md) | 13 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant S as Seller
  B->>A: Bridal makeup, 14 Feb, 5 AM, Kompally
  A->>D: Who can do it, and the way before and after
  A->>B: Free. Price and travel, and the rule if nobody comes
  B->>A: Address, yes, pays the advance
  A->>D: Person and travel time are booked
  A->>S: The full address, only now
```

| If | Then |
|---|---|
| The area is not on the list | It becomes a question with a price |
| Two visits far apart | Travel time is blocked on both sides, so they cannot touch |

## 5.5 Google Calendar, only a copy

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A seller connects Google | Both show the same busy hours | S15 | [49](../2-system/plans/orders/49-booking-calendar.md) | 13 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant G as Google
  participant A as App
  participant D as Database
  participant W as Worker
  S->>G: Signs in, ticks both permissions
  G->>A: A code that works once
  A->>D: The key, locked for this person
  W->>G: Our visits, without names and prices
  W->>G: Every 15 minutes: when are you busy?
  W->>D: Only the busy hours are kept
  A->>S: A clash was found. You decide which one moves
```

| If | Then |
|---|---|
| Google does not answer | The last list is used. Booking goes on |
| The key ends | One message: connect again |
| A visit is moved inside Google | Nothing changes here. Our database is the truth |
