# 4. Making and handing over

Two dates: the **promised day** belongs to both, the **work day** only to the seller.

## 4.1 From payment to the work list

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The advance is paid | The work stands on a day | S1 to S6 | [51](../2-system/plans/orders/51-work-plan-and-moving-orders.md), [54](../2-system/plans/orders/54-calendar.md) | 9 |

```mermaid
sequenceDiagram
  participant K as Bank
  participant A as App
  participant D as Database
  participant S as Seller
  K->>A: Paid
  A->>D: Steps of work, from the item
  A->>D: Anything missing, such as sizes?
  A->>D: Find a day inside the window that has room
  A->>S: It stands on that day in the calendar
  S->>A: Ticks the first step. Work has started
  A->>D: From now on the rule for started work counts
  S->>A: Ticks the last step
  A->>S: Mark it ready, with a photo?
```

| If | Then |
|---|---|
| No day has room | The app shows who could wait. Map 4.2 |
| Something is missing | First task: get it. A day is still kept |
| Not finished in the evening | On top tomorrow: left from yesterday |

## 4.2 Make it today

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller taps "Make it today" or tells the helper | The plan has changed, or nothing has | S9 | [51](../2-system/plans/orders/51-work-plan-and-moving-orders.md) | 9 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  S->>A: Riya's cake today
  A->>D: Possible at all? Cloth here, sizes here, still fresh?
  A->>A: Room today? If not, who has the most time left?
  A->>S: Divya's cake goes to Friday. Her pick-up stays on time
  S->>A: Do it
  A->>D: Is the plan still the same as shown?
  A->>D: All moves saved together, with one line of history
  A->>S: Done, with Undo
```

| If | Then |
|---|---|
| Nobody can wait | Work more today, ask one buyer for a later day, or leave it |
| Somebody changed the plan meanwhile | Shown again, with a new suggestion |
| More than three would have to move | Not offered. That would be chaos |
| It is pinned or started | Never moved |

## 4.3 Ask for another date

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller cannot make the promised day | The buyer said yes or no, or 24 hours are over | S10, 18 | [51](../2-system/plans/orders/51-work-plan-and-moving-orders.md) | 9 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  participant B as Buyer
  S->>A: Neha on Sunday instead of Saturday?
  A->>D: Keep a place on Sunday. Saturday stays promised
  A->>B: The question, with yes, no, and write to the shop
  B->>A: Yes
  A->>D: New promised day, new work day
  A->>S: Neha said yes
```

| If | Then |
|---|---|
| The buyer says no | Saturday stays. Find another way |
| No answer | After 4 hours: call them? After 24 hours the question ends and Saturday stays |
| They spoke on the phone | Only the owner may tick "We already agreed". The buyer gets one message |
| The shop cannot make Saturday at all | Third answer for the buyer: cancel, all money back |

## 4.4 Please check your order

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Two days before, or one if the notice is short | The buyer has read the words, or nobody answered | 10, 17 | [50](../2-system/plans/shops/50-bakery-and-food.md) | 9 |

```mermaid
sequenceDiagram
  participant W as Worker
  participant D as Database
  participant B as Buyer
  participant A as App
  participant S as Seller
  W->>D: Still booked, and not checked?
  W->>B: Please check: the exact words, egg or not, day and hour
  B->>A: All right
  A->>D: Checked, with the time
  A->>S: The list shows who has checked
```

| If | Then |
|---|---|
| A name is wrong | Before work starts the buyer changes it. After that the seller decides |
| No answer | The seller sees it and can call. The order goes on |
| The buyer wants another flavour | The seller says yes or no |

## 4.5 Ready, and handed over

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller taps "Mark it ready" | The code was right | 12, 13, S68, S69 | [50](../2-system/plans/shops/50-bakery-and-food.md) | 9 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant B as Buyer
  participant K as Bank
  participant D as Database
  participant W as Worker
  S->>A: Ready, with a photo
  A->>B: Photo, and what is left to pay
  B->>K: Pays the rest
  A->>B: Your code of four numbers
  B->>S: Says the code at the door
  S->>A: Types the code
  A->>D: Handed over
  W->>B: The next day: how was it?
```

| If | Then |
|---|---|
| The rest is paid in cash | The seller taps "paid in cash". Our numbers stay right |
| Five wrong codes | Locked. The founder's desk opens it after speaking to the buyer |
| A driver collects it | A page for the driver: address, hour, code. No name of the buyer, no price |

## 4.6 Courier, or the shop brings it

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The order does not get collected by the buyer | It has arrived | 14, S83 | [42](../2-system/plans/shops/42-speciality-stores.md), [50](../2-system/plans/shops/50-bakery-and-food.md) | 8, bringing it in 13 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant S as Seller
  B->>A: Chooses courier or "the shop brings it", and the address
  A->>D: Price of that area
  S->>A: Packed. Courier and parcel number, or leaves now
  A->>B: On its way
  B->>A: It has arrived, or something is wrong
```

| If | Then |
|---|---|
| The area is not on the list | It becomes a question to the shop, not an error |
| A cake by courier | Not offered. Only dry things that keep 5 days or more |

## 4.7 A driver collects it

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The buyer taps "Send it to my driver" | The order is handed over | 58 | [who sees what](../2-system/architecture.md) | built |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant R as Driver
  participant S as Seller
  B->>A: A page for my driver, please
  A->>B: One link, only for this order
  B->>R: Sends it on
  R->>A: Opens it
  A->>R: Shop, order number, day, hour, address, map
  S->>A: Ready
  A->>R: The page changes by itself and shows the code
  R->>S: Says the code at the door
```

| If | Then |
|---|---|
| Something is still to pay | No code. The driver asks the person who sent the page |
| The order is over or cancelled | The page says so. Address and code are gone |
| The link is sent to others | It never shows the buyer, the items or the price. But whoever has it can collect the order |
