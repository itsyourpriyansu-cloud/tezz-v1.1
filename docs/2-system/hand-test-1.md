# First walk through the app by hand, 2027-01-01

Claude used the try-out app (`npm run try`) like a person would: as a new baker who opens a shop, as a buyer who orders brownies, and as the owner who makes them and hands them over. Mostly at phone size, with a short look at laptop size. **All 23 points were repaired on the same day**, and walked through once more. This does not replace your own try.

The main way works from start to end: sign in, open a shop, order, pay, ask for another day, ready, cash, hand over with the code.

## How the four serious points work now

| No. | Now |
|---|---|
| A1 | The baker reads "Ira gets no messages from us. Please call them" on the order, in the chat and before every step that should reach the buyer. The buyer is asked for messages right after paying |
| A2 | A licence that is over is refused. If it ends while a shop waits, the shop cannot open. Our desk sees the end date |
| A3 | "They cannot show the code" is there for the owner, not for helpers. It asks once more, and the story of the order says "Handed over without the code" |
| A4 | Each item has a switch "Ask for words", off at the start in a bakery and on in a gift shop. Only such an item asks the buyer |

**Found while repairing:** when the baker said "the money is not there", a buyer without messages only saw "Pay" again, and might have paid twice. Now they read which number was looked for, can correct it, and are asked not to pay twice.

The tables below say what was wrong, and what was proposed.

## A. Repair before anybody uses it

| No. | What feels wrong | What I would do |
|---|---|---|
| A1 | The baker reads "Ira gets your question" and "Tell the buyer". But a buyer who did not tap "Write to me" gets no message at all. The baker thinks the buyer knows | Say the truth on the baker's page: "Ira gets no messages from us, please call". Ask the buyer for messages right after the payment, not far down the page |
| A2 | A food licence that ended a year ago is accepted and shows "Done". Our own desk does not see the end date either | Refuse a date in the past. Show the end date on the desk |
| A3 | Without the four digits an order can never be handed over. A buyer with an empty phone or a lost link stands at the door, and the baker is stuck | A second way for the owner, "I know this person", written into the story of the order |
| A4 | A box of brownies asks for "Words on the cake", and the buyer must answer | The baker says for each item if words can go on it. Off at the start |

## B. Annoying, and easy to run into

| No. | What feels wrong | What I would do |
|---|---|---|
| B1 | The way back from a new item throws away everything typed, without asking | Ask first, and go back to where the person came from |
| B2 | A half-written message in a chat is gone after leaving the page | Keep it on the phone until it is sent |
| B3 | "You need one photo, one price and your UPI name", but then the list also wants an address, a WhatsApp number and a food licence | Say it all at the start, the licence first |
| B4 | "Your WhatsApp number" is empty although the baker just signed in with it. The same page then also wants the city, which the list does not say | Fill the number in, and name the city in the list |
| B5 | "Please check this field." for a missing kind of shop and a missing city | Say what is missing: "Please choose what you sell" |
| B6 | While our desk looks at the shop, Today still says "Your shop is not open yet. See what is missing", and nothing is missing | Say "We look at your shop now" there too |
| B7 | The page of an order says "When and how", but only when. The baker cannot see if the buyer comes or sends a driver | Show "Picks it up" or "Sends a driver" |
| B8 | An order for today whose payment waits for a look is missing in "Hand over today". It says "Nobody comes today" | Show it there, marked "Payment not checked" |
| B9 | "Ready on the shelf" can be ticked, but the number must be given on another page. Until then the item is sold out | Ask for the number right there |
| B10 | The page of an item is almost four screens long, although a photo, a name and a price are enough | Close the rest behind "More about it" |
| B11 | A buyer who forgets to choose how to get the order is not asked. The app quietly takes "Pick up at the shop" | Ask, like for the day |

## C. Small things

| No. | What feels wrong |
|---|---|
| C1 | After the handover the buyer reads "You see the address as soon as the first payment is there", although everything is paid. It also still says "Tomorrow" when it was handed over today |
| C2 | "Please answer before 6 PM on Today", "it stays Today": wrong words in the middle of a sentence |
| C3 | The calendar shows "2/8" without saying what it means, and a day with only a handover shows nothing |
| C4 | "The money is not there" asks once more on Today, but not on the page of the order |
| C5 | A buyer on a laptop cannot pay with a picture to scan (QR). They must type the UPI name on their phone |
| C6 | On a laptop, Enter makes a new line in the chat instead of sending |
| C7 | The sign-in page does not say that a new number may open a shop, and has no link to the terms |
| C8 | After one photo, "Add a photo" becomes a large box beside a small picture |

## Left as it is

- Nothing reminds a shop that is already open when its licence ends. Only the page Shop says "It is over".
- There are no rules for sellers yet. The sign-in page shows the terms for buyers, until the lawyer writes the others.
- The picture to scan was compared with another program in 182 cases, and is the same. No real phone has scanned it yet.

## Not looked at

A real phone, a screen reader, the helper's view, sending by courier, cancelling, money back, and the desk. The shop was let in straight in the try-out database, not through the desk.
