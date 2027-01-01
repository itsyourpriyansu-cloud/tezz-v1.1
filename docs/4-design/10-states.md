# 7. The state review

> **Where this file says "Zee", read "your helper".** It is now a cat, a lion or a dog that the seller picks and names. The cat Mimi is the start. See [file 15](9-your-helper.md).

A part is finished only when **all its states** are drawn, checked and tried. This is the list to work from.

**How to mark:** `D` drawn in preview.html (old folder, `ux/preview.html`) · `C` checked by numbers (size, contrast) · `P` tried by real people on real phones · `–` still to do.

**The road of each part:** Grey sketch → Drawn, all states → Checked → Tried by five people → Approved → Built → Looked at again after 30 days. A part may not skip a step. "Approved" is yours alone.

## Glass

| State | What must be true | Now |
|---|---|---|
| Over a plain page | The bar can still be told from the page | D |
| Over a photo | All names readable | D C |
| Each kind: regular, clear, clear with dark layer, tinted, none | Used only where [file 8](4-glass.md) allows | D C |
| Bar: at rest, lens sliding, held, dragged, let go between two tabs | The nearest tab opens, one tab is always marked | D C |
| Bar: tapped again while the lens still slides | Goes to the last tap | – |
| Less motion is on | The lens jumps | D |
| Dark | Readable, and the light edge is soft | D C |
| "Less see-through" is on | Solid | D |
| "More contrast" is on | Solid, with a clear outline | D |
| Blur not possible, or slow | Solid, nothing moves out of place | D |
| Scrolling down, small bar | Open tab only | D, later |
| Keyboard open | The bar goes away, the text box sits on the keyboard | D |
| A sheet is open | The bar is behind the shade | D |

## Interactions

| State | What must be true | Now |
|---|---|---|
| Pressed, slid off | Nothing happens after sliding off | D |
| Menu: opening, open, closed by tap outside or Escape | The finger or keyboard returns to the button | D C |
| Pull page: half, full, closed, pulled too far | Rests at the nearest stop | D |
| Row: closed, swiped, let go too early | Goes back by itself | D |
| Each one without any gesture | A plain tap or key does the same | D |
| Each one on a cheap phone | No stutter | – |

## App icon

| State | What must be true | Now |
|---|---|---|
| Default, dark | Same shape, known at once | D |
| Clear light, clear dark | The zero is still a zero | D, by hand |
| Tinted light, tinted dark | The back half still shows | D, by hand |
| 16, 24, 48, 96 px | Not a blot | D |
| Round cut and soft-square cut on Android | Nothing cut off | – |
| Real glass in Icon Composer | Needs a Mac | – |
| Trade mark search | Nobody else owns it | – |

## Tabs and Zee

| State | What must be true | Now |
|---|---|---|
| Open, closed | Filled and pink, or outline and black | D C |
| With a count | Reads as "Inbox, 5 waiting" to a screen reader | D, spoken name to do |
| More than 99 | "99+" | D C |
| Nothing inside | The tab stays, the page explains | D |
| Zee resting, listening, thinking, answering, cannot answer, offline | Six clearly different faces, each with words | D |

## Buttons

| State | What must be true | Now |
|---|---|---|
| Normal | 50 high, one filled per screen | D C |
| Pressed | Answers within 100 ms | D |
| Reached by keyboard | Clear ring | D |
| Working | Same width, says what it does: "Sending…" | D |
| Not yet possible | Says why, close by | D |
| Dangerous | Never filled. Dark red words | D C |
| Very long words (Telugu) | Two lines, not cut | D C |

## Text boxes and choices

| State | What must be true | Now |
|---|---|---|
| Empty, typing, filled | The label never vanishes | D |
| Wrong | Message under the box, in words | D C |
| Cannot change | Does not look like a box | D |
| Filled in by the phone (name, number) | Colours stay right | Colours not tried |
| Choice: open, chosen, full | A tick and a word, not only colour | D |
| Switch: off, on, saving, failed | Goes back if it failed, and says so | D |

## A reply

| State | What must be true | Now |
|---|---|---|
| Being written | "Zee is writing", never an empty card | D |
| Ready | Their words and ours, both in full | D |
| Not sure | "Only you can answer this" | D |
| Being edited | Send stays in reach above the keyboard | D |
| Sending, can be stopped | 10 seconds, Undo | D |
| Sent, seen | Time, small and grey | D |
| Offline | Kept, and goes by itself | D |
| Over 24 hours | Copy the words | D |
| New message came meanwhile | Held back | D |
| Several at once, some failed | "6 sent, 2 did not go", and which | D |

## An order

| State | What must be true | Now |
|---|---|---|
| Waiting for payment, paid, to start, in work, ready, handed over | One word, one next button | D |
| Late | Says how late | D |
| Buyer must agree to a new day | Both days shown | D |
| Cancelled, money going back, money returned | Amount and day | D |

## Every page

| State | What must be true | Now |
|---|---|---|
| First visit, nothing there | Why, and one way to begin | D |
| Loading, slow, very slow | Old content, then grey shapes, then words | D |
| Part of it failed | The rest still works | D |
| Offline | Work is kept | D |
| Not allowed | Says who can | D |
| Very much inside (500 rows) | Still quick, search is near | D, speed not tried |

## Try each page under these

| Condition | Values |
|---|---|
| Width | 320, 375, 430, 768, 1440 |
| Letters | Normal, and 200% |
| Language | English, Hindi, Telugu |
| Look | Light, dark, more contrast, less motion |
| Phone | One ₹10,000 Android, one iPhone, in the sun |
| Internet | Good, slow, none |
| Reader | TalkBack and VoiceOver, once for each main job |
| Hand | One hand, wet or floury fingers, left and right |

## The review sheet, one for each part

```text
Part:            Inbox reply
Its one job:     Send a good answer
Main button:     Send
States drawn:    10 of 10    Missing: none
Smallest touch:  44 px       Weakest contrast: 5.1
Longest words:   Telugu, two lines, fits
Apple rule that is bent, and why:  none
Tried by:        0 of 5
Decision:        Change / Approve        By:            Date:
```

**Today's count:** no part has been tried by people yet, so nothing here is approved.

**1 January 2027:** the states that plans 42 to 55 ask for are drawn. The list is in [file 9](6-screens.md#checked-against-plans-42-to-55). Drawn is not approved: the review sheet above is still empty for every part.
