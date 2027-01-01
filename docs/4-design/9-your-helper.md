# 15. Your helper: a cat, a lion or a dog

Written 31 December 2026. **Designed and drawn. No app code.** **See every mood move: helper-preview.html (old folder, `ux/helper-preview.html`).** They also sit in the bar of colour-preview.html (old folder, `ux/colour-preview.html`).

## 1. Who they are

| | Name at the start | Other names we offer | Looks |
|---|---|---|---|
| **Cat** (the start) | **Mimi** | Kittu, Zuzu | Orange fur, pink collar, small bell |
| **Lion** | **Raja** | Leo, Bablu | Golden mane, violet scarf |
| **Dog** | **Bruno** | Golu, Tuffy | Brown ears, blue scarf |

The name "Zee" goes. In all drawings it says "Mimi" now.

**Why these names:** two short sounds, easy in Hindi, Telugu and English, and easy to hear for the microphone. Raja means king, which every Indian language knows, and [Bruno is among the most loved dog names in India](https://supertails.com/blogs/pet-parenting/most-popular-dog-names-in-india-2026). **No food and no jewellery**, although Laddu, Biscuit and Moti are sweet names: a baker who says "make 20 laddu" must not wake up the helper.

**Not Sheru.** It was my first idea for the lion, but [Sheru Bhai is a viral AI lion on Instagram](https://www.thehansindia.com/tech/sheru-bhai-the-ai-star-1149176) since late 2026. Ours would look like a copy.

I searched the web for another seller's helper called Mimi and found none. **This is not a check of trade marks.** Do that before the name goes on an advert.

## 2. Where the pet is, and where it never is

| Yes | Never |
|---|---|
| Its face in the glass button, on every seller page | **On a buyer's page.** A buyer talks to the shop, not to a pet |
| Large, when you ask it something | Beside a refund, a failed payment, a complaint, an allergy |
| Small moments: the first hello of the day, day closed, shop opened | Inside a list, or twice on one screen |
| Empty pages, once | On our own desk. There it says "AI", because every shop has another name |

**The pet never says it sent something by itself.** "Mimi wrote this. You send it." stays under every reply.

**It says once that it is a computer.** On the first day and in Help: "Mimi is a computer helper. It can get a day, a price or the tone wrong."

## 3. Choosing and naming

**Settings, Your helper** (screen S71).

- Three pets, side by side. A blue line and a tick show the chosen one.
- A name of your own, up to 12 letters, in any Indian script. Or one of three we offer.
- "Moves a little", on or off.
- The face changes on every page at once. **What it knows stays the same.** The pet is only the clothes, the brain is one.

**Names that do not work:** companies (Instagram, WhatsApp, Meta), "admin", "support", "bank", and rude words. The page says why, and keeps what you typed.

Only the owner changes it. Helpers of the shop see the same pet.

## 4. Moods, and how each one moves

Only two things move: the place, and how see-through it is. Both are easy for a cheap phone. Every mood also has words, so nobody has to guess a face.

| Mood | When | Movement | Rank |
|---|---|---|---|
| **Resting** | Nothing to do | Breathes three times, 3.2 s each, then stands still. Blinks every 3 to 6 s, seven times at most | 0 |
| **Hello** | First visit, or good morning | Swings with one paw up, 0.9 s, once | 1 |
| **Thinking** | Question sent, no answer after 0.4 s | Slow swing of the head, 2.6 s a round | 1 |
| **Writing** | A reply is being written | A tiny nod, 0.7 s a round | 1 |
| **Found it** | The answer is there | One hop, 0.4 s | 2 |
| **Money came** | An order is paid | One hop, then two soft swings | 2 |
| **Celebrating** | First order, day closed, shop opened, 10, 50 or 100 orders | High hop, four small ones, with confetti | 2 |
| **Waiting** | A message waits for your Send | Lifts up, then a slow swing, 4 s a round | 2 |
| **Not sure** | It did not understand | Tilts its head, 0.5 s, once | 2 |
| **Asleep** | No internet, or the shop has a break | Breathes slowly, 4.6 s a round, eyes closed | 2 |
| **Listening** | You tapped the microphone | Leans in and stays there, as long as you speak | 3 |
| **Sorry** | Our mistake | Sinks a little and stays. No hop, no confetti | 3 |
| **Careful** | An amount, a day or a word looks wrong | One short shake, 0.4 s | 3 |

"Waiting" uses the picture of thinking, "Careful" the one of not sure. So 11 pictures make 13 moods.

**From one mood to the next:** the new picture fades in over the old one in 0.14 seconds, so the pet is never half gone. **A higher rank may interrupt at once. A calmer mood waits** until the present one was seen for 0.6 seconds. So "Sorry" is never lost behind a happy hop. After 3.5 to 6 seconds a finished mood goes back to resting.

**Only one pet moves on a screen.** If a large one is there, the one in the bar stands still.

**It stands still** while you type or pay, when the page is not on the screen, when "Moves a little" is off, and when the phone asks for less motion. Then only the face changes.

## 5. How heavy it is

Pictures, no video and no 3D engine. Measured: 7 KB for the two faces in the button, 10 to 14 KB for a large mood, loaded when it first happens. Fur costs more than smooth things. The other two pets are loaded only when you open the picker. More in [file 14](11-keep-it-light.md).

## 6. For the build

Two new values for a shop: which pet, and its name. The name is checked on the server too: 1 to 12 letters, no signs that belong to code, not on the list of forbidden ones. It is shown as plain words, and it is **never** put into the instructions for the AI. Otherwise somebody could give an order in place of a name.

The spoken "Hey Mimi" is **not** planned. The microphone opens only when you tap it, and closes when you tap again or after 30 seconds ([plan 55](../2-system/plans/messages/55-replies-offers-and-voice.md)).

## 7. Not decided, not checked

- Which of the three you like best as the start. I chose the cat, because its face is the softest. The one who drew them prefers the lion: its mane is the clearest shape when small. Also, [some people in India see a black cat on the road as bad luck](https://www.wikiwand.com/en/Superstition_in_India). Ours is orange, and I found nothing about brands and this belief. Ask the five sellers about that too.
- "Waiting" and "Careful" have no picture of their own yet, so the words beside them do the work.
- Ears, paws and tail do not move apart from the body. That would need layers, and more weight.
- Whether sellers find it friendly or childish. A salon owner of 45 may prefer it still. **Ask five sellers** before it goes into adverts.
- Trade marks, see above.
