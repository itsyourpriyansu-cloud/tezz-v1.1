# 15. Notices on top

Written 1 January 2027, from your picture. Designed, with a working try-out: [movement](movement/index.html), how to open it stands in [file 14](14-movement.md). **Not in the app yet.** Springs and times are in file 14 too.

## 1. What it is

A card that comes down from the top edge, wherever you are in the app. It says one thing, and lets you do that thing at once.

| | |
|---|---|
| **One piece of news** | One card. Its small round ✕ sways once like a bell, so you see that it can be closed |
| **More at the same time** | A stack. One card in front, at most two peeking out below, and the number beside the dots |
| **You do nothing** | It goes by itself, into the bell. Nothing is lost |
| **Danger** | Alone, red, and it stays until somebody acts |

## 2. Your picture, in our look

| In your picture | In ours |
|---|---|
| Light grey card, thick white rim | The same: paper `#F8F7F6` to `#F1F0EE`, rim 6, corner 30. No blur, so it is light for cheap phones |
| Grey sign on the left | 40 wide, in the colour of its kind. For money and good news a 3D picture |
| Small grey line, "New Task • 3m ago" | The same. The first words have the colour of the kind |
| Large bold title | 18 / 24, weight 600. At most two lines |
| White button with a bell | Our white button, "Remind me later" |
| Glossy green button | Our glass in a groove. **Green when it finishes something, blue when it opens something** |
| Two round grey buttons half outside | The same, `#7A7671` with a white ring. Seen 28, can be tapped 44 |
| Two cards behind, each narrower | The same: each 7% narrower and 12 lower. Their words are hidden |

### Sizes

| | Phone | Tablet | Laptop |
|---|---|---|---|
| Width | Screen minus 20 | 400 | 400 |
| Place | 18 under the safe edge on top | Middle, 12 under the bar | Middle, 12 under the bar |
| Height with one line of title | 138 | 138 | 138 |
| Opened list | Whole width, scrolls | 400 wide | 400 wide |
| Buttons | 44 high, words 14 | the same | the same |

On 320 the two buttons may go under each other when the words are long. On 360 your example fits side by side.

### Kinds

| Kind | Colour of sign and small line | For | Stays | Spring |
|---|---|---|---|---|
| **Needs you** | Dark yellow `#6B4E00` | A reply, a price, a task | 8 s | Bouncy |
| **Money** | Green `#17653A`, 3D coin | Paid | 6 s | Bouncy |
| **For the buyer, from the buyer** | Pink `#9C1F7D`, 3D picture | Ready, on its way | 8 s | Bouncy |
| **Good to know** | Blue `#0A5296` | A yes, a moved visit | 6 s | Bouncy |
| **Trouble** | Red `#A81E2B` | Connection ended, something is wrong | 12 s, and a line stays on Today | Bouncy |
| **Danger** | Red rim, pale red ground | Somebody may be ill | Until somebody acts | Calm, no bounce |

Every kind has a sign and a word. Colour is never the only sign. Words on the card have a contrast of 5.9 or more, white words on the buttons 4.6 or more. 4.5 is needed.

**3D pictures:** only on the card in front. In the opened list they turn into flat signs, so there are never more than 3 on a screen ([file 2](2-colour-pictures-movement.md#5-the-47-pictures)).

## 3. Who sees what

**Put away** always means: it waits in the bell. **Opened** always means: it is done and gone.

### The seller

| What happened | Title | Small line | Sign | Buttons | Stays | Leads to | After |
|---|---|---|---|---|---|---|---|
| New message, no answer yet | "Riya wrote" and her first words | New message | chat | Mark as done, **Open** | 8 s | Chat | Goes when answered |
| A reply is ready | "Riya asks for Saturday, 4 PM" | A reply is ready | chat | Mark as done, **Read and send** | 8 s | Chat, with the reply | Goes when sent |
| Only you can answer | "Kiran asks about nuts" | Only you know this | chat | Mark as done, **Answer** | 8 s | Chat | Goes when answered |
| Order booked and paid | "Fatima paid ₹800" | New order, Sunday | 3D coin | Mark as done, **See the order** | 6 s | Order | Gone |
| The rest is paid | "Fatima paid the rest, ₹800" | Paid in full | 3D coin | Mark as done, **See the order** | 6 s | Order | Gone |
| A task is due | "Pack the name hamper" | To do | package | Remind me later, **Mark as done** | 8 s | Order | Undo for 10 s |
| Buyer said yes to a new date | "Pooja said yes to Sunday" | New date | calendar | Mark as done, **See Sunday** | 6 s | Calendar | Gone |
| Buyer said no | "Pooja keeps Saturday" | New date | calendar | Mark as done, **See Saturday** | 8 s | Order | Gone |
| A visit was moved | "Meera moved to Friday, 11 AM" | Visit | calendar | Mark as done, **See Friday** | 6 s | Calendar | Gone |
| Something is wrong with an order | "Kiran: the name is wrong" | Something is wrong | warning | Mark as done, **Open** | 12 s | Order | Stays on Today |
| **Somebody is ill** | The buyer's own words | Somebody may be ill | warning | Call Kiran, **Open the chat** | Until you act | Chat, careful words are ready | Stays first in the inbox |
| Not collected | "Nobody came for Riya's cake" | You decide | clock | Mark as done, **Decide** | 12 s | Order | Stays on Today |
| A connection ended | "Instagram is not connected" | Connection ended | warning | Mark as done, **Connect again** | 12 s | Channels | A red line on Today |
| The food licence ends soon | "Your licence ends on 20 January" | Two weeks left | receipt | Mark as done, **Add the new one** | 12 s | Licence | Again after one week |
| Money back is stuck | "₹800 for Kiran is waiting" | Too little balance | warning | Mark as done, **See why** | 12 s | Order | Stays on Today |
| A new version | "A new version is ready" | TheZeroApp | arrow | Later, **Load it** | 8 s | Loads again | Gone |

**Owner and helper:** a helper of the shop sees no amounts and nothing about money going back, licence or connections. Instead of "Fatima paid ₹800" it says "Fatima's order is booked". The server decides this, not the page.

**"Mark as done" is on every notice** of the seller and of the founder (your decision, 1 January 2027). It says "I have dealt with this". **It never sends, pays, cancels or hands over anything, and no buyer is told.** Undo for 10 seconds.

| Notice | What "Mark as done" does |
|---|---|
| A task | The task is done, and ticked on the work list |
| A message, a ready reply, only you can answer | The chat no longer needs you. The ready reply is **not** sent. A new message from the same person brings it back |
| Paid, a yes or no, a moved visit | Read. Gone from the bell |
| Something is wrong, not collected, money back is stuck, connection, licence | The notice is gone. **The line on Today stays until the thing itself is solved** |
| Danger | No such button. Only "Call" and "Open the chat". It ends when a person has answered |
| A new version | Only "Later" and "Load it" |

"Later" is no longer a button of its own, because ✕ does the same: it waits in the bell. "In 1 hour" stands behind •••.

**On a buyer's page there is none.** "Mark as done" beside "Your cake is ready" could look like "I have collected it". A buyer taps ✕.

### The buyer

Only while the buyer has our page open. Otherwise the message goes the way it always does, by WhatsApp or Instagram.

| What happened | Title | Small line | Buttons | Stays | Leads to |
|---|---|---|---|---|---|
| The price is there | "Your cake would cost ₹1,600" | Shop's name | **Look at it** | 8 s | Price |
| A new date is asked | "Can it be Sunday?" | Shop's name | **Answer** | 12 s | Yes and No, both look the same |
| Look at the drawing | "Is this right?" | Shop's name | **Look at it** | 12 s | Drawing |
| Ready | "Your cake is ready" | Shop's name | The way, **Show my code** | 8 s | Code |
| On its way | "Your cake is on its way" | Shop's name | **See where** | 8 s | Order |
| Money on its way back | "₹800 is on its way to you" | How long the bank needs | **See it** | 8 s, calm | Order |
| The shop wrote | The first words | Shop's name | **Open** | 8 s | Chat |

No advertising, no "come back", no offers. A buyer sees only news about their own order.

### Your desk, the founder

| What happened | Title | Buttons | Stays | Leads to |
|---|---|---|---|---|
| Danger in a shop, nobody reacted | "Nobody answered Kiran for 10 minutes" | Call the shop, **Open** | Until you act | A2 |
| An alarm | "The server is slow" | Mark as done, **See the guide** | 12 s | A10 |
| A shop wants to open | "Asha's Bakery wants to open" | Mark as done, **Look at it** | 8 s | A3 |
| Money back is stuck after 5 tries | "₹800 is stuck, Asha's Bakery" | Mark as done, **Open** | 12 s | A2 |
| A code is locked | "Five wrong codes, order 1042" | Mark as done, **Open** | 12 s | A4 |

## 4. How it behaves

```mermaid
stateDiagram-v2
  [*] --> Waiting: news arrives
  Waiting --> One: nothing is in the way
  Waiting --> Bell: too many in one minute
  One --> Many: a second one comes
  Many --> One: only one is left
  One --> More: pulled down or dots
  More --> One: pushed up or dots
  Many --> List: pulled down or dots
  List --> Many: Close, Escape or tap beside it
  One --> Away: swiped, closed or Escape
  Many --> Away: up takes all, side takes the first
  List --> Away: swiped or Put all away
  One --> Bell: time is over
  Many --> Bell: time is over
  Away --> Bell
  One --> Done: a button was tapped
  List --> Done: a button was tapped
  Done --> One: Undo within 10 seconds
  Done --> [*]
  Bell --> Done: opened from the bell
  Bell --> Waiting: reminded later
```

**Danger has its own short life:** comes in, stays, and ends only with "Open the chat" or "Call". It cannot be swiped, has no ✕, and everything else waits underneath.

### The rules

1. **One at a time.** When two or more are there, they become a stack. The stack stays 10 seconds, then all go into the bell together.
2. **The most important is in front:** danger, trouble, needs you, money and buyer, good to know. Inside one kind, the newest.
3. **Same person, same kind: one card.** "3 times: Riya wrote". Not three cards.
4. **Nothing changes places under your finger.** While a finger or mouse is on the card, new ones go behind it. And for 0.35 seconds after a new card comes to the front, its buttons do nothing, so a fast second tap never hits the wrong person.
5. **The clock stops** while a finger, the mouse or the keyboard is on it, while the list is open, and while the page is not on the screen.
6. **It waits while you type.** It comes 4 seconds after the last key. Only danger comes at once. It never takes the keyboard away from you: tested.
7. **It waits behind** a question in the middle, a page from below, and **every step of paying**. So nothing covers a button that moves money.
8. **If danger has to wait longer than 20 seconds** behind a question, one red line appears inside that question: "Somebody may be ill. Open".
9. **At most 3 times a minute** something comes down. The rest goes quietly into the bell, and only its number grows. Danger does not count.
10. **In the quiet hours** nothing makes a sound and nothing goes out to the phone, except danger. It is all there in the morning. Each person sets their own hours, [see below](#quiet-hours).
11. **Not for what you did yourself.** Your own actions are answered where you tapped. On a second phone it is news.
12. **Every kind except danger and money back can be turned off**, in Settings or by "Fewer like this".

### Quiet hours

**Settings, Notices and quiet hours** (screen S86, not drawn yet). Your decision of 1 January 2027: the seller sets them.

| Line | At the start | What it does |
|---|---|---|
| Quiet hours | On | Off means: news may come at any hour |
| From, until | 9 PM, 8 AM | Two times, in steps of 15 minutes. May go over midnight |
| Sound for a new order | Off | Works only outside the quiet hours |
| A switch for each kind of news | All on | Except danger and money back, which have no switch |

- **Each person for their own phone.** The owner may sleep while a helper bakes at 5.
- A line below says what it means: "Your phone is quiet from 9 PM to 8 AM. Only danger comes through."
- The same time twice is refused: "Pick two different times, or turn quiet hours off."
- **While the app is open** in the quiet hours, notices still come on top, without sound. Whoever looks at the app is awake.
- **After the last quiet minute** one message goes to the phone, "4 things wait for you", not four.
- **Messages to buyers are something else.** They stay quiet from 9 PM to 8 AM for every shop ([49, section 7.3](../2-system/plans/orders/49-booking-calendar.md#73-the-rules)). A seller who gets up at 4 must not wake a buyer.

### The bell

The bell stands at the top right of Today, with a number. It keeps everything for 30 days: new on top, each with its time. Opening the bell sets the number to 0. What still needs you stays on Today, no matter what you did with the notice.

## 5. Swipes, and the button for each

| Swipe | What it does | The button that does the same |
|---|---|---|
| **Up** | Away. In a stack: all of them | ✕, or "Put all away" in the list |
| **To the side** | Only this one away | ✕ |
| **Down, one card** | Shows more: the whole sentence, "In 1 hour", "Fewer like this" | ••• |
| **Down, a stack** | Spreads them out as a list, 40 ms one after the other | ••• with the number |
| **Any way, danger** | Gives way like rubber, at most 60 points, and comes back | none needed |

- **When does a swipe count?** To the side from 90 points, up or down from 45. Or less, if it is fast: more than 0.5 points in a millisecond. Otherwise the card springs back with the speed of your finger.
- **A swipe never does anything that matters.** It sends nothing, deletes nothing, pays nothing ([file 4](4-glass.md#how-each-thing-answers)).
- **Every swipe has a button**, because the rule for everyone says so: [an action by dragging needs a way without dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).
- On iPhone and Android the swipe from the very left edge means "back". The phone takes it before us. That is fine: the card stays.

**Keyboard:** the notices stand before the page in the order of Tab. Title, left button, main button, dots, ✕. Escape puts it away, or closes the list. Then the keyboard goes to the next card, or to the bell.

**Screen readers:** two quiet boxes are always on the page. Normal news goes into the one with `role="status"` and is read when the reader has finished. Danger goes into `role="alert"` and is read at once. The boxes must [be there before the words come](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/alert_role), otherwise many readers say nothing. Cards behind the first one are asleep and are not read.

**Time:** a message that vanishes is allowed [when the same news can be found somewhere else](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html). For us that is the bell.

## 6. Inside the app and outside it

| Where you are | What you get |
|---|---|
| App open and on the screen | The card on top. No message from the phone |
| App open, but another app in front | A message from the phone |
| App closed | A message from the phone, if you allowed it |
| Not allowed, or an iPhone without the app on the home screen | The alerts we have today (WhatsApp), and the bell |
| Danger | **All ways at once**, at any hour |

**Never the same one twice.** Each piece of news has one number.

1. The server tells the open page through the live line. The page shows it and answers "shown".
2. No "shown" after 5 seconds: only then the server sends it to the phone. Danger does not wait.
3. When you open the app, the page takes away the phone's messages with the same numbers.
4. If both arrive, the page knows the number already and shows nothing.

**Why the server decides, and not the phone.** Chrome allows [staying silent when the page is open in front](https://web.dev/articles/push-notifications-common-notification-patterns). Apple says that a push without a visible message [can end the permission](https://webkit.org/blog/12945/meet-web-push/), and does not name that exception. So we do not send one at all.

### Facts, read on 1 January 2027

| | Android, Chrome | iPhone |
|---|---|---|
| Messages when the app is closed | Yes, after you allow it | [From iOS 16.4, only when the app is on the home screen](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) |
| Asking | Only after a tap | Only after a tap |
| Number on the app's picture | [Not by us. Android shows a dot when a message waits](https://developer.chrome.com/docs/capabilities/web-apis/badging-api) | Yes, [from 16.4](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) |
| Number on Windows and Mac | Yes, in Chrome and Edge, when installed | |
| Every message must be visible | [Yes, Chrome and Edge ask for that promise](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe) | Yes |
| Somebody says no | [We can never ask again](https://web.dev/articles/push-notifications-permissions-ux). Only they can change it, in the browser | The same |

The number on the picture is the number of things that **need you**, the same as on Today. Not the number in the bell.

**When we ask:** once, after the first real order, in our own words first: "Hear about new orders when the app is closed?" with **Yes** and "Not now". Only after Yes comes the question of the browser. A buyer is asked at most once, after paying, and never inside Instagram.

**What stands on a locked phone:** no names, no amounts, no words from a chat. "3 buyers are waiting." "A new order." For danger: "Urgent: please open the app". Others can see that screen ([file 3](3-apple-rules.md#7-moments)).

### Edges of the screen

- **Notch and Dynamic Island:** the card starts below `env(safe-area-inset-top)`. It copies the idea of the island, but it is not the iPhone's own. That one belongs to Apple's apps, a web app cannot use it.
- **Phone on its side:** the card stays in the middle and at most 420 wide. The opened list scrolls.
- **Keyboard open:** the card is on top, the keyboard at the foot. If the box you type in is less than 200 points from the top, the card waits until you leave it.
- **Inside Instagram:** the card works, messages from the phone do not.

## 7. For the build

**One function.** Everything else asks it.

```js
notice({
  id,                                   // from the server. The same id never shows twice
  kind: 'needs',                        // needs, money, buyer, info, trouble, danger
  who: 'riya', line: 'A reply is ready', title: 'Riya asks for Saturday, 4 PM',
  more: 'Can I get it by 4? It is for my mother.',
  icon: 'chat', pic: null, stay: 8,
  main:   { label: 'Read and send', go: '/inbox/riya' },
  second: { label: 'Later', later: 3600 },
})
```

Names and messages come from people. They are put on the card as plain text, never as HTML.

| Piece | Where | State |
|---|---|---|
| Springs, cards, stack, swipes, Undo | `movement/movement.js`, becomes `web/notices.js` | Works in the try-out |
| The live line | Server-sent events, step 5 ([plan 43](../2-system/plans/platform/43-scaling-and-fewer-calls.md#rules-for-the-push-line-fix-4)) | Planned |
| The store | New table `notices` | Proposed here, listed in [database.md](../2-system/database.md), never loaded |
| Messages to the phone | `web/sw.js`, the service worker | Missing, see [file 5](5-phone-web-app.md#5-what-the-app-has-today) |

**How it gets its news.** The live line says only "there is news", never what it is. The page then asks once, `GET /notices?after=...`, with its normal sign-in check. So no name ever travels on a line that stays open.

```sql
-- a proposal, not loaded and not tried
create table notices (
  id uuid primary key, store_id uuid not null, for_role text not null,   -- owner, helper, buyer, founder
  kind text not null, event text not null, about_id uuid not null,       -- what happened, and to which order or chat
  made_at timestamptz not null default now(),
  shown_at timestamptz, pushed_at timestamptz, later_at timestamptz, done_at timestamptz,
  unique (event, about_id, for_role)                                     -- the same news is written once
);
```

```sql
-- a proposal: quiet hours, for each person in each shop
alter table store_members
  add column quiet boolean not null default true,
  add column quiet_from time not null default '21:00',
  add column quiet_until time not null default '08:00',
  add check (quiet_from <> quiet_until);
create function is_quiet(p_on boolean, p_from time, p_until time, p_at timestamptz) returns boolean language sql immutable as $$
  select p_on and case when p_from < p_until then t >= p_from and t < p_until else t >= p_from or t < p_until end
  from (select (p_at at time zone 'Asia/Kolkata')::time as t) x
$$;
```

- It is written in the **same database step** as the thing itself. An order without its notice cannot happen, and no notice for an order that failed.
- `unique` is per event and thing. For messages, `about_id` is the message, and joining them is the page's work.
- Words are made when the page asks, from today's data. So no old price and no old name stands in it. Row level security as for every table with `store_id`.
- Rows older than 30 days go.
- The queue on the page is only in its memory. After loading again, the page asks for everything without `done_at`, puts it into the bell, and shows only danger again.

**In the try-out, but different from the plan:** limit per minute, rule 8, the 200 points, sound, "later" that really comes back, and numbers from the server are not built. And opening the bell empties it.

## 8. Ready when

- [ ] One notice: comes in, the ✕ wiggles once, it goes into the bell by itself
- [ ] Five at once: one in front, two peeking, the right number
- [ ] Each swipe works, and each has a button that does the same
- [ ] A danger notice cannot be swiped away and is never in a stack
- [ ] Nothing comes while somebody types, pays or answers a question. Danger is the only exception, and only while typing
- [ ] The keyboard never moves by itself. TalkBack and VoiceOver read each notice once
- [ ] The same news never shows in the app and from the phone. Tried with two phones and bad internet
- [ ] A helper of the shop never sees an amount, also not in what the server sends
- [ ] With less movement on, everything only fades
- [ ] "Mark as done" on each kind: nothing is sent, and a problem still stands on Today
- [ ] Quiet hours over midnight, in the middle of the day, and off. Danger comes through each time
- [ ] A name like `<b>Riya</b>` shows exactly like that
- [ ] On a locked phone there is no name and no amount
- [ ] Smooth on one real cheap Android phone
- [ ] Five sellers were asked: does it help, or does it disturb?

Tested today in the try-out: the first five, except paying and the 10 per minute case, the keyboard part of the sixth, and the ninth. The numbers are in [file 14](14-movement.md#7-tested-and-not-tested).

## 9. Not decided

1. **Sound** for a new order: off at the start, or asked on the first day? I planned off.
2. **Up on a stack puts all away.** An iPhone does that only after a question. Ours are all in the bell, so I left the question out.

**Decided on 1 January 2027:** "Mark as done" on every notice. Quiet hours are a setting of each person.
