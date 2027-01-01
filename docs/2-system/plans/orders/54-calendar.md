# 54. The calendar: every date in one place, for seller, buyer and Zee

**Written 31 December 2026. Built on 1 January 2027, without Google:** list, day, week and month, own tasks with an hour, a reminder and repeating. It joins the hours and Google from [49](49-booking-calendar.md) with the work days from [51](51-work-plan-and-moving-orders.md), and is part of the [complete plan](../../../1-for-you/4-order-of-work.md).

You asked for a calendar like Google's, where you see orders and tasks, open one and see everything, joined to the database and to the AI.

## The short answer

| Question | Answer |
|---|---|
| Where is it? | In **Orders**, as one switch: List, Day, Week, Month. No new tab. The buyer has List and Calendar in "Your orders" |
| Is it a new place for dates? | **No.** It is one way of looking at the dates we already keep. So it can never disagree with an order |
| What opens? | Everything about that one thing: exact words, both dates, steps, own tasks, chat, money |
| Can I move things? | Your work day: yes, at once, with Undo. A day promised to a buyer: only by asking the buyer |
| What does Zee do? | Reads the same calendar, answers "What is on Saturday?", and puts things in after your tap |
| What does the AI that answers buyers see? | Only "this day has room" or "it has not". Never your calendar |
| Is it fast? | On this PC, a shop with 20,000 orders: a day in 18 ms, a week in 37 ms |

The drawings: Brilliant, project **test 2**, canvases `5 Calendar phone`, `tablet` and `laptop` (15 seller screens, each with its wireframe, final look and states). The buyer's is screen 23b in canvases 2, 3 and 4. The road between them is board 7 in `1 Map and rules`.

## 1. What is on it

| Kind | Comes from | Look, always with a word | Who may move it |
|---|---|---|---|
| To make | `order_work.work_on` (51) | Pale orange, own picture | Seller, at once |
| To hand over, to send | `orders.due_at` | White with a line, bag or box | Only by asking the buyer |
| Visit or trial | `reservations` (48, 49) | Pale blue, person | Only by asking the buyer |
| Class | `capacity_buckets` with `class_at` | Pale blue, person | Owner, and all who booked are told |
| My own task | `tasks` | Grey, a circle to tick | Seller, at once |
| Price to give | `quotes.wanted_on` | White, price tag | Nobody. It leaves when the price is sent |
| Answer awaited | `date_questions.ends_at` (51) | Pale blue, clock | Nobody. It leaves with the answer |
| Closed, not free | `capacity_buckets.blocked`, `time_off` (48) | Broken line, stop sign | Owner |
| Busy in Google | `calendar_links.busy` (49) | Broken line, "Busy in Google" | Only in Google |

- Work without an hour stands on top of the day, with "7 of 8" beside it. Things with an hour stand in the hours.
- The line shows what and who, nothing more. Allergy, words, sizes and address are only inside, because others may look at the screen.
- Paid orders come in by themselves. An unpaid order is not on it.

## 2. The road

```mermaid
flowchart LR
  T["S1 Today"] --> L["S2 List"] --- D["S3 Day"] --- W["S4 Week"] --- M["S5 Month"]
  D --> O["S6 Order, opened"]
  D --> K["S7 Own task, opened"]
  D --> A["S8 Add"]
  O --> V["S9 Move the work day"]
  V -- no day fits --> Q["S10 Ask for another date"]
  W --> C["S12 Close a day"]
  C -- no day fits --> Q
  Q --> B["18 Buyer: yes or no"]
  B --> D
  Z["S13 Zee, from every page"] --> D
  R["S11 A reply with a date"] --> D
  M --> F["S14 What to show"] --> G["S15 Google"]
```

| Screen | The job | Main button | We count | First aim (my guess) |
|---|---|---|---|---|
| S1 Today | "What is the one next thing?" | Start | Seconds to the first tap | 5 |
| S2 List | "Find one order" | None | Seconds to find it | 10 |
| S3 Day | "What now, what next?" | None | Days opened, of 7 | 5 |
| S4 Week | "Which day has room?" | None | Seconds to a free day | 10 |
| S5 Month | "How does the season look?" | None | Watch only | |
| S6 Order, opened | "Everything about this one" | Start | Undo after Start, of 100 | Under 5 |
| S7 Own task | "What was this about?" | Done | Done on its day, of 100 | 70 |
| S8 Add | "Before I forget" | Save | Seconds to save | 15 |
| S9 Move | "I want to do this today" | Do it | "Choose another", of 100 | Under 20 |
| S10 Ask | "I cannot make that day" | Ask Kiran | Moved without a yes | **0** |
| S11 Reply | "Is that day free?" | Send | Wrong days sent | **0** |
| S12 Close a day | "I am ill tomorrow" | Close Friday | Orders left on a closed day | **0** |
| S13 Zee | "Tell me, or do it" | Yes, put it in | Understood at once, of 100 | 85 |
| S14 What to show | "Only what I need" | None | Watch only | |
| S15 Google | "Beside my own life" | Connect | Still connected after 30 days | Watch only |

**By size.** Phone: Week is a list of seven days, because seven columns are too narrow to read. An opened thing fills the page. Tablet: the week has columns; an opened thing stands beside the day. Laptop: the whole week stays, the opened thing is a column on the right.

## 3. How it is joined to the rest

```mermaid
flowchart TB
  subgraph DB["Database: the only truth"]
    O[orders] --- OW[order_work] --- T[tasks]
    R[reservations] --- C[capacity_buckets] --- TO[time_off]
    Q[quotes] --- DQ[date_questions]
  end
  DB --> F["One function: calendar(from, to)"]
  F --> P["Seller's page"]
  F --> Z["Zee"]
  F --> G["Copy to Google, without names"]
  DB --> FD["freeDates: only days with room"]
  FD --> BP["Buyer's order page"]
  FD --> AI["Reply writer"]
  P -- move, tick, add, close --> S["The same checked functions as today"]
  Z -- after your tap --> S
  S --> DB
```

- **One reading function.** Page, Zee and Google copy use the same one. Nobody counts days a second time.
- **No writing function of its own.** A move uses the one from 51, a closed day the one that exists (`setDayIn`), a tick the one from tasks. So every rule holds from every door.
- Calls: `GET calendar?from&to` (42 days at most), `GET calendar/month` (numbers only), `GET orders/:id` for the inside, as today.
- Fresh: the page asks again when the push line from 44 says "orders changed", and when it is opened. No asking every few seconds.

### What is added to the database

Everything from 48, 49 and 51 stays as planned. New is only this:

| Table | New | Why |
|---|---|---|
| `tasks` | `at_time`, `minutes` (5 to 720), `note` (up to 1,000 letters), `repeats` (day, week, month), `remind_before` (minutes) | An own task with an hour, a note, "every Friday" and a reminder |
| `reservations`, `time_off` | `starts_at`, worked out from `slot` | Speed. See the test |
| Four indexes | Orders by day, visits by start, time off by start, prices by wanted day | Speed |

Rules in the database: no hour without a day, no length without an hour, no repeat without a day. One "not free" row covers one day at most; a holiday is closed days.

A repeating task is one row. Ticking it moves it to the next day. The days are counted from the first one, so "every month on the 31st" is 28 February and then 31 March again. My first version slipped to the 28th for ever; the test showed it.

An own task that belongs to an order keeps its distance: if the work moves one day, the task moves one day.

### Who may do what

| | Owner | Helper |
|---|---|---|
| See, open, tick, add own tasks, move the work day | ✅ | ✅ |
| Ask a buyer for another date | ✅ | ✅ |
| See money inside an order | ✅ | ❌ |
| Close a day, not free, Google | ✅ | ❌ |

## 4. The AI

**Zee, for the seller.** Zee turns the sentence into one question to the function above, or one change that waits for your tap. The day is read by plain rules, not by the AI, as in [49](49-booking-calendar.md#5-the-ai-and-the-calendar).

| You say | Zee does | Today |
|---|---|---|
| "What is on Saturday?" | Shows that day, opens the calendar there | Knows only today and the free days |
| "When am I free for two hours this week?" | Lists the gaps in open hours | New |
| "Remind me to buy ribbon Friday at 3" | New task, waits for "Yes, put it in" | Has the day, not the hour |
| "Make Kiran's hamper today" | Shows S9 | Planned in 51 |
| "Close the 14th" | Shows S12 with everybody on that day | New |
| "Move Kiran to Sunday" | Shows S10. Never moves a buyer alone | Changed by 51 |

**The reply writer, for buyers.** It gets "Sat 9 Jan has room" or "Sat 9 Jan is full, next: Sun 10 Jan" from `freeDates`. Four rules:

1. It never gets names, tasks, notes, "not free" reasons, or anything from Google.
2. It never writes a day by itself. The database fills it in.
3. The day is checked again when you tap Send. If it is full by then, nothing goes out and you see why.
4. **A closed day must take back the waiting replies.** Today it does not: closing a day does not raise `stores.facts_rev`, which is what makes an old reply invalid. Harmless now, because replies do not name free days yet. It must be repaired in the same step that lets them.

Nothing from the calendar trains the shared model.

## 5. Google

As in [49](49-booking-calendar.md#6-google-calendar), with one addition: your own tasks and hand-overs may be copied too, if you switch it on. In Google it says "Collect", "Visit" or "My task" and the hour. Never a name, phone, words on a gift, or price. Google stays a copy: changing it there changes nothing here.

## 6. What I tested

A throwaway database on this PC with today's tables and the planned ones. One shop with 20,000 orders, 336 visits in the measured weeks and 1,012 own tasks; a second shop beside it. Then deleted.

| Asked for | Things found | Middle | Slowest of 15 | Sent |
|---|---|---|---|---|
| One day | 67 | 18 ms | 82 ms | 17 KB |
| One week | 429 | 37 ms | 46 ms | 109 KB |
| Six weeks, everything | 2,448 | 149 ms | 222 ms | 621 KB |
| Six weeks, numbers only | 42 days | 182 ms | 221 ms | **2.6 KB** |

- **Found: the planned lookup for visits did not use its index.** The wall between shops stops the database from using an index on a span of time. With a plain `starts_at` it does. A day went from 67 to 18 ms. The other indexes in 48 and 49 on a span need the same look.
- So the month asks for numbers only. It is not faster for the server, but 240 times less for a phone on slow internet.
- Right: work, hand-overs and visits each match a separate count, month numbers match the entries, every order shows its name and buyer, and 11:30 PM stays on its Indian day.
- The other shop saw only its own 155 things. With no shop chosen: nothing.

## 7. What can go wrong

| What | What happens |
|---|---|
| Nothing on a day | "Nothing on Sun 10 Jan. It has room for 8." |
| Work left from yesterday | "Today has 10 of 8", and "Make room" |
| Work day after the promised day | A warning on the entry, and "Move it" |
| Two things at one hour | Both are shown side by side. Nothing is cancelled |
| A helper moved something at the same moment | "Ravi just moved something", the new plan, nothing overwritten (51) |
| No internet | The last seen calendar with its time. Ticks are sent later. Moving waits |
| Google stopped | "Connect again". Your calendar goes on working |
| More than fits in a box | "+4 more" opens the day |

## 8. Order of work

It lands in the steps of [53](../../../1-for-you/4-order-of-work.md), not as a new step.

| Part | With step |
|---|---|
| Reading function, List, Day, Week, Month, opened order, own tasks with hours | 9 |
| Move, ask, close a day, taking back old replies | 9 |
| Zee's new sentences | 9, after the pages |
| Buyer's calendar, "Add to my own calendar" | 9 |
| Visits, not free, Google | 13 |

### Ready when

- [ ] A paid order is on the calendar without anybody doing something
- [ ] The same day shows the same things in List, Day, Week, Month and in Zee's answer
- [ ] No buyer's day changes without that buyer's yes
- [ ] Closing a day leaves no order on it, and takes back the waiting replies that name it
- [ ] A helper sees no money, and another shop sees nothing
- [ ] A repeating task on the 31st survives February
- [ ] A day opens in under 1 second on a cheap phone, and all is reachable by keyboard and screen reader
- [ ] Nothing from Google is in a log, an AI question or training

### Not checked

- Real sellers. Five should find a free day and move an order before it is built.
- A real cheap phone and Hindi or Telugu words in the narrow boxes.
- The aims are my guesses. The speeds are from this PC, not from the server.
- The reminder of an own task: the column is planned, the sending was not tested.
- In the test the work plan had one shop's typical spread, not a real year.
