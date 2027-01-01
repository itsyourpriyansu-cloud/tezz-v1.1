# 7. The seller's helper

The cat, lion or dog prepares. **The seller always taps.**

## 7.1 Ask the helper

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller types or speaks | Answered, or changed after a tap | S13, S79, S80 | [55](../2-system/plans/messages/55-replies-offers-and-voice.md) | built |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  S->>A: Speaks up to 30 seconds. The sound is not kept
  A->>S: The words it heard
  A->>A: Danger first, then known words, then the small AI
  A->>D: May this person do this?
  A->>S: Old price, new price, and a button
  S->>A: Yes
  A->>D: Still the same as shown? Then change it
  A->>S: Done. Undo for one day
```

| If | Then |
|---|---|
| Something is missing | One question, not five |
| Two orders fit | Both are shown, the seller chooses |
| A spoken yes | Changes nothing. Only a tap counts |
| Many speak at once | One is heard, three wait. The next one reads "busy" and can type or try again |
| What is kept | The sound never. The words stand in the talk with the helper for 90 days, like typed ones |
| Money back, closing the shop, turning on an offer | Never by voice. The right page opens |

## 7.2 Add to your own list

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| "Remind me to buy ribbon tomorrow at 11" | The task is ticked | S7, S8 | [54](../2-system/plans/orders/54-calendar.md) | 9 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant D as Database
  participant W as Worker
  S->>A: The sentence
  A->>A: What, which day, which hour, for which order?
  A->>S: The task, filled in
  S->>A: Yes
  A->>D: Saved in the own list
  W->>S: The reminder
  S->>A: Tick
```

| If | Then |
|---|---|
| It belongs to an order that moves | The task moves too |
| The order is cancelled | Asked: still needed? |
