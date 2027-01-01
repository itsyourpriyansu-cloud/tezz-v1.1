# 1. Opening a shop

From "I want to sell here" to a page that buyers can open.

## 1.1 Open a shop

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A seller types their phone number | We have looked, and the page is open for buyers | S16 to S20, S66, A3 | [45](../2-system/plans/platform/45-low-level-designs.md) | built before, new look in steps 8 and 12 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  participant F as Founder
  S->>A: Phone number
  A->>S: Code of six numbers
  S->>A: Code, name of the shop, kind, area, hours
  A->>D: Shop is saved as a draft. Nobody else sees it
  S->>A: Three items, where money goes, pick-up or courier
  S->>A: Please look at my shop
  A->>F: A shop wants to open
  F->>A: Yes, or not yet and why
  A->>D: Shop is open
  A->>S: Your page is ready, with the link
```

| If | Then |
|---|---|
| The number is not from India | No code is sent. This protects us from a big bill |
| No code can be sent yet, because Meta has not approved us | The founder makes a sign-in link on the server. It works once, for 24 hours, after a tap on "Sign in" |
| Something is missing | Today shows the next missing thing, one at a time |
| Not yet | The seller reads the reason and can ask again |

## 1.2 A food shop shows its licence

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The kind of shop is food | The number is checked, and buyers can see it | S84, A3 | [50](../2-system/plans/shops/50-bakery-and-food.md) | 10 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant F as Founder
  participant D as Database
  S->>A: 14 numbers and a photo of the paper
  A->>A: Right length and form?
  A->>F: Please look this up
  F->>F: Looks at the FSSAI page: same name, same place?
  F->>A: Right, or not right
  A->>D: Checked, with the day and who did it
  Note over A,S: Two weeks before it ends, the seller is told
```

| If | Then |
|---|---|
| No number yet | The shop can be prepared, but not opened |
| It ends | Nobody can order until the new one is checked. Open orders go on |

## 1.3 Add an item

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Seller taps New item | Buyers can order it | S27, S48 | [42](../2-system/plans/shops/42-speciality-stores.md), [50](../2-system/plans/shops/50-bakery-and-food.md) | 8 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  S->>A: Photo, name, price
  A->>A: Photo is made small, place and camera notes are removed
  A->>S: The questions buyers ask for this kind of shop
  S->>A: Answers. An empty line is fine
  S->>A: How much of a day it takes, days of notice, steps of work
  A->>D: Saved. The AI can use it from now on
```

| If | Then |
|---|---|
| The photo does not open | Words say so, everything typed stays |
| A line is empty | The AI never guesses. That question goes to the seller |
| A cake comes with and without egg | The buyer must choose. No order without it |

## 1.4 Bring many items from Excel

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Seller downloads their own file | All rows are saved, or none | S28 | [0016](../2-system/decisions/0016-many-at-once.md) | 8, built |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  S->>A: Give me my file
  A->>S: The file, with today's items in it
  S->>A: The filled file
  A->>D: Every change is tried, then taken back
  A->>S: What is new, what changes, what is wrong
  S->>A: Save these rows
  A->>D: Is the shop still as it was?
  D->>A: Saved, all together
```

| If | Then |
|---|---|
| A row is wrong | It is shown with the reason. The others can be saved |
| Something changed here meanwhile | The check runs again first |
| It was a mistake | Undo takes back the last file, but not rows changed since |

## 1.5 Connect Instagram or WhatsApp

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Seller taps Connect | Messages arrive in the inbox | S37 | [45](../2-system/plans/platform/45-low-level-designs.md), [52](../2-system/plans/messages/52-automatic-replies.md) | 12 with real Meta |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant M as Meta
  participant D as Database
  participant W as Worker
  S->>A: Connect
  A->>S: Link to Meta, good for 30 minutes
  S->>M: Signs in, chooses the account, says yes
  M->>A: A code that works once
  A->>M: Change the code into a key, switch on the news
  A->>D: The key, locked for this shop only
  A->>S: Connected
  W->>M: Is the key still good? Once a day
```

| If | Then |
|---|---|
| The key ends | The seller gets an alert on WhatsApp: connect again. Messages wait up to 6 days |
| The wrong account was chosen | Disconnect, and the key is thrown away |
| The seller wants the old chats too | One tick before connecting. Map 2.6 |

## 1.6 Use an own domain

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller types their domain | The shop opens on shop.their-domain, and the link on ours works too | S85 | [56](../2-system/plans/platform/56-addresses-and-own-domains.md) | 8 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant N as Domain office
  participant W as Worker
  participant C as Front door
  participant L as Certificate office
  S->>A: crumbstudio.in, and I have a website there
  A->>S: Use shop.crumbstudio.in. Add this one record
  S->>N: Adds the record
  W->>N: Every 5 minutes: does it point to this shop?
  N->>W: Yes
  W->>C: Opens the new address once
  C->>A: Is this domain allowed?
  A->>C: Yes
  C->>L: A certificate, please
  L->>C: Here it is
  A->>S: It works
  Note over S,A: Paying always happens on thezeroapp.store
```

| If | Then |
|---|---|
| The record is wrong or missing | The seller reads exactly what to change. After 7 days we stop looking |
| There is a website on the whole domain | We suggest the name in front. Nothing is replaced |
| The record is gone later | The seller is told after 3 checks. Off after 30 days. The link on ours never stops |
| Another shop has this domain | Refused. Only the shop that proved it can use it |

## 1.7 Change the name in the link

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller types a new name | The new link works, and the old one leads to it | S85 | [56](../2-system/plans/platform/56-addresses-and-own-domains.md) | 8 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  S->>A: New name
  A->>D: Free, not ours, and not an old name of another shop?
  D->>A: Yes
  A->>D: New name saved, old one kept for this shop for ever
  A->>S: Your new link. The old one works too
```

| If | Then |
|---|---|
| The name is taken or is ours | Another name is suggested |
| The third change in a year | Not possible. Printed cards carry the link |
