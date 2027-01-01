# Starting data: bakery and gift shop

On the first day only these two kinds are open. The others are planned in [42](plans/shops/42-speciality-stores.md) and [48](plans/shops/48-service-sellers.md) and stay hidden. Opening one later is a line in the list of kinds, a check of its words, and a release.

A new shop gets all of this by itself. The seller can change every line.

## The shop

| | Bakery (`bakery`) | Gift shop (`gifts`) |
|---|---|---|
| Name people see | Bakery and home food | Personalised gifts and hampers |
| Pay first | 50% | 50% |
| Notice | 1 day | 3 days |
| A day holds | 8 points | 10 orders |
| Ways to get it | Pick-up, your cab. We bring it: later | Pick-up, courier |
| Free cancelling until | Work starts | Work starts |
| Must have to open | Food licence number (FSSAI) | Nothing more |
| The buyer sees a design first | If the seller wants | Yes |
| Hours | 10 AM to 7 PM | 10 AM to 7 PM |

## The item

| | Bakery | Gift shop |
|---|---|---|
| Always | Photo, name, price, size, how much of a day it takes | Photo, name, price, size, days needed |
| Buyers ask, so fill it in | With or without egg, weight, for how many people, allergens, keeps for how long, what is included | What is included, material, colours |
| If you like | Flavours, tiers, photo print, travels by car, needs a fridge, how spicy, own notice | Which names can be printed, photo quality needed, letters allowed, gift wrap, price hidden in the parcel, smallest number |
| Ways to sell | Ready box, menu cake, custom cake, big order | Ready gift, with a name, hamper, big order |

## What the buyer must say

| | Bakery | Gift shop |
|---|---|---|
| Must | Day and hour, size, **with or without egg**, exact words or "no words" | Day, exact words or "no words", colour if there are several |
| Asked, not forced | Allergy (never read by the AI), when the party is | What it is for, a note to put in, hide the price |
| A photo | Only for custom cakes | For photo gifts |

## How much of a day a cake takes

| The baker reads | Points |
|---|---:|
| Quick, like a half-kilo cake | 1 |
| Normal, like a 2 kg cake | 2 |
| Half a day, like a theme cake | 4 |
| Nearly the whole day, like a wedding cake | 8 |

## Steps of work

| | Bakery | Gift shop |
|---|---|---|
| Usual | Make it | Make it, pack |
| Bigger | Bake the day before, decorate on the day | Get the parts, print or engrave, pack |

Bakery is from [51](plans/orders/51-work-plan-and-moving-orders.md). The steps of the gift shop are my reading. No seller has checked either.

## Shop questions, ready to answer

| | Bakery | Gift shop |
|---|---|---|
| 1 | Do you make it without egg? | Do you print any name or photo? |
| 2 | How many people does 1 kg serve? | Can I see it before you make it? |
| 3 | Do you deliver? Where? | Do you send it to other cities? |
| 4 | How do I keep the cake until the evening? | Can you hide the price? |
| 5 | Can I taste it first? | What if it breaks on the way? |
| 6 | Do you use nuts in the same kitchen? | Do you make 50 pieces for an office? |

No answer is invented. An empty one goes to the seller, each time.

## Automatic words, both kinds

Price asked under a post, welcome message, shop is closed now, link to the order page. Fixed words from [52](plans/messages/52-automatic-replies.md), **off** until the seller has read and approved each one.

## In the code

One file, `src/shop-types.ts`, with the rules, and the two kinds marked as open. No other file may ask for a kind by its name. A test checks this already in the old app.
