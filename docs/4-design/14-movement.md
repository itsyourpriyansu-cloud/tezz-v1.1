# 14. Movement, and how everything answers a touch

Written 1 January 2027. A plan with a working try-out. **The app itself is not built.** The notices that come in on top have their own page: [file 15](15-notices-on-top.md).

**Try it:** open a terminal in [movement](movement/index.html), run `python -m http.server 8899 --bind 127.0.0.1`, and open `http://127.0.0.1:8899`. A double click on the file is not enough, because browsers do not load the script that way.

It builds on [file 2, section 7](2-colour-pictures-movement.md#7-movement), [file 4](4-glass.md#rules-for-every-movement) and [file 9](9-your-helper.md#4-moods-and-how-each-one-moves). What changes there is listed in [section 8](#8-what-changes-in-the-older-files).

## 1. The short answer

Your springs are the base. We turn them into plain CSS, so no library is needed: 6.5 KB of script and 3.8 KB of style, as sent.

1. **A movement answers one of four questions.** Did it hear me? Where did it go? What changed? What is wrong? If it answers none, it goes.
2. **The answer starts at once**, within 100 ms. The work behind it may take longer.
3. **The same thing moves the same way everywhere.** A swipe to the side always means "put away".
4. **Every movement can be stopped half way.** Touch a card that is flying in, and it is in your hand.
5. **Calm where it hurts.** Danger, illness, a payment that failed, money going back, deleting: no bounce, no confetti, no pet.
6. **One thing moves at a time.** Cards that come one after the other count as one thing.
7. **Nothing moves just to look nice on a work screen.** Floating is for empty pages and happy moments.
8. **Only place, size, turn and see-through move.** The phone's graphics chip can do these alone. Colour may change, but it does not travel.

## 2. The springs

Worked out from the real spring formula in `movement/movement.js`, and compared with a step by step calculation in `movement/check.mjs`. The two never differ by more than 0.2%.

| Name | Your range | We use (stiffness, damping, mass) | Arrives first | Rests after | Goes too far by | Used for |
|---|---|---|---|---|---|---|
| **Snappy** | 450-550, 22-28, 0.8 | 500, 25, 0.8 | 0.12 s | 0.35 s | 8% | Buttons, switches, choices, plus and minus |
| **Bouncy** | 300-380, 18-22, 1.0 | 340, 20, 1.0 | 0.14 s | 0.50 s | 13% | Cards, notices, pages from below, questions, the Undo bar |
| **Rubber** | 220, 14, 1.1 | 220, 14, 1.1 | 0.16 s | 0.83 s | 21% | Something pulled that may not go: a danger notice, the end of a list, pull to refresh |
| **Calm** | not in your list | no spring, 0.2 s, slows down at the end | | 0.20 s | 0 | Everything in rule 5, and everything that leaves |
| **Less movement** | 150 ms fade | no movement, 0.15 s fade | | 0.15 s | 0 | When the phone asks for it |

"Rests" means less than half a percent away from its place. Nobody waits for the rest: a button works again while it still swings.

| Measure | Value |
|---|---|
| Press, small things | size 0.94, in 90 ms, back with Snappy |
| Press, a button as wide as the page | size 0.97. At 0.94 it would shrink by 20 points and look like a jump |
| Mouse over it | 2 points up, size 1.02. A wide button only moves up. Never on a touch screen |
| One after the other | 40 ms between two, at most 6, the rest together |
| Comes in | from size 0.85 to 1, and from see-through to solid |
| Wiggle | turns -4, 4, -2, 0 degrees in 0.42 s, around a point below it. Around its own middle, 4 degrees on a small round button cannot be seen |
| Shake, "no" | moves -8, 8, -4, 0 points in 0.32 s |
| Squash (pet, round buttons) | 1.1 wide and 0.88 high for 90 ms |
| Float | 4 points up and down, 2.4 s a round, 3 rounds, then still |
| Success | a tick is drawn in 0.3 s, 5 small pieces fly out for 0.5 s |

**How the spring gets into CSS.** `linear()` takes a list of points, and points above 1 are allowed, so a bounce is possible. [All current browsers have it since December 2023](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/linear). Older ones get your `cubic-bezier(0.34, 1.56, 0.64, 1)`.

```js
// 0 is the start, 1 the end, v the speed of the finger when it let go
const a = c / (2 * m), d = Math.sqrt(k / m - a * a)
const at = t => 1 - Math.exp(-a * t) * (Math.cos(d * t) + (a - v) / d * Math.sin(d * t))
```

So a card that you throw goes on with the speed of your finger, and does not start again from zero.

## 3. Every part, and what it does

**S** Snappy, **B** Bouncy, **R** Rubber, **C** Calm. With less movement, every line below becomes a fade or a jump.

### The glassy button

| State | What you see |
|---|---|
| Normal | Blue glass in a groove |
| Mouse over it | 2 points up, S |
| Pressed | Gets smaller, darker, a shadow inside. It sinks into its groove |
| Finger slides off | Comes back. Nothing happens |
| Waiting | Same width. A turning ring and the word: "Saving". A second tap does nothing |
| Done | Turns green, the tick is drawn, 5 pieces. Then the next step takes its place |
| Refused | Goes back to blue, one shake, and a line below says why. Never only the shake |
| Off | Flat grey, no light. A line below says what is missing. It does not move |
| Deletes something | Red, only on the last step. Sinks, but no bounce and no pieces |

The ring shows after 0.4 s. Most answers are faster, and then nobody sees a flicker. In the try-out it shows at once, so you can look at it.

### All other parts

| Part | On touch | Moves with |
|---|---|---|
| **Switch** | The knob slides over at once. If saving fails, it slides back and a line says so | S |
| **Choice (chip)** | Sinks, then pale blue with a tick | S |
| **Day in the calendar** | The blue mark slides to the new day | S, 0.35 s |
| **Bar at the foot** | The glass lens slides under the new tab and stretches a little. The page changes at once | As in [file 4](4-glass.md#the-navigation-bar), 0.45 s |
| **Row in a list** | Turns a little grey. Swipe left shows two buttons. Let go too early and it goes back | B |
| **Row that leaves** | Slides to the side and fades, the rows below move up | C, 0.2 s |
| **Card that opens to a page** | The photo grows from the card into the page, the words fade in. Back: the same way home | B, see below |
| **Page from below** | Follows the finger 1 to 1 downwards. Upwards it stretches like rubber. Thrown down, or pulled further than a third, it closes | B in, C out |
| **Question in the middle** | Grows from 0.85 | B, or C when something is lost |
| **Menu** | Grows out of its button, at the corner where you tapped | S |
| **Plus and minus** | The button is squashed, the number moves up or down by one line | S |
| **Photo upload** | The photo is there at once, a little pale. A line fills while it travels. Then it is clear. Failed: stays pale, with "Try again" on it | C |
| **Pull to refresh** | The page stretches, the arrow turns with the finger. From 64 points it says "Let go" | R |
| **Hour and date** | Scrolls and stops on a value. A full day does not sink, and its word says "Full" | The phone's own scrolling |
| **Undo bar** | Comes up from below, stays 10 s, goes down. A finger or mouse on it stops the clock | B in, C out |

**Text box**

| State | What happens |
|---|---|
| You tap it | A ring, at once. The label stays above it |
| You type with a limit | From the last 20 letters on, "18 left" is counted in grey. At 0 the box takes no more, one small shake |
| Wrong | Checked when you leave the box or tap Send, never while you type. Red ground, one shake, words below |
| You start to correct it | The red goes at once |
| Right, and it was wrong before | The line below turns to a green "Fits now" |

**Card to page**, the phone's own way: `document.startViewTransition`. [It works in all current browsers since October 2025](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition). Older phones just change the page.

```js
photo.style.viewTransitionName = 'item'                     // only the one you tapped
const go = () => showItem(id)
document.startViewTransition && !calm() ? document.startViewTransition(go) : go()
```

**Loading.** After 0.4 s, grey shapes stand where the words will be. They do not shimmer: that is movement without an answer, and it costs battery. After 8 s words come: "This takes longer than usual." A turning ring only inside a button.

### 3D pictures

| Where | May it move? |
|---|---|
| Empty page, first day | Floats for 3 rounds, then stands still |
| Something good happened | Drops into its folder once ([file 2](2-colour-pictures-movement.md#7-movement)), or pops in |
| A laptop, mouse over an item | Turns a little towards the mouse, 12 degrees at most |
| In a list, in the calendar, beside an amount | Never |
| Refund, failed payment, illness | There is no 3D picture at all |

The pictures are flat files that are moved by CSS. There is no 3D engine.

### Your helper

The 13 moods, their times and who may interrupt whom stand in [file 9](9-your-helper.md#4-moods-and-how-each-one-moves), and stay. New is only the touch: its button is squashed for 90 ms and hops once. Then it listens.

## 4. Every important answer

**Vibration works on Android only.** Safari on the iPhone [has never had it, in any version](https://caniuse.com/vibration). It also needs [a tap on the page before it works](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate). A trick with a hidden switch worked on iPhones for a while, and [is reported closed since iOS 26.5](https://discuss.flarum.org/d/39406/17). So vibration is an extra, never the only sign.

**Sound:** the app makes none at the start. "Sound for new orders" is a switch in Settings. Browsers allow sound only after a first tap.

| Moment | What moves | How long | Vibrates | Words |
|---|---|---|---|---|
| **Reply sent** | The card slides to the right and fades. The Undo bar comes up | 0.2 s, the bar 10 s | no | "Goes to Riya in 10 seconds. **Stop**" |
| Stopped | The card comes back to its place | B | no | "Not sent" |
| All replies sent | The paper plane leaves | 0.7 s, once | no | "6 sent" |
| **Message ticks** | The new tick fades in over the old. No bounce, this happens all day | 0.15 s | no | For screen readers: "sent", "arrived", "seen" |
| Not sent | One shake of the sign, then it stays red | 0.32 s | no | "Not sent, because ... **Try again**" |
| **Order booked** (buyer) | The picture drops into its folder | 0.6 s, once | no | "You are booked. Sunday, 4 to 5 PM" |
| **Payment arrived** (seller) | A green notice with the coin. Its number does not count up | B | no | "Fatima paid ₹800" |
| **Payment failed** | Nothing bounces. The words fade in | 0.2 s | no | "The payment did not work. No money left your account, or it comes back by itself. **Try again**" |
| **Bank is slow** | The ring turns. After 8 s words, after 30 s a way out | | no | "Your bank is still working. Please do not pay again." |
| **Saved** | The button turns green with the tick, for 1.2 s | 0.3 s | no | "Saved" |
| **Deleted, with Undo** | The row leaves, the others move up, the Undo bar comes | 0.2 s, 10 s | no | "Own task deleted. **Undo**" |
| **Moved to another day** | The card shrinks and goes towards the new day, which lights up once | 0.35 s | no | "Now on Friday. **Undo**" |
| **Buyer said yes** | A notice with a blue calendar. On an open order the new day slides in | B | no | "Pooja said yes to Sunday" |
| **Buyer said no** | The same movement. A no is not an error | B | no | "Pooja keeps Saturday" |
| **Code right** | The button turns green, tick, 5 pieces | 0.5 s | no | "Right. Give it to Riya." |
| **Code wrong** | The box shakes, red ground, what was typed is marked | 0.32 s | 40 ms | "This code does not fit. 4 tries left." |
| Fifth wrong code | The box is grey. No shake any more | 0.15 s | no | "Locked. Call us, and we open it with you." |
| **Order ready** | Waiting ring, tick, 5 pieces | 0.5 s | 15 ms | "Ready. Riya gets the message in 10 seconds. **Undo**" |
| Picked up, day closed | The gift opens, confetti | 1.2 s, once | no | "All done for today" |
| **Offer turned on** | The switch slides, the pink "10% off" pops on the item | S | no | "On until Sunday" |
| **Helper listens** | The pet leans in. Three bars follow the voice | as long as you speak | no | "I am listening" and your words as they come |
| Helper thinks | After 0.4 s a slow swing of the head | 2.6 s a round | no | "Looking at Saturday" |
| Helper is done | One hop, the answer fades in | 0.4 s | no | The answer, and the button that does it |
| Helper did not understand | It tilts its head once | 0.5 s | no | "I did not get that. Did you mean ..." and two choices |
| **Connected** | The sign of the channel pops in with a tick | S | no | "Instagram is connected" |
| **Connection ended** | A red notice. On the page a red line that stays | B once | no | "Instagram is not connected. **Connect again**" |
| **No internet** | A grey line slides down under the title and stays. The page is not grey, you can go on | 0.2 s | no | "No internet. What you do is kept and goes out later" |
| Internet is back | The same line turns green for 2 s, then leaves | 0.2 s | no | "Back. 2 messages went out" |
| **Somebody else changed it** | The changed line gets a yellow ground that fades in 2 s. What you typed stays | 2 s | no | "Ravi moved this to 5 PM. **Use his** or **keep mine**" |
| **A box in a form is wrong** | The page scrolls to the first wrong box, which shakes once. The others are only red | 0.32 s | no | What to do: "Add a price to save this" |
| **Page not found** | The broken link floats for 3 rounds | 2.4 s a round | no | "This page is not here" and one way on |
| **Danger message** | The red notice fades in, no bounce. It stays | 0.2 s | 60, 60, 60 | "Somebody may be ill" and the buyer's own words |
| **Refund** | Nothing but a fade | 0.2 s | no | "₹800 goes back to Kiran", and how long the bank needs |
| **Session ended** | A question in the middle, calm. The page behind stays as it was | 0.2 s | no | "Please sign in again. What you typed is kept" |
| **New version of the app** | A quiet notice, once. Never by itself while you type or pay | B | no | "A new version is ready. **Load it**" |

## 5. Errors and questions

### Kinds of error

| Kind | Where it stands | Movement | Words | Way out |
|---|---|---|---|---|
| **Wrong in a box** | Under the box | One shake | What to do | Type again |
| **Not possible now** (day is full) | At the thing itself | None, the button is off | Why, and what is possible | Another day |
| **Our fault** | In place of the part that failed. The rest works | Fade | "This did not load. It is not your fault." | Try again. After three tries: "Write to us" with a number |
| **No internet** | The line under the title | Slides down | "No internet. What you do is kept" | Goes on by itself |
| **Not allowed** | The whole page, with its title | None | "Only Asha can see money" | Back, or "Ask Asha" |
| **Work may be lost** | A question in the middle | Calm | "Keep what you typed?" | Keep, or throw away |
| **Money** | The whole page | None | Where the money is, in the first sentence | Try again, or wait |
| **Danger** | Notice on top, and first in the inbox | Fade | The buyer's own words | Open the chat, call |

Never: a red page, the word "Error", a number without words, a joke, or a pet beside a problem. "Sorry" only when it was us.

### Kinds of questions in the middle

| Kind | When | In | Out | Buttons |
|---|---|---|---|---|
| **Cannot be undone** | Delete for ever, money back, cancel, close a day with orders | Calm, rises 8 points, 0.2 s | 0.12 s fade | Left: "Keep it". Right: red, with the real word: "Delete it" |
| **Choose** | Make it today, ask for a new date | Bouncy from 0.85 | 0.12 s fade | White and blue |
| **Good to know** | Rare. Most of these are a line on the page, not a box | Bouncy from 0.85 | 0.12 s fade | One button that says what comes next |

- **If it can be undone, do not ask.** Do it, and show the Undo bar.
- **Only one at a time**, never a question on top of a question.
- **The keyboard starts on the safe button.** For choices too. So Enter by accident does no harm.
- **Escape, the back button of Android and a tap on "Keep it" all mean no.** A tap beside the box does nothing when something would be lost.
- **After closing, the keyboard is back where it was.** Tested in the try-out.
- It is the browser's own `<dialog>`. It keeps the keyboard inside and everything behind it asleep.

## 6. What it costs

Measured from the files in `movement/`:

| | Size | As sent (gzip) |
|---|---:|---:|
| `movement.js`: springs, notices, swipes, page from below, questions, Undo | 16.9 KB | 6.5 KB |
| `movement.css`: the whole look of the try-out | 12.2 KB | 3.8 KB |
| `index.html`: the page, 12 icons and the made-up examples | 14.3 KB | 5.6 KB |
| 3D pictures and the cat, 4 files | 36 KB | as they are |
| Letters, already counted in [file 11](11-keep-it-light.md) | 70 KB | as they are |

Script and style together are 29 KB, not the 20 KB I aimed for. As sent they are 10 KB, a sixth of the 60 KB limit in file 11. About a third of the style is the page around it, which the app has anyway.

**Limits for one screen**

| | Limit |
|---|---|
| Things that move at the same time | 1, or one group of up to 6 |
| Things that move for ever | 0. Only a ring in a button that waits |
| Small flying pieces | 5, or 24 once for a big moment |
| Blurred glass | 2 pieces. The notices have none |
| Time until something answers a tap | 100 ms |

**What is off**

| | Normal | Weak phone | Less movement |
|---|---|---|---|
| Springs and swipes | yes | yes | the finger still moves the card, the rest jumps or fades |
| Blur in the bar | yes | no, plain paper | yes |
| Confetti, 5 pieces | yes | one soft flash | no |
| Float, turn to the mouse | yes | no | no |
| The ring in a button | turns | turns | stands still, the word says it |

**What is a weak phone?** As in [file 11](11-keep-it-light.md#5-weak-phones-get-a-calmer-version-by-themselves): `navigator.deviceMemory` says 2 or less, or "save data" is on. [Not every browser tells the memory](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory), and an iPhone counts as strong. I left the number of processor cores out on purpose: many cheap Android phones have eight slow ones, so the number says nothing.

**How to test it, each release**

1. `node docs/4-design/movement/check.mjs`. It fails if a spring is wrong.
2. In Chrome: Performance, slow the processor 4 times, press "Five at once", open the list, swipe. Look for red frames.
3. On one real cheap phone, inside Instagram: the same.
4. Turn on "Remove animations" (Android) or "Reduce Motion" (iPhone), and do one whole order.
5. Put the mouse away and do everything with Tab, Enter and Escape.

## 7. Tested, and not tested

On 1 January 2027, in Chromium on this PC, without a window on the screen, with real touch events:

| Tested | Result |
|---|---|
| Widths 320, 360, 375, 768, 1280, and a phone on its side (740 × 360) | Nothing sticks out. All buttons 44 points or more |
| 23 checks of notices, 19 of buttons, code, questions, page from below, typing, less movement | All pass, no errors in the console |
| Letters twice as large | Buttons go under each other, nothing is cut |
| Speed, at normal processor speed | The middle frame 16.7 ms, which is 60 a second. In the last run 2 late frames, the slowest 50 ms, when the list opens |
| Speed, processor slowed 4 and 6 times | The middle frame stays 16.7 ms, but **the first frames come late, up to 0.38 s**, and up to 21 frames in one swipe. The PC was fully busy with other work then, so these numbers are too bad, and I cannot say by how much |

**Not tested:** a real phone of any kind, Safari, Firefox, TalkBack, VoiceOver, vibration, Instagram's own browser. And no person has used it yet.

Only planned, not in the try-out: card to page, pull to refresh, swipe on a row, photo upload, date and hour, plus and minus, the moods of the pet.

If the first frames are late on a real phone too: build only the first three notices, and the others when the list opens.

## 8. What changes in the older files

Your new wishes come first. These lines in older files are now different:

| File | Was | Now |
|---|---|---|
| [1](1-look.md#motion), [2](2-colour-pictures-movement.md#7-movement) | A press shrinks to 97% in 0.1 to 0.12 s | 94% for small things, 97% for wide buttons. 90 ms down, 0.35 s back |
| [1](1-look.md#motion) | A page from below takes 0.28 s | 0.5 s until it rests. It is in place after 0.14 s, so it feels faster, not slower |
| [3](3-apple-rules.md#7-moments), [4](4-glass.md#rules-for-every-movement) | Vibration only for "Mark ready" | Also for a wrong code and for danger |
| [2](2-colour-pictures-movement.md#1-the-rule-90-calm-10-in-colour) | What you tap is blue | One exception: the button that **finishes** something is green, as in your picture ("Mark as done") |
| [2](2-colour-pictures-movement.md#3-the-main-button) | One main button on a screen | A notice may bring a second one, for as long as it is there |
| [5](5-phone-web-app.md#1-sizes-of-words) | Words on buttons are 16 on the phone | 14 inside a notice. Otherwise two buttons do not fit side by side on 360 |

## 9. Not decided

1. Is a bounce of 13% right for a shop owner of 45, or too playful? Show both to the five bakers.
2. Sound for a new order: off at the start, as here, or asked on the first day?
3. Should "Mark ready" on the page turn green too, or only in a notice? In the try-out it is blue and turns green when it is done.
