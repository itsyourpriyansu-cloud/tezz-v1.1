# 2. Talking with buyers

Three ways a message is answered. Danger comes before all of them.

## 2.1 A message gets an answer

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer writes | The buyer has seen the answer | 25, S21, S22, S72 | [45](../2-system/plans/platform/45-low-level-designs.md), [55](../2-system/plans/messages/55-replies-offers-and-voice.md) | 1, 6, and the new look |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant M as Meta
  participant A as App
  participant D as Database
  participant W as Worker
  participant AI as Our AI
  participant S as Seller
  B->>M: Without egg, for Saturday?
  M->>A: News, signed
  A->>D: Saved once, in the right chat
  W->>D: After 3 quiet seconds: take the next shop's turn
  W->>AI: What is this about?
  AI->>W: Topic, how sure, language
  W->>D: Price, day, item, and check every number
  W->>S: Ready to read
  S->>A: Send
  Note over S,A: 10 seconds to stop it
  A->>D: Price and day still the same? No newer message?
  W->>M: The message
  M->>A: Arrived, then seen
```

| If | Then |
|---|---|
| The AI is not sure, or only the seller knows | No words are offered. "Only you can answer" |
| The buyer wrote again meanwhile | The old words are thrown away, new ones are written |
| 24 hours are over | WhatsApp: an approved message can still go. Instagram: copy the words |
| Meta gives no answer | "We do not know if it arrived." Never sent twice |

## 2.2 Who may answer

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A new message is saved | One of three ways is chosen | S21 | [45](../2-system/plans/platform/45-low-level-designs.md), [52](../2-system/plans/messages/52-automatic-replies.md) | 1 and 11 |

```mermaid
sequenceDiagram
  participant W as Worker
  participant S as Seller
  participant AI as Our AI
  participant M as Meta
  W->>W: Written by us? Then stop
  W->>W: Danger, illness, complaint, allergy, money back?
  W->>S: Yes: a person answers. Danger alerts at once
  W->>W: Has a person answered here in the last 24 hours?
  W->>AI: Yes: the AI writes, the seller taps
  W->>W: Is an approved recipe on, and does it fit?
  W->>M: Yes: the fixed words go out alone
  W->>AI: No: the AI writes, the seller taps
```

| If | Then |
|---|---|
| Two ways would fit | The careful one wins: person, then tap, then alone |
| The founder pressed the big switch | Everything goes to the seller |

## 2.3 Somebody comments on a post

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A comment asks for the price | The buyer has the price in a private message | S29, S30, S62, S87 | [52](../2-system/plans/messages/52-automatic-replies.md), [58](../2-system/plans/messages/58-flow-map.md) | 11 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant M as Meta
  participant A as App
  participant D as Database
  participant W as Worker
  B->>M: price?
  M->>A: News
  A->>A: Right post? Asks for the price? Not answered before?
  A->>D: Saved as one run, waits in this account's lane
  W->>D: What is the price right now?
  W->>M: Private message with price and link
  M->>W: Arrived
  W->>M: Public line: we sent you the details
  B->>M: Can you do it for Saturday?
  Note over A,S: From here on, map 2.1. The fixed words are silent
```

| If | Then |
|---|---|
| 200 people comment at once | One message every 5 seconds. Other shops are not slower |
| The person takes no private messages | Only the public line: please write to us |
| The comment is older than 6 days | No private message. The seller sees it |
| Three people write "stop" within an hour | The recipe pauses by itself |

## 2.4 Somebody may be in danger

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Words or the AI see danger | A person has read it | S22, A2 | [45](../2-system/plans/platform/45-low-level-designs.md), [47](../2-system/plans/platform/47-changes-team-and-cracks.md) | 1 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant M as Meta
  participant A as App
  participant W as Worker
  participant S as Seller
  participant F as Founder
  B->>M: A very sad or dangerous message
  M->>A: News
  W->>W: Danger words in ten languages come first
  W->>S: Alert at once, at any hour, before all others
  W->>S: Careful words with a helpline number, ready to send
  W->>F: Danger, without the words of the message
  S->>A: Reads, sends or phones
```

| If | Then |
|---|---|
| The alert cannot be sent | Tried again at once, and shown in red on top of the inbox |
| The AI helper has stopped | The list of words still works, and the founder gets an alarm |
| It was no danger | The seller taps "not danger". Nothing else happens |

## 2.5 A message is fetched and kept

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Somebody writes on WhatsApp, Instagram or Facebook | In the chat now, and in a locked copy in two cities for 12 months | S21, S22 | [57](../2-system/plans/messages/57-message-storage-and-training.md) | Fetching built before. Talk store in 12 |

```mermaid
sequenceDiagram
  participant M as Meta
  participant A as App
  participant D as Database
  participant W as Worker
  participant T as Talk store
  M->>A: News, signed
  A->>A: Is the signature right?
  A->>D: Saved once, by Meta's own number
  A->>M: Got it, within a second
  W->>D: Which account, so which shop?
  W->>M: The photo, please
  W->>D: Into the chat of this buyer
  Note over W,T: Every night
  W->>T: Yesterday's talks, each person with their own lock
  T->>T: Second copy in Hyderabad
```

| If | Then |
|---|---|
| The signature is wrong | Refused, nothing is saved |
| The same news comes twice | The second one is ignored |
| We were down | Meta tries again: Instagram and Facebook 36 hours, WhatsApp 7 days |
| Nobody knows this account | Kept aside, deleted after 7 days |
| A buyer wants to be deleted | Their lock is deleted. Then nobody can read the copies either |

## 2.6 Bring old chats

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller ticks it while connecting | Old talks stand grey above the new ones | S37 | [57](../2-system/plans/messages/57-message-storage-and-training.md) | 12 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant M as Meta
  participant W as Worker
  participant D as Database
  S->>A: Yes, bring my old chats
  A->>M: Within 24 hours: the last talks, please
  M->>W: WhatsApp: up to 6 months, in parcels
  W->>M: Instagram and Facebook: each talk, last 20 messages
  M->>W: Here
  W->>D: Saved as old. No reply is prepared
  A->>S: Your old chats are here
```

| If | Then |
|---|---|
| More than 24 hours have passed | Only new messages. WhatsApp gives old ones once |
| The buyer has 200 old messages on Instagram | Only the last 20 come. The rest stays in Instagram |

## 2.7 A sentence may train the AI

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A buyer on our own page, or a seller, ticked "may help the assistant learn" | A new model that passed the exam | 52, S79, A8 | [57](../2-system/plans/messages/57-message-storage-and-training.md) | After 12 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as App
  participant D as Database
  participant W as Worker
  participant P as A person who checks
  participant TR as Training program
  participant F as Founder
  B->>A: Yes, my words may help
  A->>D: The yes, with its words and the day
  W->>D: A line from our own page
  D->>D: Typed here? Does the yes still count?
  W->>D: Names, numbers and amounts are taken out
  P->>D: Reads it and sets the topic
  TR->>D: Only checked lines. It can open nothing else
  TR->>F: New model, and its exam result
```

| If | Then |
|---|---|
| The line came from WhatsApp, Instagram or Facebook | **The database refuses it.** Meta forbids it, also without names |
| The yes is taken back | The line is gone at once. The next model is made without it |

## 2.8 One sentence makes a flow

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The seller tells the helper what should happen under a post | The flow is on, with words the seller has read | S87, S88 | [58](../2-system/plans/messages/58-flow-map.md) | 11 |

```mermaid
sequenceDiagram
  participant S as Seller
  participant H as Helper
  participant A as App
  participant D as Database
  S->>H: When someone comments price on my new reel, send the cake link
  H->>H: Which post, which words, which item?
  H->>A: Change the draft
  A->>A: Rules: one message first, no follow, no allergy promise
  A->>D: Draft saved
  A->>S: The map, and what was understood
  S->>H: If they ask about eggless, say yes
  H->>A: One more way
  S->>A: Try it. Nothing is sent
  S->>A: Read and turn on
  A->>S: Every text that goes out alone
  S->>A: These words are right
  A->>D: Version 1, with name and time. This post now has this flow
```

| If | Then |
|---|---|
| Post or item is missing | One question, with pictures |
| The sentence is not understood | Nothing changes. Two examples are shown |
| Another flow has this post | Cannot be turned on. The other one is named |
| "Turn it on", typed or spoken | Opens the words. Only the tap counts |
| A shop helper made the flow | The owner gets a notice, reads the words and turns it on. The helper can only stop it |
| The seller changes a flow that is on | The old words keep going out until the new ones are read |

## 2.9 The buyer answers a flow

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| The buyer writes back after the automatic message | They have an answer, from the seller's words or from the seller | S21, S87 | [58](../2-system/plans/messages/58-flow-map.md) | 11 |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant W as Worker
  participant AI as Mark-3
  participant S as Seller
  B->>W: Eggless?
  W->>W: Danger? Has a person answered here?
  W->>AI: Which way? The talk is about this cake
  AI->>W: Eggless, sure
  W->>B: The seller's own approved answer
  B->>W: Can I come at 5?
  AI->>W: Anything else
  W->>S: An answer is ready, tap Send
  Note over B,W: Quiet for 4 hours and no order: one reminder, never at night
```

| If | Then |
|---|---|
| Mark-3 is not sure | The seller answers |
| No approved answer fits | Mark-3 writes, and the seller taps. AI words never go out alone ([decision 0012](../2-system/decisions/0012-flow-map.md), point 5) |
| An order, a message from the seller, or "stop" | No reminder |
