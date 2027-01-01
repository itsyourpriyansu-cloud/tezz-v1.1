# Maps

**45 sequences, sorted by thing.** Each map has the same form: when it starts and ends, which screens, the steps in order, and what happens if something goes wrong.

## How they hang together

```mermaid
flowchart LR
  O["1 Opening<br/>a shop"] --> T["2 Talking"]
  T --> B["3 Buying"]
  T --> V["5 Booking<br/>a visit"]
  B --> M["4 Making and<br/>handing over"]
  M --> X["6 Something<br/>goes wrong"]
  V --> X
  H["7 Helper"] -.-> M
  H -.-> T
  R["8 Running<br/>the system"] -.-> O
```

### 1. Opening a shop

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [1.1](1-opening.md#11-open-a-shop) | Open a shop | A seller types their phone number | built before, new look in steps 8 and 12 |
| [1.2](1-opening.md#12-a-food-shop-shows-its-licence) | A food shop shows its licence | The kind of shop is food | 10 |
| [1.3](1-opening.md#13-add-an-item) | Add an item | Seller taps New item | 8 |
| [1.4](1-opening.md#14-bring-many-items-from-excel) | Bring many items from Excel | Seller downloads their own file | 8, built |
| [1.5](1-opening.md#15-connect-instagram-or-whatsapp) | Connect Instagram or WhatsApp | Seller taps Connect | 12 with real Meta |
| [1.6](1-opening.md#16-use-an-own-domain) | Use an own domain | The seller types their domain | 8 |
| [1.7](1-opening.md#17-change-the-name-in-the-link) | Change the name in the link | The seller types a new name | 8 |

### 2. Talking with buyers

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [2.1](2-talking.md#21-a-message-gets-an-answer) | A message gets an answer | A buyer writes | 1, 6, and the new look |
| [2.2](2-talking.md#22-who-may-answer) | Who may answer | A new message is saved | 1 and 11 |
| [2.3](2-talking.md#23-somebody-comments-on-a-post) | Somebody comments on a post | A comment asks for the price | 11 |
| [2.4](2-talking.md#24-somebody-may-be-in-danger) | Somebody may be in danger | Words or the AI see danger | 1 |
| [2.5](2-talking.md#25-a-message-is-fetched-and-kept) | A message is fetched and kept | Somebody writes on WhatsApp, Instagram or Facebook | Fetching built before. Talk store in 12 |
| [2.6](2-talking.md#26-bring-old-chats) | Bring old chats | The seller ticks it while connecting | 12 |
| [2.7](2-talking.md#27-a-sentence-may-train-the-ai) | A sentence may train the AI | A buyer on our own page, or a seller, ticked "may help the assistant learn" | After 12 |
| [2.8](2-talking.md#28-one-sentence-makes-a-flow) | One sentence makes a flow | The seller tells the helper what should happen under a post | 11 |
| [2.9](2-talking.md#29-the-buyer-answers-a-flow) | The buyer answers a flow | The buyer writes back after the automatic message | 11 |

### 3. Buying

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [3.1](3-buying.md#31-choose-and-pay) | Choose and pay | A buyer opens an item | 8 and 9 |
| [3.2](3-buying.md#32-ask-for-a-price) | Ask for a price | A buyer wants something that is not on the page | 8 |
| [3.3](3-buying.md#33-an-offer-or-a-code) | An offer or a code | The seller turns an offer on | 11 |
| [3.4](3-buying.md#34-save-an-item-and-sign-in) | Save an item, and sign in | A buyer taps the heart | built |
| [3.5](3-buying.md#35-delete-my-data) | Delete my data | A buyer opens "Your data" | built |

### 4. Making and handing over

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [4.1](4-making.md#41-from-payment-to-the-work-list) | From payment to the work list | The advance is paid | 9 |
| [4.2](4-making.md#42-make-it-today) | Make it today | The seller taps "Make it today" or tells the helper | 9 |
| [4.3](4-making.md#43-ask-for-another-date) | Ask for another date | The seller cannot make the promised day | 9 |
| [4.4](4-making.md#44-please-check-your-order) | Please check your order | Two days before, or one if the notice is short | 9 |
| [4.5](4-making.md#45-ready-and-handed-over) | Ready, and handed over | The seller taps "Mark it ready" | 9 |
| [4.6](4-making.md#46-courier-or-the-shop-brings-it) | Courier, or the shop brings it | The order does not get collected by the buyer | 8, bringing it in 13 |
| [4.7](4-making.md#47-a-driver-collects-it) | A driver collects it | The buyer taps "Send it to my driver" | built |

### 5. Booking a visit

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [5.1](5-booking.md#51-book-a-time) | Book a time | A buyer picks a free time | 13 |
| [5.2](5-booking.md#52-move-or-cancel-a-visit) | Move or cancel a visit | Buyer or seller wants a change | 13 |
| [5.3](5-booking.md#53-reminders) | Reminders | A visit or pick-up comes near | 9 for pick-ups, 13 for visits |
| [5.4](5-booking.md#54-a-visit-at-the-buyers-place) | A visit at the buyer's place | The seller travels | 13 |
| [5.5](5-booking.md#55-google-calendar-only-a-copy) | Google Calendar, only a copy | A seller connects Google | 13 |

### 6. When something goes wrong

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [6.1](6-trouble.md#61-somebody-cancels) | Somebody cancels | Buyer or seller taps Cancel | 9 |
| [6.2](6-trouble.md#62-nobody-came) | Nobody came | Food: after closing time of the next day. Visits: 30 minutes after the start | 10, visits in 13 |
| [6.3](6-trouble.md#63-something-is-wrong) | Something is wrong | A buyer taps "Something is wrong" | 10 |
| [6.4](6-trouble.md#64-somebody-is-ill-or-in-danger) | Somebody is ill, or in danger | A message about illness after eating, or the button on the buyer's page | 1 and 10 |
| [6.5](6-trouble.md#65-meta-or-the-bank-is-down) | Meta or the bank is down | Three failures in a row | 3 |

### 7. The seller's helper

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [7.1](7-helper.md#71-ask-the-helper) | Ask the helper | The seller types or speaks | built before. Several jobs at once in 11 |
| [7.2](7-helper.md#72-add-to-your-own-list) | Add to your own list | "Remind me to buy ribbon tomorrow at 11" | 9 |

### 8. Running the system

| Map | Sequence | Starts when | Step |
|---|---|---|---|
| [8.1](8-running.md#81-a-new-version-goes-live) | A new version goes live | A change is joined into main | 0 |
| [8.2](8-running.md#82-change-the-live-database) | Change the live database | A file with the next number is in the release | 4 |
| [8.3](8-running.md#83-an-alarm-reaches-you) | An alarm reaches you | Something is over its limit | 3 |
| [8.4](8-running.md#84-a-copy-and-bringing-it-back) | A copy, and bringing it back | Every few minutes, and every night | 4 |
| [8.5](8-running.md#85-a-new-ai-model) | A new AI model | A new file passed the exam | 7 |

### 9. The life of each thing

[Every state](9-life-of-each-thing.md) of an order, a reply, a message, a visit, money back, a question and a release.

## How to read a map

- An arrow is one step, from top to bottom.
- **Worker** is the program that does the work nobody waits for.
- **Founder** is you.
- "Built before" means the old app has it, and it is carried over in step 0.
- These maps show what we plan. Most of it is **not built yet**.

## How to add one

Same form, next free number, one line in the table above. A number is never used again.
