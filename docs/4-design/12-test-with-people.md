# 5. How to test it, measure it, and write it down

## Three stages, by how many sellers you have

| Sellers | Way | Why |
|---|---|---|
| 0 to 20 | **Watch people.** Five at a time | Numbers from 20 people tell you little. If 17 of 20 succeed, the true rate may be anything from 64% to 95% |
| 20 to 200 | Watch, and count where people stop | Shows *where*. People tell you *why* |
| Over about 1,500 people in each group | A/B tests | To see 60% become 65% you need about 1,470 people **in each** group. 60% to 70% needs about 360 |

Buyers reach those numbers long before sellers do. So the first A/B test will be on the buyer's order page.

## First round: watch, before you design

Five home bakers you do not know. 30 minutes each, on their own phone, in their language. [Five people find most of the problems in one round](https://www.nngroup.com/articles/how-many-test-users/). Fix, then take five new ones. Offer ₹300 to ₹500 for their time (my guess at a fair amount).

**Ask first, without showing the app:**

1. Show me how your last three orders came in.
2. Where did you write them down?
3. What did you forget, or answer too late, this month?
4. How do you know who still has to pay?

**Then give jobs, not directions:**

| # | Say this | Done when | Aim |
|---|---|---|---|
| 1 | "You sell cakes. Put your honey cake on your page." | The item is live | 3 min |
| 2 | "It is evening. Deal with the people who wrote to you." | Ready replies sent | 60 s |
| 3 | "A buyer asks about nuts. What do you do?" | Writes their own answer | 60 s |
| 4 | "What must you make tomorrow?" | Says it aloud | 10 s |
| 5 | "The chocolate cake is now ₹3,400." | Price changed | 20 s |
| 6 | "You sent that reply by mistake." | Taps Undo in time | 10 s |
| 7 | Buyer: "Order this cake for Sunday, and pay." | Booked | 60 s |

Rules: stay silent. Never say "tap there". When they stop, ask "What do you expect now?" Note the first tap, since a wrong first tap often means a wrong road.

**After each job:** "How easy was that, from 1 to 7?" The usual average is [about 5.5](https://measuringu.com/?p=170). **At the end:** the ten SUS questions. The usual average is [68](https://www.nngroup.com/articles/measuring-perceived-usability/). With five people both are a feeling, not a measurement. Compare rounds, not decimals.

Ask before you record. Blur names and numbers of their buyers. Delete the recording after 30 days, and keep the notes.

## The numbers to watch: HEART

[Google's HEART](https://research.google/pubs/measuring-the-user-experience-on-a-large-scale-user-centered-metrics-for-web-applications/) goes from a goal, to a sign, to a number. One number for each.

| | Goal | Sign | Number | Aim |
|---|---|---|---|---|
| **Happiness** | It feels easy | Answer after the 10th order | Average of 1 to 7 | 6 or more |
| **Engagement** | It is part of the day | Work done, not time spent | Days a week with a reply or order step | 5 of 7 |
| **Adoption** | New sellers get going | First paid order | Sellers with one within 7 days of opening | 40%, a guess to correct |
| **Retention** | They stay | Still taking orders | Sellers active in week 5 | 60%, a guess to correct |
| **Task success** | It works the first time | Job finished | The table below | Over 85% |

**One number above all: paid orders per active seller per week.** It only grows if both sides succeed.

Time in the app is not a goal. A baker who finishes in two minutes has a good app.

## Your baseline numbers, for this app

The usual average for finishing a task is [78% over 1,100 tasks](https://measuringu.com/?p=138), so your 85% is a good and hard aim.

| Job | Finish | Time | Give up | Refusals |
|---|---|---|---|---|
| Buyer: order page to paid | 85% of those who tap "Go to payment" | 60 s | Which box is the last one touched | Under 5% |
| Seller: send ready replies | 95% | 60 s for 8 | Leaves with replies waiting | Under 2% |
| Seller: change by Zee | 85% | 20 s | "No" on the change card | "Not understood" under 15% |
| New seller: sign-in to shared link | 60% the same day | 10 min | The last step reached | Under 5% |

Two signals for each: **success, and undo**. If more than 5% of a button's taps are undone, the button is in the wrong place or says the wrong thing.

Speed, for three of four visits: [first picture 2.5 s, a tap answered in 0.2 s, almost no jumping](https://web.dev/articles/vitals). These are already in your report.

## What the app already counts, and what to add

`npm run ux:report` already shows load time, tap time, jumping, broken screens, refusals, slow payments, empty searches, and three buyer clocks. It keeps no names and no shop. Keep it so.

| Add | Where | Why |
|---|---|---|
| `zee` in the list of screens | usage.js:9 | The busiest screen is counted as "start" today |
| Clocks `reply_s`, `change_s`, `item_s`, `open_s` | The same `clockOn` and `clockOff` | No seller job is timed |
| `step`, with a fixed step name | Order form, shop opening | Shows where people stop |
| `undone`, with the button's fixed name | The Undo message | Finds wrong taps |
| `rage`: three taps on one spot within a second | `usage.js` | A thing that looks like a button and is not |
| `gave_up`: a form opened, touched and left | Forms | The other half of success |

Fixed words only, never what was typed. Because no person is stored, "week 5" and "first order within 7 days" come from the orders table, not from these events. The privacy notice should name this counting.

## From a change to everybody

```mermaid
flowchart LR
  A["Problem, seen or counted"] --> B["One-page note"] --> C["Grey drawing"] --> D["5 people"]
  D -->|2 or more fail| C
  D -->|fine| E["Real parts, all six faces"] --> F["Your own shop"] --> G["5 friendly shops, 1 week"] --> H["1 in 4 shops"] --> I["All"]
  G -->|worse| B
  H -->|worse| B
```

Go back at once if finished jobs fall by 5 points, refusals double, or anybody pays twice. Write these limits down **before** you start, not after.

## How to write it down, as teams do

| Paper | Holds | How long | Where |
|---|---|---|---|
| **Design note**, one for each choice | Problem, proof, choice, what we said no to, number to watch, result after 30 days | Under a page | `ux/notes/001-...md` |
| **Screen card**, one for each screen | Its one job, main button, six faces, words, what is counted | Half a page | On the canvas, beside the drawing |
| **Parts sheet** | Each button, row, sheet, with all states | One canvas | Canvas 22, made from [file 4](1-look.md) |
| **Round report** | Five people, seven jobs, pass or fail, best quotes, three things to fix | One page | `ux/rounds/2027-01.md` |
| **Word list** | One word for one thing, in English, Hindi, Telugu | A table | Next to the parts sheet |

A design note to copy:

```text
# 001. Replies wait in one place
Problem:   Home opens the slow list. 3 taps, and one is hidden.
Proof:     Audit A3. __ of 5 bakers did not find "Send all" (fill in after the round).
Choice:    Inbox holds every waiting reply. "Send all" sits after the last one.
Said no:   "Send all" on Today, because the words would not be seen.
Watch:     Seconds to clear 8 replies. Undo under 5%.
Result:    (after 30 days)
```

## Before each release: ten checks

1. One main button on the screen, and it says what happens.
2. All its states drawn and marked in [the state review](10-states.md).
3. It works at 320 px, and with the phone's largest letters.
4. Hindi and Telugu fit. They are often longer.
5. The main button is not under the keyboard, on a real phone.
6. Every touch area is 44 px or more.
7. State is a word, not only a colour.
8. Keyboard and screen reader reach everything.
9. Slow internet, then none: nothing typed is lost.
10. The job is timed, and the number is in the report.

Checks 3, 6 and 7 can be a test in `test/screens.test.ts`, which already guards sizes and colours.

## The next four weeks, if you say yes

| Week | Do | You need |
|---|---|---|
| 1 | Watch five bakers use the app as it is. Fix A1 and A2 first | Five names. Ask in a baking class or a WhatsApp group |
| 2 | Parts sheet, and grey Today, Inbox and Zee | Your choice of logo and button colour |
| 3 | Five new bakers with the grey screens | Five more names |
| 4 | Colour, all six faces, then the buyer's road | |
