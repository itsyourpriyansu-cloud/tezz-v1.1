# Second review of the new code, 2027-01-01

The same agent looked again: at the 25 repairs of the [first review](review-1.md), at everything new, and for the first time at the pages in a real browser. Twenty repairs were right, five were only half done. It found more faults in the pages than in the backend.

**All of it was repaired the same day**, except the two points at the end.

## Left from the first review

| No. | What was still wrong | Now |
|---|---|---|
| 7 | One stranger could hold all places for photos | Two places for each address |
| 8 | A stranger could lock you out of your own number, or use up the codes of a whole day | Counted for a number at one address first, one address gets a fifth of the day, and new sellers have their own amount |
| 10 | Two changes of date could wait for each other for ever | All days of an order are locked at once, in the order of the calendar. The timers take one order in each step |
| 18 | A wish for a price, and a changed hour, could be years away | Refused, as for an order |
| 25 | Some tests were missing | Written |

## The backend

- "I paid", said again after a lost answer, gave a fault when the price had changed. Now it is the same claim.
- The seller's page did not hear that an unpaid order had ended.
- After a release an old page could get a new file. Now a file belongs to one release, and the page loads itself again.
- A helper saw the amount of a price on request. Now only the owner does.

## The pages

- **Words typed for one buyer stayed in the box when another buyer's talk was opened.** This was the worst one. A new page now always starts empty.
- Enter in the settings went back in place of saving.
- A short fault of the server threw away what somebody was typing. Now the page stays, and asks again after ten seconds.
- A message that was changed after a lost answer was not sent. Now it counts as a new one.
- Older messages came twice, or some fell out.
- A page in a hidden tab marked messages as read. Now it waits until somebody looks.
- The line for news did not come back after the server had said no.
- A choice of a seller jumped back when something else on the page changed.
- The bag showed too little to pay first when a parcel was sent by courier.
- A buyer who had paid late could not say so.
- Half an address, such as `/%E0`, showed an empty page.
- Signing out left name, phone number and address on the phone. Now they go.

## Left as it is, on purpose

- **The owner says "the money is there" after the hour of the order has passed, and the buyer had paid in time:** the order stays booked. The buyer did nothing wrong, and the two talk about it.
- **A page where people ask us to delete what we keep:** Meta wants its address for its check, so it comes with that check.

## Where the proof is

[hard.test.ts](../../test/hard.test.ts) for the backend, [limits.test.ts](../../test/limits.test.ts) with the real limits. The storm of new dates fails when its repair is taken out. The pages were tried by hand in a browser on a computer; only the rule for buttons has a test of its own.
