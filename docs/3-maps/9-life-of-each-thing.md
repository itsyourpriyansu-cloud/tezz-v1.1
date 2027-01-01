# 9. The life of each thing

Every state a thing can be in. An arrow that is not drawn is not allowed, and the database refuses it.

## 9.1 An order

```mermaid
stateDiagram-v2
  [*] --> Kept: day chosen
  Kept --> Booked: advance paid
  Kept --> Ended: time to pay is over
  Booked --> Working: first step ticked
  Booked --> Cancelled
  Working --> Ready: with a photo
  Working --> Cancelled: as the rule says
  Ready --> Handed_over: paid in full, code is right
  Ready --> Not_collected: the owner decides
  Handed_over --> Done
  Done --> [*]
  Ended --> [*]
  Cancelled --> [*]
  Not_collected --> [*]
```

In the database: `pending_payment`, `confirmed`, `in_progress`, `ready`, `handed_over`, `completed`, `cancelled`, `expired`. "Not collected" is a decision on a ready order, not a state of its own.

## 9.2 A reply by the AI

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> working: the worker takes it
  working --> ready: all checks passed
  working --> needs_seller: not sure, or only the seller knows
  working --> blocked: a number was not true
  working --> no_reply: a thank you
  working --> stale: something changed
  working --> failed: three tries
  ready --> stale: new message or new price
  ready --> [*]: sent, edited or put away
```

## 9.3 A message that goes out

```mermaid
stateDiagram-v2
  [*] --> queued: tapped, 10 seconds to stop
  queued --> sending
  sending --> sent
  sending --> queued: Meta says later
  sending --> failed: Meta says no
  sending --> unknown: no answer, never sent twice
  sent --> arrived
  arrived --> seen
```

Instagram tells only "seen".

## 9.4 An automatic reply

```mermaid
stateDiagram-v2
  [*] --> waiting: it fits
  waiting --> sending: its turn
  sending --> sent
  sending --> waiting: too many, later
  sending --> refused
  sending --> unknown
  waiting --> dropped: item gone, recipe off, seller answered
  sent --> taken_over: the buyer writes back
  refused --> [*]: to the seller
  unknown --> [*]: to the seller
  dropped --> [*]: to the seller
  taken_over --> [*]
```

## 9.5 A visit

```mermaid
stateDiagram-v2
  [*] --> Asked: the seller says yes first
  [*] --> Kept: time chosen
  Asked --> Kept: yes
  Asked --> Gone: 24 hours
  Kept --> Booked: paid
  Kept --> Gone: clock ran out
  Booked --> Booked: moved
  Booked --> Done
  Booked --> Missed: the owner decides
  Booked --> Cancelled
```

## 9.6 Money that goes back

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> sent: asked the bank
  sent --> processed
  sent --> on_hold: too little balance
  on_hold --> sent: up to 12 times
  sent --> failed: 5 tries
  queued --> manual: direct UPI, by hand
```

## 9.7 A question about a new date

```mermaid
stateDiagram-v2
  [*] --> open: a place is kept on the new day
  open --> yes: new promised day
  open --> no: the old day stays
  open --> ended: 24 hours, the old day stays
  open --> cancelled: all money back
```

## 9.8 A release

```mermaid
stateDiagram-v2
  [*] --> checked: fingerprint is right
  checked --> copied: safety copy
  copied --> changed: database changes
  changed --> started
  started --> well: healthy long enough
  started --> back: old version again
  checked --> stopped: nothing was touched
  copied --> stopped
```
