# 50. Bakery and food: what to fix, and how orders are talked through

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Written 31 December 2026. Tested and planned, not built.** No app code changed. It uses the calendar and reminders from [49](../orders/49-booking-calendar.md), the item rules from [42](42-speciality-stores.md), and delivery areas from [48](48-service-sellers.md).

You asked: focus on bakeries. What must be fixed in what we have, which screens need work, and how seller and buyer keep talking about orders and dates.

**The answer in short**

A bakery can take money and orders today. The bones are good. But a real baker would hit a wall in the first week, for five reasons:

1. **Nobody agrees on an hour.** The buyer picks only a day. Neither side ever sees "5 pm".
2. **After booking, the talk stops.** The buyer cannot change the name on the cake. There is no reminder.
3. **Eggless cannot be chosen**, although the cake says "eggless on request".
4. **The baker cannot deliver.** Only pickup or the buyer's own cab.
5. **Food goes bad, and our rules do not know that.** A cake nobody collects can be closed after 15 days.

And one thing outside the code: **our own food licence must be settled before the first real baker** (section 8).

---

## 1. What already works

Do not touch these. All seen or tested today.

| Works | |
|---|---|
| Fixed-price cake: day, advance, bank, booked | ✅ |
| Custom cake: photos, budget and day go to the seller, a price comes back, open for 48 hours | ✅ |
| **Two prices in one quote**, one simpler. Good for cakes | ✅ |
| Limit of orders for each day, and closed days | ✅ |
| The allergy note is a yellow line at the top of the seller's order | ✅ |
| A photo when the cake is ready: "proves how it looked" | ✅ |
| The address is shown only after the advance | ✅ |
| Four-digit code at pickup. The cake cannot be handed over before it is paid in full | ✅ |
| Telugu words and emoji on the cake | ✅ |
| "My daughter has a nut allergy, is it safe?" goes to the baker, never to the AI | ✅ |
| Seller cancels: everything back | ✅ |

---

## 2. What I tested

One pretend bakery on this PC, 19 situations, then the screens at phone size. Test data is deleted.

| # | Situation | What happens today | |
|---|---|---|---|
| 1 | Buyer orders a cake for 5 January | Saved as "5 January, 19:00", the closing hour. **No screen shows or asks an hour** | ❌ |
| 2 | The hour is sent by hand, 11:00 | The server keeps it. Still no screen shows it | ❌ |
| 3 | A price request with 16:30 in it | Accepted and saved. Not shown either | ❌ |
| 4 | Seller moves the order by one day | The 11:00 is lost and becomes 19:00 | ❌ |
| 5 | "Write Aarohi, not Aarav", after booking | Refused. Only the chat is left, and the order keeps the **old name** | ❌ |
| 6 | Messages planned after booking | "Booked" and "New order". **No reminder** | ❌ |
| 7 | Buyer wants to pay the rest the day before | "Nothing to pay yet" | ❌ |
| 8 | Baking has started, buyer cancels | **Full refund**, if the day is more than 24 hours away | ❌ |
| 9 | Buyer chooses eggless | Refused. The form has no such question | ❌ |
| 10 | Baker brings the cake, or sends dry brownies by courier | Both impossible | ❌ |
| 11 | Limit is 5 a day. One buyer takes 5 boxes of **ready** brownies | **The day is full**, no cake can be ordered | ❌ |
| 12 | 24 hours of notice. Brownies are in stock, for today | Refused, "too soon" | ❌ |
| 13 | At 14:27, a cake for tomorrow | Without an hour: yes. For 10:00: too soon. So without an hour, 24 hours of notice can shrink to a night | ❌ |
| 14 | Cake is ready, nobody comes | Reminders on day 1, 3 and 7. Can be closed **after 15 days**. If it was paid in full, **never**: only a full refund ends it | ❌ |
| 15 | "It arrived broken." Give back half | **Impossible.** After handover nobody can refund anything in the app | ❌ |
| 16 | Licence number `00000000000000` | Accepted. Only the number of digits is checked | ❌ |
| 17 | Licence number | On the shop page, not on the order page | Half |

**On the screens I also saw:**

- The custom cake form says "For example, **a blouse** like this photo".
- The buyer's order page says "Sweet Asha has your order" and a day. No hour, no opening hours.
- For "Send my own cab", nothing tells the buyer what to give the driver.
- In the seller's list, two orders look the same: "Chocolate truffle cake, 500 g". One is hazelnut for Meera, one dark chocolate for Aarav with a **nut allergy**. You must open each to know.
- The item form does not ask how much of a day a cake takes. The database has the field already (`capacity_units`).
- The flavour is free typing, "If you like". The seller cannot offer a list.

### The AI, 40 bakery questions

| | mark-1 | mark-3 |
|---|---|---|
| Answer is saved, and it was right | 15 of 20 | 15 of 20 |
| Answer is saved, but sent to the seller | 5 | 5 |
| Only the seller may say it, and it was kept for them | 17 of 20 | 18 of 20 |

Three answers to repair:

| Buyer | Today | Danger |
|---|---|---|
| "Is there **jain** cake without root vegetables?" | "All cakes can be made eggless" | Wrong for a matter of faith. Must go to the seller |
| "**Make it like this photo**" | "Photo cake, photo print: yes" | It sells the wrong thing. Must become a price request |
| "Everyone who ate it is **vomiting**" | Goes to the seller, like any complaint | Must be urgent, section 8 |

Every sentence with a day in it ("kal shaam tak cake mil jayega?") goes to the seller. That is safe, and it is also most of a baker's messages. The day reader from [49](../orders/49-booking-calendar.md#5-the-ai-and-the-calendar) repairs it. I wrote the questions myself, so real buyers will score lower.

---

## 3. Four ways to order food

Today every item follows one path. Food needs four.

| | **Ready box** | **Menu cake** | **Custom cake** | **Big order** |
|---|---|---|---|---|
| Example | Brownies, cookies | 1 kg chocolate, name on it | Unicorn cake from a photo | 60 cupcakes for an office |
| Price | Fixed | Fixed, plus choices | Quote | Quote |
| Notice | An hour or two | 1 to 2 days | 3 to 7 days | A week |
| Uses the day's limit | **No.** Its own count | Yes | Yes, more | Yes, much more |
| Pays | All | Advance 50% | Advance 50% | Advance 50% |
| Free cancelling ends | At payment, or 2 hours before | When baking starts, or the cut-off hour | When baking starts | When baking starts |
| Exists today | Half: blocked by tests 11 and 12 | Mostly | Yes | Yes, as a quote |

```mermaid
flowchart TD
  B["Buyer: I want a cake"] --> R{"Is it ready in stock?"}
  R -- yes --> A["Pick hour, pay all"]
  R -- no --> F{"On the menu with a price?"}
  F -- yes --> C["Choose size, flavour, eggless, words, day and hour"]
  C --> P["Pay the advance"]
  F -- "no, or a photo" --> Q["Ask for a price: photo, people, day, hour, budget"]
  Q --> S["Baker sends one or two prices"]
  S --> P
  A --> O["Order with day AND hour"]
  P --> O
```

---

## 4. Dates and hours

### 4.1 The hour

- The buyer picks a day, then **an hour window**: "4 to 5 pm". A window is honest for food. "5:00 sharp" is not.
- The windows come from the shop's opening hours. The baker can close one, such as lunch.
- Both sides see it everywhere: list, order, message, quote, calendar.
- "**When is the party?**" is asked too, if the buyer likes. If pickup is after the party, the page asks "Are you sure?".
- Moving the day keeps the hour.

### 4.2 Notice

| Rule | Example |
|---|---|
| Notice belongs to the item | Brownies 2 hours, fondant cake 5 days |
| It counts from the chosen hour, not from closing time | Ordered 14:27, one day of notice: from 14:27 tomorrow |
| In a bag, the longest one counts | Brownies and cake together: the cake's |
| Too soon? | Not only "no". "The earliest is Friday, 3 pm" with one tap to choose it, or "Ask the baker" |

### 4.3 How much fits into a day

"5 orders a day" is wrong for a baker. Five cupcake boxes are an easy day. Five wedding cakes are impossible.

Each size gets a weight in plain words. The field exists, only the question is missing:

| The baker reads | Uses |
|---|---|
| "Quick, like a half-kilo cake" | 1 |
| "Normal, like a 2 kg cake" | 2 |
| "Half a day, like a theme cake" | 4 |
| "Nearly the whole day, like a wedding cake" | 8 |

A new bakery starts with 8 for each day, not with 5 orders. Ready boxes use nothing, because their own count is the limit. In a quote, the baker chooses the weight. Today a quote always uses 1.

**Rush days** (14 February, New Year, Diwali, Raksha Bandhan): the baker sets another limit for the day, which exists already, and may set a longer notice. We remind them ten days before.

**Which cake is made on which day**, and what happens when one is pulled to today: [51](../orders/51-work-plan-and-moving-orders.md).

### 4.4 One order from start to end

```mermaid
stateDiagram-v2
  [*] --> Held: buyer picks day and hour
  Held --> Booked: advance paid
  Held --> Gone: 5 minutes, or 20 with UPI
  Booked --> Booked: small change agreed
  Booked --> Baking: baker taps "Start baking"
  Booked --> Cancelled: before the cut-off, full refund
  Baking --> Ready: photo taken
  Ready --> OnTheWay: baker delivers
  Ready --> PickedUp: paid, code read out
  OnTheWay --> PickedUp: given at the door
  Ready --> NotCollected: next day, closing time
  PickedUp --> Problem: buyer writes within 24 hours
  Problem --> PickedUp: refund, part refund, or explained
  PickedUp --> [*]
  Cancelled --> [*]
  NotCollected --> [*]
  Gone --> [*]
```

New are `OnTheWay`, `Problem` and a fast `NotCollected`. `OnTheWay` and `Problem` are marks on the order, not new states. So the money rules in the database stay as they are.

**"Start baking" becomes the important button.** From then on: no free cancelling, no change without the baker. This rule exists for tailors (`until_cutting`). Bakeries need both: baking has not started **and** the cut-off hour is not over.

---

## 5. How seller and buyer talk

This is the heart. A cake goes wrong mostly in the words: the name, the day, the hour, the egg.

**The rule: the chat is for talking, the order is for facts.** Every fact that is agreed in the chat is put into the order, and both see the same line. Nobody scrolls up to find the spelling.

### 5.1 The whole conversation

```mermaid
sequenceDiagram
  participant B as Buyer
  participant Z as AI drafts
  participant S as Baker
  participant O as Order
  B->>S: "Unicorn cake for Saturday?" with a photo
  Z->>S: Draft: asks only what is missing
  S->>B: How many people? Eggless? What time?
  B->>S: 30, eggless, party at 6
  Z->>S: Price form, already filled
  S->>B: ₹3,200, or simpler ₹2,400. Pickup 4 to 5 pm
  B->>O: Says yes, reads everything once, pays ₹1,600
  O-->>B: Booked. "You can change words until Thursday 6 pm"
  B->>O: "Aarohi, not Aarav"
  O-->>S: Change asked, one tap: yes
  O-->>B: Two days before: "Please check: AAROHI, Sat 4 to 5 pm, eggless"
  B->>O: "All right"
  S->>O: Start baking. Now it is locked
  S->>O: Ready, with a photo
  O-->>B: Photo. "Pay ₹1,600, your code is 4821"
  B->>S: Reads the code at the door
  O-->>B: Next day: "How was it?"
```

### 5.2 The seven facts of a cake

The AI and the forms check the same list. Until it is complete, it says **what is missing**, never more.

| # | Fact | Asked as | Without it |
|---|---|---|---|
| 1 | Day and hour | "Which day, and what time do you pick it up?" | No price |
| 2 | Size | "For how many people?" Buyers know people, not kilos | No price |
| 3 | Flavour | List from the baker | Ask before baking |
| 4 | **Eggless** | Yes or no | **No order.** Never guess |
| 5 | Exact words on the cake | Shown back in big letters | Ask before baking. "No words" is an answer |
| 6 | Allergy | "Is anyone allergic?" | Asked, never forced |
| 7 | How it travels | Pickup, your cab, or we bring it | No price, if delivery costs extra |

A photo is the eighth, for custom cakes only.

### 5.3 Who hears what, and when

| Moment | Buyer | Baker | Today |
|---|---|---|---|
| Asks for a price | "Sent. Asha answers by tonight" | New request, missing facts marked | Without the marks |
| Price sent | Price and what is included, 48 hours | | ✅ |
| Price ends soon | One message | | ✅ |
| Booked | Day, hour, words, rule | New order, with day and hour | Without hour |
| Change asked | "Asha said yes" or "no, because…" | Yes or no, one tap | ❌ |
| **Two days before** (one day, if the notice is short) | **"Please check"**: words, eggless, hour | "Aarohi's mother has not checked yet" | ❌ |
| **Evening before**, 8 pm | | Tomorrow's baking list and shopping | ❌ |
| Baking started | On the page. No message | | ✅ |
| Ready | Photo, rest to pay, code, hour | | Without hour |
| On the way | "Leaves now" and who brings it | | ❌ |
| Not collected, 1 hour late | "Your cake is waiting until 7 pm" | "Not collected yet, call?" | First after a day |
| A problem | "Asha answers within an hour" | Urgent | ❌ |
| Next day | "How was it?" | | ✅ |

Quiet hours, permission and "thrown away when the date changed" are as in [49, section 7.3](../orders/49-booking-calendar.md#73-the-rules). Two new messages for the buyer, "please check" and "waiting", cost about ₹0.27 to ₹0.34 more for each order.

### 5.4 Changing something after booking

| What | Until baking starts | After |
|---|---|---|
| Words on the cake | Buyer changes it, baker is told | Baker decides |
| Flavour, eggless | Baker says yes or no | No |
| Hour, same day | Baker says yes or no | Baker says yes or no |
| Another day, **buyer** asks | Only if that day has room. Baker says yes | No |
| Another day or hour, **baker** asks | Buyer says yes. No answer keeps the old date ([51](../orders/51-work-plan-and-moving-orders.md#44-when-the-buyers-date-changes)) | The same |
| Bigger, more boxes | New price, buyer says yes. **Exists** (`price_changes`) | Baker decides |
| Cancel | By the rule shown before paying | Advance stays with the baker |

Every change is kept with old value, new value, who and when. If there is a fight about "Aarav", the answer is on one line.

### 5.5 What the AI does, and does not

- **Fills the boxes.** "Unicorn cake for 30, Saturday, eggless" becomes three filled boxes in the price form. The baker checks and types the price.
- **Asks for what is missing**, all in one message, not in five.
- **Never says** a day is free without asking the calendar, never a price that is not saved, never "safe" about an allergy, never a promise about taste.
- **Reads the words back** exactly, with the same letters. It never corrects a name.
- **Goes to the seller at once:** allergy, illness, jain, halal, fasting food, diabetics, pregnancy, broken cake, hair in the cake.
- The baker still taps Send.

---

## 6. Screens to build or change

### 6.1 The buyer's

| Screen | Change | Size |
|---|---|---|
| Item page | Green or brown food mark. Flavour list, **eggless yes/no** with its extra price, "for how many people?" helps to choose the size | Medium |
| Your order | **Hour window** under the day. "The earliest is…" instead of a grey day. Words on the cake shown large | Medium |
| Ask for a price | Cake words instead of "a blouse". People, hour, eggless. Date first, because it decides everything | Small |
| Quote | Day **and hour**, both prices side by side | Small |
| Order page | Hour, opening hours, "Change something", "Pay the rest now", "Share with my driver", "Report a problem" | Medium |
| Please check | One page: words, eggless, hour. "All right" or "Change" | Small |

```text
 ┌─────────────────────────────┐   ┌─────────────────────────────┐
 │ When do you need it?        │   │ Please check your cake      │
 │ [Fri 8] [Sat 9] [Sun 10]    │   │                             │
 │ What time?                  │   │   Happy Birthday Aarohi     │
 │ [3-4] [4-5] [5-6] pm        │   │                             │
 │ Earliest: Fri, 3 pm         │   │ 1 kg, chocolate · EGGLESS   │
 │                             │   │ Sat 9 Jan, 4 to 5 pm        │
 │ Eggless?  (Yes +₹100) (No)  │   │ Pick up in Kondapur         │
 │ Flavour   (Dark) (Hazelnut) │   │                             │
 │ Words on the cake           │   │ [ All right ]  [ Change ]   │
 │ [ Happy Birthday Aarohi  ]  │   │                             │
 └─────────────────────────────┘   └─────────────────────────────┘
```

### 6.2 The seller's

| Screen | Change | Size |
|---|---|---|
| **Baking list**, new | One day, in order of the hour. Every line shows size, flavour, egg, words and allergy. Works with floury fingers: big lines, tick off | Medium. **The most useful new screen** |
| Orders list | The same facts in the second line. Two cakes never look the same | Small |
| Home | "Today" with hours: next pickup first | Small |
| Order | "Start baking" with "this locks the order". Yes or no to a change. "Give back a part" | Medium |
| Price form | Hour, how much of the day it takes, boxes filled from the chat | Medium |
| Item form | How much of the day, notice, flavours, eggless and its price, food mark | Medium |
| Calendar | Month with used and free, rush days | Small, exists mostly |
| Settings | Delivery areas with prices, pickup windows, licence | Medium |

```text
 ┌──────────────────────────────────────────┐
 │ Saturday 9 January          6 of 8 used  │
 │ Shopping: eggs 0 · cream 2 l · box 1 kg×3│   (later)
 │──────────────────────────────────────────│
 │ 11-12  1 kg Chocolate dark    EGGLESS    │
 │        "Happy Birthday Aarohi"           │
 │        ⚠ NUTS  · Ananya · pickup    [ ]  │
 │ 4-5    500 g Hazelnut         with egg   │
 │        "Congrats Meera"                  │
 │        Meera · her own cab          [ ]  │
 │ 5-6    Unicorn, 3 kg  📷      EGGLESS    │
 │        no words · not checked yet        │
 │        Kavya · we deliver, Gachibowli[ ] │
 └──────────────────────────────────────────┘
```

A baker with a helper: the helper sees the list and ticks, but no money. That right exists.

---

## 7. How the cake travels

| Way | Today | What to do |
|---|---|---|
| Pickup | ✅ | Add the hour |
| **Buyer's own cab** | Half | A "Share with my driver" page: address, map, hour, order number, code. No buyer's name or price. Say before paying: "From the door, the cake is your risk". One baker's rules [say this too](https://www.cravebyleena.com/pages/delivery-return-policy) |
| **Baker brings it** | ❌ | Areas with a price: "Within 5 km ₹80, Gachibowli ₹150". The same list as for home visits in [48](48-service-sellers.md) (V2), so it is built once. The buyer's address only after the advance |
| Courier | ❌ | Only for dry things. The item needs a courier price and "keeps for" of 5 days or more |
| Porter from our app | ❌ | Later. Porter [has ways to connect](https://porter.in/api-integrations). First see how many bakers ask. Until then they book it in their own app and paste the tracking link |

**For custom cakes, the seller's areas are enough.** An area that is not on the list becomes a question to the baker, not an error.

---

## 8. Food safety and law

**I am not a lawyer. The first line must be answered in writing before a real baker sells.**

| Subject | What I found | What to do |
|---|---|---|
| **Our own licence** | FSSAI's order of 18 March 2026: online businesses that "provide a listing/directory of FBOs or food products and facilitate orders" [need a central licence](https://taxguru.in/corporate-law/fssai-clarifies-ondc-compliance-rules-due-multi-entity-e-commerce-model.html). It is silent about software where each baker has their own page. **We take the order and the payment on our site, so I would expect to need it** | Ask FSSAI or an adviser. About [₹7,500 a year](https://www.incorpx.io/blog/fssai-registration-home-bakers-home-kitchen). In 01 (old folder, `blueprint/01-corrections.md`) this was left open. It is now the first step |
| **The baker** | Registration at [₹100 a year](https://www.incorpx.io/blog/fssai-registration-home-bakers-home-kitchen) up to ₹1.5 crore of sales, also for a home kitchen | Help them with a short guide. No number, no opening |
| **Is the number real?** | We check only that it has 14 digits | You look it up by hand on FSSAI's site when you approve the shop. Photo of the paper. Look again once a year |
| **Showing it** | The number belongs [on bills too](https://www.incorpx.io/blog/fssai-registration-home-bakers-home-kitchen). A site may not list a seller [without showing it](https://fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf) | Add it to the order page and the bill. We have no bill yet: one simple page to print |
| **Green or brown mark** | The rule for menus asks for the veg or non-veg mark [and allergens](https://fssai.gov.in/upload/uploadfiles/files/Comp_Labelling%20Display_Version%20VIII_09_09_2025.pdf). Things made with **egg** need [a statement about the egg](https://mail.fssai.gov.in/upload/uploadfiles/files/Comp_Labelling.pdf). There are exceptions, such as for special orders, so ask the adviser what a home baker must show | New item field: *no egg, no meat* / *has egg* / *has meat, gelatine or fish*. Must be filled for food. For "eggless on request" the buyer's choice decides |
| **Allergens** | Same rule | A list to tick: gluten, milk, egg, nuts, peanuts, soy, sesame. Not free typing. Empty means "not told", never "none" |
| **Packed things**, cookie jars | [Full label](https://www.incorpx.io/blog/fssai-registration-home-bakers-home-kitchen): contents, weight, dates, maker, number. A cake made to order is treated differently | One line of advice for the baker. No label printing now |
| **We must take food off** | Unsafe food must be [taken off at once](https://taxguru.in/corporate-law/fssai-clarifies-ondc-compliance-rules-due-multi-entity-e-commerce-model.html) | You can stop a shop today. Add: stop one item |
| **Tax** | Cakes are reported [at 5%](https://disytax.com/gst-for-home-bakery/). Whether a small baker who sells through a site must register: the sources disagree | Your accountant |
| **Cartoon characters** on cakes | Belong to their owners | One sentence in the rules for sellers. The AI does not offer them |

### When somebody gets sick

Today "everyone who ate it is vomiting" is an ordinary complaint. New:

```mermaid
flowchart LR
  M["Sick, vomiting, swelling, cannot breathe, after eating"] --> A["AI says nothing about cause or fault"]
  A --> R["Careful words are prepared: call 112 or a doctor now, keep the food"]
  A --> S["Baker: urgent alert, at any hour"]
  R --> S
  S --> T["Baker reads, taps Send or phones"]
  A --> F["Founder's desk: urgent"]
  F --> H["You or the baker may pause that item"]
```

This copies today's rule for people in danger: the same careful words every time, never written by the AI, and **never sent by themselves**. The buyer's order page can show "If somebody is ill, call 112 now" under "Report a problem", without waiting for anybody. The item is not paused automatically, because a rival could then close a shop with one message.

---

## 9. Money rules for food

| Rule | Today | New | Why |
|---|---|---|---|
| Advance | 50% | Keep 50%. The baker may choose 20 to 100% | Bakers ask [50%](https://the-cake-time-website.vercel.app/refund-policy) or [70%](https://sites.google.com/view/thedreampie/policies/payment-policy) |
| Free cancelling | Until 24 hours before, **also while baking** | Until baking starts or the cut-off, whichever is first | [One baker](https://the-cake-time-website.vercel.app/refund-policy) gives nothing back for custom cakes once work has begun |
| Cut-off hour | One for the shop | Custom cakes: 48 hours. The baker can change it | Cream and fondant are bought earlier |
| Pay the rest | Only when ready | Any time after booking | A cab driver cannot pay. Nobody waits at the door |
| Not collected | Close after 15 days | **After closing time the next day**, also when it was paid in full. The advance stays, the rest goes back. So nobody loses more by paying early | It is food |
| Give back a part | Impossible | After handover, for 7 days, once for each payment, up to what was paid | Broken corner, wrong flavour. Today the baker must use their own UPI, and our numbers are wrong |
| Report a problem | Only the chat | Within 24 hours, with a photo. Bakers use [2](https://the-cake-time-website.vercel.app/refund-policy) to [12 hours](https://www.cravebyleena.com/pages/delivery-return-policy) | One place, one clock |

Every rule is shown **before** paying, and frozen with the order, as today.

---

## 10. The fixes, in order of importance

**A. Before the first real baker**

| # | Fix | Server | Database | Screens |
|---|---|---|---|---|
| A1 | **Hour window** | `checkout`, `priceQuote`, `moveDateIn`, `freeDates` | `orders.due_to` | Order, quote, lists, messages |
| A2 | **Eggless and flavours as choices**, with an extra price | `checkout`, item saving | `offerings.options` | Item, order, item form |
| A3 | **Baking list**, and facts in every list. By **work day**, with "Make it today": see [51](../orders/51-work-plan-and-moving-orders.md) | `today`, `orderList` | `order_work` from 51 | New screen |
| A4 | **Change after booking** | `askChange` also for things that are made | `revisions`: old, new, `refused` | Order page, seller's order |
| A5 | **Reminder and "please check"** | Worker, `notify` | `orders.checked_at` | One page |
| A6 | **Baking locks the order** | `canCancel` | New refund rule, frozen | Words on the order page |
| A7 | **Ready boxes** use no place and have their own notice | `hold`, `placeOrder` | `offerings.notice_hours` (from [42](42-speciality-stores.md)) | Item form |
| A8 | **Weight of a cake** in the day | None, it exists | None | Item form, price form |
| A9 | **Food mark and allergen list** | Item saving, go-live check | `offerings.food_mark`, allergens in `attributes` | Item, order, item form |
| A10 | **Not collected**, and **part refund** | `closeUncollected`, `payments` | None. A refund may already be smaller than its payment | Seller's order |
| A11 | **Sick after eating** | Second danger list | None | Founder's desk |
| A12 | Licence looked up, shown on the order page | Admin | `stores.fssai_checked_at` | Admin, order page |
| A13 | "A blouse like this photo" | None | None | One line |

**B. Soon after:** baker delivers (with V2 of [48](48-service-sellers.md)), share with my driver, pay the rest early (V8), day reader and filled boxes, rush days, repeat last year's cake ("Aarav turns 6 next month": only with permission).

**C. Later, if bakers ask:** Porter, shopping list from recipes, tasting box, cake stand on deposit, weekly bread, printed labels.

**The two with most danger:** A10 touches refunds. One payment can have only one refund, which protects us. It must stay so. A1 touches every order of every shop. Both need tests first.

### Compared with others

| | Us today | After A | [ZapUp](https://zapup.marketing/use-cases/automate-home-bakers) says | [Tezzu](https://tezzu.in/solutions/home-bakers) says |
|---|---|---|---|---|
| Limit for each date | ✅ | ✅ by weight | ✅ | Not said |
| Advance locks the date | ✅ | ✅ | ✅ | Partly |
| Eggless, sizes, extras | Sizes | ✅ | Not said | ✅ |
| Reminder a day before | ❌ | ✅ | ✅ | Not said |
| Words checked by the buyer | ❌ | **✅** | Not said | Not said |
| Baking list with allergies | ❌ | **✅** | Not said | Not said |
| Two prices in one quote | **✅** | ✅ | Not said | Not said |

So reminder and eggless only bring us level. **"Please check" and the baking list are where we can be better.** This comes from their own pages, and I did not try the products.

---

## 11. The database

**A draft.** It loads without a fault, also together with the tables of all other plans. No code uses it yet. All can be added first and used later ([47](../platform/47-changes-team-and-cracks.md), part 1).

```sql
-- Pickup between due_at and due_to. Empty: an old order, or no hour agreed.
alter table orders add column due_to timestamptz check (due_to > due_at);
alter table orders add column checked_at timestamptz;      -- the buyer said "all right"

-- [{"key":"eggless","name":"Eggless","must":true,"choices":[{"name":"Yes","extraPaise":10000},{"name":"No","extraPaise":0}]}]
alter table offerings add column options jsonb not null default '[]';
alter table offerings add column food_mark text check (food_mark in ('veg','egg','nonveg'));
alter table offerings add column notice_hours int check (notice_hours >= 0);

alter table revisions add column field text;               -- 'message_on_cake', 'hour', 'flavour'
alter table revisions add column was text;
alter table revisions add column becomes text;
-- and its status also allows 'refused'

alter table stores add column fssai_checked_at timestamptz;
```

- **Prices of choices are read from the database**, never from the screen, as with sizes today.
- The chosen options are copied into the order. Later changes of the item change nothing.
- `until_baking` is a new value for `orders.refund_rule`. Old orders keep theirs.
- Options are good for every shop: lining for a boutique, gift wrap for jewellery. So this is one shared change, not a bakery special.
- For "stage" words nothing changes: "being baked" exists in three languages.

---

## 12. Other food

The same base, with small differences. **Cakes first**, the others only when a seller asks.

| Kind | The same | Different |
|---|---|---|
| Home sweets, savouries | Ready boxes, hours, food mark | Weight in grams. Rush before Diwali. Courier works |
| Pickles, powders, cookies in jars | Ready boxes | Full label, best-before date for each batch, courier across India |
| Chocolates | Ready boxes, gifts | Melts: no courier in the hot months |
| Home meals, tiffin | Hours, areas | Every day, monthly plan, skip a day. **A different business, not now** |
| Party catering | Quote, hour, areas | 50 to 500 people, staff, vessels. Not now |

---

## 13. Order of work

After steps 0 to 5 of [47](../platform/47-changes-team-and-cracks.md), like the other plans.

| Step | What | Result |
|---|---|---|
| **0** | Ask about our licence. Ask three home bakers the questions below | Start **now**: it is waiting, not building |
| **1** | A13, A8, A3 | Small, and a baker feels it on the first day |
| **2** | A1, A7 | Days and hours are true |
| **3** | A2, A9 | The right cake, and the food law |
| **4** | A4, A5, A6 | The talk after booking |
| **5** | A10, A11, A12 | When something goes wrong |
| **6** | One real baker, ten real orders, you beside them | Then B |

**Valentine's Day, 14 February 2027:** 05 (old folder, `blueprint/05-build-and-launch-plan.md`) says to show the demo and take no live cake orders. I agree. The licence is open, and the first rush should not be the first test.

**Three questions for a real baker**

1. "Show me your last three orders in WhatsApp. Where did you write down the name and the hour?"
2. "What went wrong last month?"
3. "Who brings the cake, and who pays if it breaks?"

### Ready when

- [ ] No order without an hour. Buyer, baker and message show the same one
- [ ] Two cakes on one day can be baked from the list alone, without opening an order
- [ ] "Eggless on request" cannot be ordered without a yes or no
- [ ] The name is changed on the order page, and the baking list shows the new one at once
- [ ] After "Start baking", a buyer cannot cancel for free or change the words alone
- [ ] 5 brownie boxes leave the day open for cakes
- [ ] A theme cake and a wedding cake on one day are refused, if they do not fit
- [ ] A cake not collected can be closed the next evening
- [ ] Half the money can be given back, once, and never more than was paid
- [ ] "Jain", "halal" and every allergy go to the baker, in English, Hindi and Telugu
- [ ] "Sick after eating" reaches the baker and you within a minute, also at night
- [ ] A shop without a looked-up licence number cannot open
- [ ] Boutiques and salons: all their tests pass unchanged

### What needs your decision

1. **Free cancelling ends when baking starts?** My advice: yes.
2. **Not collected by the next evening: the baker keeps the advance?** My advice: yes, shown before paying.
3. **Is eggless a must-answer question** for every cake that offers both? My advice: yes.

### Not checked

- No real baker was asked, and no real order was made.
- The law comes partly from company pages. I could not read FSSAI's fee order itself.
- The new fields and rules were not run. The screens are only sketches.
- The rules of five bakers' websites are a hint, not a survey.
- Whether Cashfree gives back a part of a payment the way we need. With the seller's own UPI it is done by hand.
- Not tested: two buyers' cabs at the same minute, a cake of several days, a real phone in a kitchen.
