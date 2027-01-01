# 17. The flow map

Written 1 January 2027. Designed, with a working try-out: [flow-map](flow-map/index.html). Drawn in Brilliant on the canvases `12 Flow map phone`, `tablet` and `laptop`. **In the app since the same day**, for Instagram: [the page](../../web/seller/flow.js). There the bar has no microphone, the map has no zoom because it fits, and lines are not curved. What happens behind it stands in [plan 58](../2-system/plans/messages/58-flow-map.md).

**To open it:** in a terminal in this folder, `python -m http.server 8898`, then `http://127.0.0.1:8898/flow-map/index.html`. The switch on top right shows it as a phone. Nothing is sent. On this page a short list of words plays Mark-3.

**Its test:** `node check.mjs` in the folder `flow-map`.

## One flow, two looks

| | Laptop, from 860 wide | Phone and narrow tablet |
|---|---|---|
| The flow | Map, left to right, ways under each other | **Steps**: cards one under the other, ways moved in by a line |
| The whole at once | "All" makes it fit | The switch **Map**: top to bottom, ways side by side, names only so that they stay readable |
| A step opened | On the right, 372 wide, the map stays in sight. Closed, the map has the whole width | A sheet from below, at most 84% high |
| Move and zoom | Drag the ground, Ctrl and wheel, − and + | Finger. No zoom, because it fits the width |
| Helper | Bar at the bottom | The same bar |

Cards are 210 × 124 on the laptop's map, 224 × 62 on the phone's. Six steps fit on 1440 without making them smaller. On a phone the steps are as wide as the screen, so every card is a large button.

## Colours tell who sends

| Sign | Means |
|---|---|
| Blue "By itself" | Goes out alone. You approved these words |
| Yellow "You tap Send" | Mimi writes, and waits |
| Grey "Always on" | The safety step. Cannot be removed |
| Red | Something is wrong, with the reason in words |
| Blue rim and line | The way a message took in "Try it" |

## The screens

- **S87 Flow map.** Its one job: show what happens under one post. Its one button: Read and turn on.
  - *Empty:* the pet, two sentences to tap, and your last posts.
  - *A step open:* your words, blanks to tap in (name, item, price, link), and below it what the buyer reads.
  - *Try it:* write a comment, then an answer. The cards on the way light up.
  - *+:* only what may stand there. Never an error afterwards.
- **S88 Read and turn on.** All texts that go out alone, filled with a real name and price. Button: "These words are right", green. If something is wrong, it lists the faults, and each one opens its step. **A shop helper** sees "Ask the owner" in place of "Read and turn on". The owner then gets a notice that opens this page. Not in the try-out.

## In the helper's chat

The same sentence works in the chat with the helper. It answers with a small card: the name of the post, what it understood as ticks, and three buttons: Open the map, Try it, Undo. **No "turn on" there**, because all words must be read first.

## Words

| Not | But |
|---|---|
| Trigger | Somebody comments |
| Node, block | Step |
| Condition, branch | Way |
| Fallback | Anything else |
| Publish, activate | Read and turn on |
| Delay | Quiet for 4 hours |
