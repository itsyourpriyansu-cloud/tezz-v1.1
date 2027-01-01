# 13. Colour, pictures and movement

Written 31 December 2026, second version. It replaces the plan with eight shop colours. **You asked for three main colours, glassy grooved buttons and 3D pictures in Instagram's colours.** They are in all finished screens in Brilliant, project test 2. No app code is written.

Tap it: colour-preview.html (old folder, `ux/colour-preview.html`).

## 1. The rule: 90 calm, 10 in colour

The page stays warm paper, white cards and black words. Colour gets about a tenth of the screen, and only where it says something. If everything shines, nobody knows where to look.

**Each colour has one meaning, everywhere** (made clearer on 1 January 2027, after your check):

| Colour | Means | Where you see it |
|---|---|---|
| **Blue** | **You can tap it**, and everything about when, where, who and talking | Main button, links, chosen things, plus and minus, calendar sign, chat |
| **Yellow** | **Needs you**, or look at this | To make, a price or question, late, left to pay, a full day |
| **Pink** | **For the buyer**, and happy moments | Goes out, your words, an offer, booked, picked up |
| **Green** | **Money and safe** | Paid, free, done, a promise, a switch that is on |
| **Red** | Stop, wrong, delete | Cancel, not sent, the bin, "Stop everything" |
| **Grey** | Asleep | Settings, closed, hidden, later |

**What you read is black. What you tap is blue.** So nobody has to guess.

| Thing | How it looks |
|---|---|
| The chosen day | Full blue. Only the day, because it is the one big answer on that page |
| Any other chosen thing | Pale blue, a blue edge, a tick, blue words |
| List or Calendar | Raised white with a blue word |
| Pills for state | Pale colour of its meaning, dark word of the same colour, a small sign |
| Notes | Never grey. Blue: good to know. Yellow: wait. Green: a promise. Red: a problem |
| People and shops | The first letter in a soft circle |
| Money | Paid and free green, left to pay yellow, to pay now blue |
| Stars | Gold `#F5B400` |
| Steps of an order | Done green, now blue, later grey |

Colour is never the only sign. An icon and a word always stand with it, because about 1 in 12 men sees colours differently.

## 2. Words on colour

| | Words | Behind | Contrast, 4.5 is needed |
|---|---|---|---|
| Needs you | `#6B4E00` | `#FFF4CC` | 7.0 |
| Can be tapped | `#0A5296` | `#E3F3FF` | 7.0 |
| For the buyer, happy | `#9C1F7D` | `#FFE6F8` | 6.2 |
| Done | `#17653A` | `#E2F5E8` | 6.2 |
| Problem | `#A81E2B` | `#FDE8E8` | 6.2 |

**White words never stand on the bright yellow, blue or pink.** They are too weak there. That is why the button is a deeper blue.

## 3. The main button

Glass, set into a groove. All of it is drawn by code.

| State | What changes |
|---|---|
| Normal | Blue `#0B74D6` to `#0A66BE`, soft light along the top and the foot inside, dots of light at both ends |
| Mouse over it | Brighter, a little more glow below |
| Pressed | Darker, with a shadow inside. It sinks |
| Reached by keyboard | A black ring around it |
| Working | A turning ring and the word for what happens |
| Not yet possible | Flat grey, no light. A line under it says what is missing |
| Deletes something | The same in red. Only on the last step |

**The tick box is drawn by us.** The one in Phosphor has sharp corners, and nothing in this look is sharp. Ours: 24 wide with a corner of 7, blue with a white tick when it is ticked.

One main button on a screen. Everything else is a white one with a thin line.

## 4. The folder

The one most important card on a screen. Its colour says what kind of news it is, its 3D picture stands in the notch, and the papers inside carry the words. At most one on a screen, and none where nothing is most important.

## 5. The 47 pictures

All made here with Blender, so they are yours. One light, one angle, one size, round corners everywhere, Instagram's colours from yellow over pink to violet and blue.

| Group | Pictures |
|---|---|
| What a shop makes (9) | gift, saree, sewing machine, bangles, name plate, bunny, tote bag, candle, cake |
| What happens (17) | gift opened, parcel, clock, calendar, day done, envelope, chat, paper plane, coin, receipt, price tag, bell, ribbon, key, bag, done, repair |
| Good moments (8) | star, trophy, medal, rocket, heart, sparkle, punch card, confetti |
| The shop and the system (13) | shop, sun, moon, people, notebook, video, chart, gauge, shield, lock, search, no internet, broken link |

- **Never smaller than 40 px.** Below that they turn to mud. There, solid Phosphor icons stay.
- **At most 3 on one screen.**
- **Sparkles only on happy pictures.** A failed payment gets no toy: a refund, a complaint or an allergy shows words and a plain sign.
- The files are in pack/ (old folder, `ux/pack`), and the scripts that make them in pack/make/ (old folder, `ux/pack/make`).

## 6. What the seller may change

**Settings, Shop and page, Colour of your shop.** Which of the three colours leads. Blue is the start.

| Changes | Never changes |
|---|---|
| The main button | What yellow, pink, green and red mean |
| Their own messages in a chat | Paying, refunds and problems |
| The soft light on the home screen | Words, corners, icons, the 3D pictures |

A free colour picker stays out: somebody picks a pale one, and their buyers cannot read the button.

## 7. Movement

| Moment | What moves | How long |
|---|---|---|
| A tap on a button | It sinks and comes back | 0.12 s |
| Another tab | The glass lens slides there | 0.45 s |
| Choosing a day | The blue mark slides to it | 0.2 s |
| An order is booked | The picture drops into its folder and settles | 0.6 s, once |
| Picked up, day closed | The gift opens, confetti | 1.2 s, once |
| All replies sent | The paper plane leaves | 0.7 s |

One thing moves at a time. Nothing moves when money goes back or something went wrong. With "less motion" on, things only fade. The pet has its own list: [file 15](9-your-helper.md).

**Your videos come next.** For each one, say what you like in a few words: how fast, how it bounces, or what appears.

## 8. What an honest eye still says

- Colour does not make people pay. It shows them where to look. Whether the screens sell better is something only real buyers can show.
- Shop photos are still grey places. They will bring the most colour of all, and then the folder may need to be calmer.
- Dark mode now has its own twin for each colour (canvas 7, board 4). Nobody has looked at it on a real phone.
