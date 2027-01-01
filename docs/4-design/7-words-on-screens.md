# 10. The buyer's road: what each screen says, and what we count

Written 31 December 2026 for speciality stores. **Nothing here is built.** The drawings are in Brilliant, in the project **test 2** (`C:\Users\priyansu\Brilliant\test 2`). The numbers of the screens are the same here, there, and in the [brief for Antigravity](13-drawings-in-brilliant.md).

The road follows the [complete plan](../1-for-you/4-order-of-work.md), so some screens do not exist in today's app. All names, prices and dates are made up.

## The job

> When a day that matters is coming, I want somebody to make the right thing, with the right words, on time, so that I look good and do not have to worry.

| Side of the job | The buyer thinks | The road answers with |
|---|---|---|
| To get done | "Can I have it by Saturday, and for how much?" | Price and first free day, on the item, before any question |
| To feel | "Did they understand me? Is my money safe?" | The exact words shown large three times: 06, 10 and the order page |
| To be seen as | "They must love it" | A photo of the finished work, before the last payment |
| What holds them back | "Is this shop real?" "What if I must cancel?" | Real reviews, the address after paying, cancel rules in full sentences |
| What they do today | Ask in the chat, wait, pay a number they were sent | No account, no app to install, the same link from start to end |

## Rules for content

**Order on every screen.** The eye must find the answer first.

1. The one fact this screen exists for.
2. The proof: photo, exact words, or steps.
3. The money, if there is any.
4. What happens next, or what happens if nobody acts.
5. Help, always last, always in the same place.

**How long words may be.** Worked out for a 320 px phone. English counts; leave room for about 40% more in Hindi and Telugu (my estimate, to be tried with real translations).

| Part | Letters at most | Lines at most |
|---|---|---|
| Page title | 34 | 2 |
| Important card, main line | 28 | 2, or 3 at 320 px |
| Important card, small line above | 36 | 2 |
| Important card, line below | 90 | 3 |
| Button | 22 | 1 |
| Choice pill | 22 | 1 |
| Row title / its second line | 28 / 44 | 1 / 2 |
| Fact: name / value | 16 / 28 | 1 / 2 |
| Quiet note | 110 | 3 |
| Item name | 40 | 2, then cut with three dots |
| The buyer's own words | Never cut, never changed | As many as needed |

**How to write.**

| Thing | Write | Not |
|---|---|---|
| Day | Sat 9 Jan | 09/01, "in 3 days" without the day |
| Hour | 4 to 5 PM | 16:00 |
| Until when | until 3:55 PM | A running countdown |
| Money | ₹1,600 | Rs. 1600/-, INR |
| Two payments | To pay now, When it is ready | Advance, balance, COD |
| Money back | You get all ₹800 back | Refund initiated |
| A person | Asha, Nila Gifts | Support team |
| Buttons | Pay ₹800 | Submit, Confirm, OK |

- One idea in a sentence. No screen over 90 words, without the item facts and the order box.
- What costs money is said before the button. Never add a fee later.
- No "only today", no "5 people are looking", no ticked boxes the buyer did not tick.
- The shop's photo is always real. A 3D picture never shows the thing being sold as if it were a photo.

## Every screen

**Card** is the one important card, on its stack of paper: W and C mark it, – none. (In the wireframes W was warm and C cool. The final look has one grey style.) **From** says where the number comes from: *page* is counted in the browser without a name, *orders* is worked out from the orders themselves, *people* means ask them.

**The aims are my guesses.** We have no buyers yet. Replace each with the real number after the first 100 orders, then try to beat it.

### Choose

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 01 | The answer in the chat | Price, days needed, "Sat works", link with photo | – | The link | Links opened, of links sent | 45% | orders |
| 02 | The shop | Cover photo, name, kind, place, real stars, search, items, own idea, reviews, facts | W gift box | None | Visits that open an item | 60% | page |
| 03 | One item | Photo, name, price, first ready day, choices, facts, cancel rule, shop | C calendar | Pick a day | Taps on Pick a day, of views | 25% | page |
| 04 | Your bag | Things, how many, the slowest one, money | – | Pick a day | Orders with 2 things or more | Watch | orders |

### Order

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 05 | Your order | Day, how, hour, must-answers, more (closed), name, phone, money | – | Check and pay | Finished, of started. Seconds. Last box touched | 85%, 60 s | page |
| 06 | Check and pay | Exact words, facts, money, day kept until, three promises | – | Pay ₹800 | Paid, of arrived. Bank refusals | 85%, under 5% | orders |
| 07 | The bank is slow | "Can take a minute", do not pay again, what was paid for | C clock | None | Double payments. Waits over 15 s | 0 | orders |
| 08 | It did not go through | Where the money is, day still kept, other ways | – | Try again | Paid within 20 min, of failed | 60% | orders |
| 09 | You are booked | Day and hour, where, reminder, order, help | W gift box | None | Messages to the shop in the next hour | Under 10% | orders |

### Wait and get it

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 10 | Please check | Exact words, facts, drawing, what silence means | – | All right | Answered. Wrong words after this | 70%, 0 | orders |
| 11 | Being made | On time or not, steps, order, help | W by kind of shop | None | "Is it ready?" messages | Under 10% | people, then orders |
| 12 | Ready, pay the rest | Real photo, when to collect, money left | W ribbon | Pay the rest, ₹800 | Paid within 24 h | 80% | orders |
| 13 | Come and collect | Code, address, hour, share with driver | W key | None | Collected in the chosen hour | 85% | orders |
| 14 | On its way | Left on, courier and number, steps | C parcel | None | "Where is it?" messages | Under 10% | people, then orders |
| 15 | How was it? | Stars, what was good, more, order again, wrong | W star | Send | Reviews. Orders again within 90 days | 30%, watch | orders |

### When plans change

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 16 | Something is wrong | What, words, photo, who sees it | – | Send to Nila Gifts | First answer within 1 h | 80% | orders |
| 17 | Change something | Five rows, each says who decides | – | None | Changed here, not in the chat | 70% | people, then orders |
| 18 | The shop asks for a new day | Question, now and asked, why, two equal answers, silence keeps the day | C calendar | None, on purpose | Answered within 4 h. Moved without a yes | 70%, 0 | orders |
| 19 | Cancel | What comes back, how, when, why if you like | – | Cancel and return ₹800 | Cancelled orders. The reason chosen | Under 5% | orders |

### Something of your own

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 20 | Ask for a price | Day, wish, photo, how many, more (closed), name, phone, what happens next | – | Ask Nila Gifts | Finished, of started. Seconds | 70%, 90 s | page |
| 21 | Waiting for the price | Who is working on it, until when, what was asked | C envelope | None | Price given within 4 open hours | 80% | orders |
| 22 | Your price | Price, day, open until, two choices, what is in it, money | W price tag | Say yes, pay ₹3,000 | Yes, of prices given | 40% | orders |

### Find it again

| # | Screen | In this order | Card and 3D | Main button | We count | Aim | From |
|---|---|---|---|---|---|---|---|
| 23 | Your orders | The next one, now, earlier, other phone | W by kind of shop | None | Seconds until an order is opened | 10 s | page |
| 23b | Your orders, calendar | Month, then what is coming, then "Add to my own calendar" | – | None | "When is it ready?" messages, of 100 orders | Watch only | people |
| 24 | Lost your link | Phone, order number | C key | Send me the link | Found, of tried | 90% | orders |
| 25 | Chat with the shop | The order on top, messages, ready questions, when open | – | Send | Answered within 1 open hour | 80% | orders |
| 26 | Is this your order? | Why we ask, code | – | Open my order | Right the first time | 90% | orders |

**The 26 small states**, such as sold out, no free day, no internet and money returned, are on board 6 of the canvas "1 Map and rules". Each has its screen number and its exact words.

## The whole road in one number

If every aim is met: 100 links sent, 45 opened, 11 tap Pick a day, 10 finish the order, **8 pay**. The biggest loss is before the order form, not in it. So the first thing to improve is the reply and the item page: photo, price, and the first ready day.

**One number above all:** orders paid *and* handed over on the promised day. A paid order that is late is not a success.

**Speed, for three visits of four:** first picture within 2.5 s, a tap answered within 0.2 s, almost no jumping. The app already counts these.

**Stop and go back** if finished orders fall by 5 points, refusals double, or anybody pays twice.

What to add to the counting is in [file 5](12-test-with-people.md#what-the-app-already-counts-and-what-to-add): `step`, `gave_up`, `undone` and `rage`. Fixed names only, never what was typed. Counting messages such as "Is it ready?" would need reading chats, so in the beginning **ask the shops** and do not count them by machine.

## What changes by kind of shop

The road, screens and buttons stay the same. Only this table changes. A shop can change the days and the first payment.

| Kind | Must answer | Closed until tapped | Facts on the item | Pay now | Days before | 3D |
|---|---|---|---|---|---|---|
| Personalised gifts | Exact words | Gift note, occasion, hide the price | What you get, box, letters | 50% | 3 | Gift box |
| Custom clothing | Your size | Occasion, neck, sleeve | Cloth, work, trial | 50% | 7 | Sewing machine |
| Sarees and ready-made | Fall and pico stitching | Occasion | Length, cloth, see-through, first wash | 100% | 1 | Folded saree |
| Jewellery | Size | Outfit colour, occasion, skin allergy | Metal, "Not gold", nickel, weight, polish | 50% | 3 | Bangles |
| Home decor and art | Exact words | Photo of the wall, colours, occasion | Size, weight, wood, place | 50% | 7 | Name plate |
| Handmade toys | Who will play with it | Name, occasion | Safe from which age, yarn, washing | 50% | 7 | Crochet bunny |
| Bags and footwear | Initials, or foot length | Occasion | Size, laptop, handles, rain | 50% | 3 | Tote bag |
| Candles and fragrance | Scent | Words on the label, occasion, allergy | Wax, hours, wick, heat | 50% | 2 | Jar candle |
| Bakery and home food | **Eggless or not**, exact words | Allergy, party time, photo | Contains, keeps for, FSSAI number | 50% | 1 | Cake |

- Exact words always have a second answer beside the box: **"No words, please"**. So an empty box is never a guess.
- Food adds to the cancel rule: "at the latest 24 hours before."
- **Ask an expert before the first real sale:** which food mark and FSSAI number must be shown, and whether handmade toys need the ISI mark. I did not check the toy rule.

## Test it with five people

Give each this job on their own phone, and stay silent: *"It is your friend's birthday on 9 January. Order this box with their name on it, and pay."* Then: *"You typed the name wrong. What do you do?"* And: *"Your friend's driver will collect it."*

Fix what two or more get wrong. Do this with Antigravity's first screens, before the rest are drawn. How to run it: [file 5](12-test-with-people.md).
