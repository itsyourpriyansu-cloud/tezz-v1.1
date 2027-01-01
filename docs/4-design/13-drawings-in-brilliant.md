# 11. The final look, and what is left for Antigravity

Written 31 December 2026, changed the same day. **Design only. No code.**

**What changed:** you asked Claude to finish the first final look now, without pictures. It is drawn in Brilliant, project **test 2**, right beside each wireframe, with its states. So Antigravity no longer draws the screens. **Its job is now the pictures.** Sections 2 to 7 are the measures the final look was drawn with, and they stay the rule for both.

| Canvas | Inside |
|---|---|
| `1 Map and rules` | Both roads, rules, three sizes |
| `2 Buyer phone`, `3 Buyer tablet`, `4 Buyer laptop` | 27 buyer screens each: wireframe, final look, states |
| The same three names with `, by kind` | The item and the order for nine kinds of shop |
| `5 Calendar phone`, `tablet`, `laptop` | Seller screens S1 to S15 |
| `6 Seller phone`, `tablet`, `laptop` | Seller screens S16 to S38: opening a shop, inbox, prices, items, Excel, automatic replies, money, settings |
| `8 Buyer, more phone`, `tablet`, `laptop` | Buyer screens 27 to 56: booking a time, files, courses, account and pages without a shop |
| `9 Seller, more phone`, `tablet`, `laptop` | Seller screens S39 to S70: a salon's day, services, people, courses, the rest of shop and settings, marking ready and handing over |
| `10 Our desk phone`, `tablet`, `laptop` | A1 to A12, only for us |
| `12 Flow map phone`, `tablet`, `laptop` | S87 and S88: what happens under one post, with every state ([file 17](17-flow-map.md)). No wireframes, the try-out takes their place |
| `7 Parts and interactions` | Every part in every state, movements frame by frame, real glass, dark, the smallest and the most common phone, Hindi, the web app in five browsers, the mouse |

> **Changed again on 31 December 2026: the 3D pictures are finished too.** Claude made 47 of them and three pets, so section 2 "3D pictures" is only history. **What is left for Antigravity: the photos** (food, gifts, clothes), and only if you do not have real ones. The colours are now those of [file 13](2-colour-pictures-movement.md), not black and grey.

**The way of working now:** wireframes and final look by Claude, pictures by Antigravity, you say yes, then Claude builds it in code in a new folder.

**How to use it:** open Antigravity with the Brilliant connection on, and give it everything below the line.

---

# TASK: the pictures for TheZeroApp

You make pictures for finished screens. The road, the words, the sizes and the look are decided.

- **Project:** `C:\Users\priyansu\Brilliant\test 2`. Work only here.
- **Never change** canvases `1` to `10`, `main`, the project `test-1`, or anything in `C:\Users\priyansu\Downloads\pv2`. They are read only for you.
- **Make:** `11 Pictures`. The places are named in the final screens: `3D place: gift box (picture later)` and `Photo place: ... (picture later)`.

## 1. Read first, in this order

| | File | For |
|---|---|---|
| 1 | Brilliant, `1 Map and rules` | Both roads, the first gradient and 3D rules, three sizes, small states. For the look, the final screens count |
| 2 | Brilliant, `2 Buyer phone`, the frames named `final` | Where the pictures sit |
| 3 | Brilliant, `5 Calendar phone`, S1 and S15 | The seller's two pictures |
| 4 | `pv2\ux\10-buyer-content-and-metrics.md` | What each screen must say, how long words may be, what is counted |
| 5 | `pv2\blueprint\54-calendar.md`, sections 1 to 3 | What the calendar shows and who may move what |
| 6 | `pv2\ux\08-glass-and-interactions.md` | Glass, the moving bar, touch |
| 7 | `pv2\ux\06-apple-rules.md`, `pv2\ux\07-state-review.md` | Apple's rules, every state of every part |

If two disagree: this brief first, then the wireframes, then file 10, then the rest. **Say it in your report. Do not guess silently.**

The white note above each wireframe (job, main button, goes to, we count) is for you. It is not part of the screen.

## 2. The look

Black, white and warm grey. Calm like a well-kept desk. The full rules: `pv2\ux\04-design-system.md`, the first section. The shop's photos carry the colour. If a thing can go and nobody misses it, take it out.

| Part | Value |
|---|---|
| Letters | **Geist Sans**, 400 and 600 only. Hindi and Telugu: Noto Sans Devanagari and Noto Sans Telugu. Same-width figures for amounts and hours |
| Sizes / line | Tablet and laptop: 28/34, 20/25, 17/22, 15/20, 13/18. Phone: 24/30, 18/24, 16/22, 14/20, 12/16 ([why](5-phone-web-app.md#1-sizes-of-words)). Nothing else |
| Page, card, groove, fill | `#F6F5F4`, `#FFFFFF`, `#EEECE9`, `#F1F0EE` |
| Words, quiet words | `#1A1918`, `#615D59` |
| Gaps | 4, 8, 12, 16, 24, 32 |
| Corners | 24 cards, 28 sheets, 18 grooves, 16 main button, 14 small buttons and choices, 12 photos. Smooth corners |
| Touch | 44 at least. Main button 50, row 60 |
| Shadow | One soft shadow, only under things that float |
| Icons | Phosphor, 22 to 24. Fill for things and the open tab, Regular for actions |

**Not decided, do not design it:** the logo. The main button is black, as **one variable named `action`**.

**First step on this computer:** Brilliant does not know Geist yet and shows another font in its place. Install the Geist `.ttf` files from the [official Geist project](https://github.com/vercel/geist-font) with the command "Install Font Files". Check it on one title before you draw. If you cannot, stop and say so.

### The one important card

A white card on a small stack of paper, with a groove inside for the words and the picture. One on a screen at most. The wireframes still show it as a warm or cool card: the final look counts.

### 3D pictures

17 pictures, one family. The wireframes show a dashed box with the name.

> **Style line, the same for all:** one single object, black and dark grey with a soft satin shine and a few white or light warm grey parts, no other colour, rounded edges, made to sit in a white circle on warm light grey, seen from the front and 30 degrees above, one soft light from the top left, a small soft shadow under it, clear background, centred, 12% free space around. No people, no hands, no words, no letters, no logo, no brand.

| File | Object line | Used on |
|---|---|---|
| `gift-box` | a square gift box with a wide ribbon, lid slightly open | Personalised gifts, S1, 09, 11, 23 |
| `sewing-machine` | a small round old sewing machine with a piece of plain cloth | Custom clothing |
| `folded-saree` | a neatly folded saree with a broad woven border | Sarees and ready-made |
| `bangles` | three bangles standing against each other | Jewellery |
| `name-plate` | a small wooden door plate, blank, with a leaf | Home decor and art |
| `crochet-bunny` | a sitting crochet bunny, plain | Handmade toys |
| `tote-bag` | a standing cloth bag with two handles | Bags and footwear |
| `jar-candle` | a lit candle in a glass jar | Candles and fragrance |
| `cake` | a small round cake with one candle, plain | Bakery and home food |
| `calendar` | a thick desk calendar page, empty squares, one square raised | 03, 18, S15 |
| `clock` | a round table clock without numbers | 07 |
| `envelope` | a closed envelope, thick paper | 21 |
| `price-tag` | a price tag on a string, blank | 22 |
| `ribbon` | a loose ribbon bow | 12 |
| `key` | a simple rounded key | 13, 24 |
| `parcel` | a taped cardboard parcel | 14 |
| `star` | a soft thick five-pointed star | 15 |

- Shown at 80 on phone, 88 on tablet, 120 on laptop. Under 360 wide: 64.
- WebP, clear background, 2x and 3x, under 40 KB each. Its place is kept before it loads.
- It stands still. It only decorates, so the words must work without it.
- Make all 17 **in one session**, then look at them side by side. Redo any that looks like another family.
- A 3D object never stands for the thing being sold. That is always a photo.

### Glass

Only for things that float: the tab bar, the round button with the pet, buttons on a photo. White at 62%, blur 20, thin light edge, content fades just before it. Two at once at most. Details: file 08.

## 3. Three sizes

| | Phone | Tablet | Laptop |
|---|---|---|---|
| Width | up to 599 | 600 to 1023 | 1024 and more |
| Draw at | 390 × 844, inside a phone with the browser bar ([file 12](5-phone-web-app.md)) | 834 × 1112 | 1440 × 900, content 1120 |
| Edge, gap | 16, 16 | 24, 24 | 32, 32 |
| Columns | One | Open + 304 | Open + 392 |
| Main button | Bar at the bottom | Right column, stays in view | Right column, stays in view |
| Small question | Sheet from the bottom | Window, 520 | Window, 520 |
| Navigation | Glass bar at the bottom | Links at the top | Links at the top |
| Calendar week | List of seven days | Seven columns | Seven columns |
| An opened order | Its own page | Beside the day | Beside the whole week |

- Longer than the screen? Make the frame longer. Never squeeze.
- The phone must also work at **320**. Draw 03, 05, 06 and S3 at 320 too.
- Show what the finger does on the phone and the mouse on the laptop. Nothing may appear only when the mouse is over it.

## 4. The calendar

Make it feel like Google Calendar in its ease, not in its looks.

- **A kind is never a shade alone.** Shade, icon and word together.

| Kind | Fill | Icon |
|---|---|---|
| To make | `#E9E6E1` | `gift`, or the kind of shop's own |
| Hand over, send | White, 1 px `#C9C5C0` | `bag`, `package` |
| Visit, answer awaited | `#F6F5F4`, line | `user-circle`, `clock` |
| My own task | `#F1F0EE` | `square`, done: `check-square` filled |
| Price to give | White, 1 px line | `tag` |
| Closed, not free, busy in Google | `#F1F0EE`, broken line | `prohibit` |

- These are flat. **No stacked card on Day, Week, Month or an opened order.** S1 and S15 have one.
- The chosen one has a 2 px ink edge. Today is an ink square with white words. Now is a thin line with a dot.
- "7 of 8" is always there in words. The thin bar only helps.
- Never on the grid: allergy, address, phone, exact words. Only inside.
- Draw the moment of dragging "To make" to another day on tablet and laptop: the lifted entry, the days with room, a full day. **"Hand over" cannot be dragged.** It opens S10.
- On the phone nothing needs dragging. "Move" does it.

## 5. Parts

Drawn on canvas `7 Parts and interactions`. The list, for the code:

| Part | States |
|---|---|
| Main, quiet, text button | Normal, pressed, focus, waiting, off |
| Round button | Normal, pressed, on a photo |
| Choice pill, day pill, hour pill | Normal, chosen, full, focus |
| Text box, big box, phone and code boxes | Empty, focus, filled, error, off |
| Row with icon, title, second line | Normal, pressed, with a count |
| Card, important card on its stack | With and without picture, short and longest words |
| Item card | Photo, no photo yet, sold out, saved |
| Fact line, bill, total | One and two payments, money back |
| Steps | Done, now, coming, stopped |
| Sheet and window | Short, long with scrolling |
| Note, short message with Undo | Info, needs you, no internet |
| Bubbles, writing box | Buyer, shop, waiting, not sent |
| Tab bar, top bar, switch List to Month | Each tab open, bar small while scrolling |
| Calendar entry, day head, month square, hour line | All kinds, done, late, chosen, lifted |
| Waiting shapes | One for each layout |

Light and dark for every part. For dark: page `#121110`, card `#1F1E1C`, groove `#171614`, fill `#2A2826`, line `#34322F`, words `#F3F1EE`, quiet `#A8A29B`. The main button turns light, `#FFFFFF` to `#DEDAD4`, with dark words. Eight screens are drawn in dark on canvas 7. 

## 6. The words

- **Copy every word from the wireframe.** Do not shorten, improve or add.
- Buttons say what happens. Never OK, Submit, Confirm.
- Days as "Sat 9 Jan", hours as "4 to 5 PM", money as "₹1,600".
- No emoji.
- Draw 03, 05, 09 and S3 once more on the phone with Hindi words, to see if they fit. Mark them "sample, to be translated by a person".

## 7. Never

Countdown clocks. "Only 2 left" or "5 people are looking". Coins, streaks, a platform fee. Fake reviews, numbers or logos. Ticked boxes the buyer did not tick. A "Yes" brighter than "No" on 18. More than one filled button. Sideways scrolling. Grey words on a gradient. Words inside a picture. A photo that looks like a real product made up by a computer without the mark "sample photo". A sign-in wall before buying. Zee in a buyer's payment or form. Another app's name or look.

## 8. So that it can be built

- Frame names stay as in the wireframes: `05 Your order · Phone 390`, `S3 Day · Tablet 834`.
- Every frame uses automatic layout. Nothing placed by hand, except entries on the hours grid.
- Colours, sizes, gaps and corners are variables, with the names of section 2.
- Layers have plain names: `Main button`, `Row Wed 6`. No `Frame 182`.
- One component, one name, the same on all sizes.
- Photos: free to use for business, with the source in the layer name.

## 9. Order of work

1. The 17 pictures of section 2, in one session, side by side on `11 Pictures`.
2. Copy the final phone frames 02, 03, 09, 11 and S1 to `11 Pictures`, and put the pictures in there.
3. **Stop.** Write the report and wait for the owner's yes.

## 10. Check, and report

- [ ] Nothing in canvases 1 to 10 changed
- [ ] The 17 pictures look like one family, each under 40 KB
- [ ] They sit well in the white circle of the important card, at 80, 120 and 64
- [ ] No words, people, logos or brands in them
- [ ] Every photo is marked "sample photo", with its source

Report in short: what is done, what you changed and why, and what you could not do. **Do not write "done" for something you did not look at.**
