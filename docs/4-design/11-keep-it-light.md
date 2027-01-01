# 14. Keep it light

Written 31 December 2026. **A plan with measured numbers. Nothing is built.** It answers one question: how do we keep colour, glass, 3D pictures and the pet, without a slow page on a buyer's cheap phone?

**Short answer:** the look costs almost nothing if we send the right size, once, and only when it is needed. A first visit fits in **about 150 KB**. A page with one big photo is heavier than our whole design.

## 1. What things weigh, measured here

| Thing | Today | In the new app | How |
|---|---|---|---|
| Letters | 165 KB (`manrope.ttf`) | 68 KB, aim 30 KB | Geist as WOFF2, measured with all its weights. We use two, and few signs, so it can shrink. Hindi and Telugu load only when they are on the page |
| Buyer's code | 104 KB, as sent by our own server | 31 KB | Pressed small (gzip) by the server. Measured |
| Shared code and styles | 93 KB | 27 KB | The same. Measured |
| Seller's code | 172 KB | 51 KB, in 4 parts | The same, and each tab loads its own part |
| One 3D picture, small (88 px) | | **2.3 KB** | AVIF. As WebP 2.8 KB |
| One 3D picture on the main card (184 px) | | **4.5 KB** | AVIF. As WebP 6.1 KB |
| One 3D picture, large (280 px) | | **6.7 KB** | AVIF. As WebP 9.5 KB |
| The coloured buttons, folders and mist | | About 2 KB | Drawn by the style sheet. No pictures at all |

The picture weights are the middle of 13 of our own finished pictures. Nobody will see a difference in quality at these settings, because each picture is sent at double the size it is shown.

`server.ts` sends files without pressing them small. If the proxy in front does not do it either, this is the biggest and cheapest win of all: about 250 KB less on a first visit. I did not check the proxy on the demo.

## 2. The limits. A page that breaks one does not go out

| | Limit | Why this number |
|---|---|---|
| First visit of a buyer, without the shop's photos | 150 KB | [Advice for 2026](https://infrequently.org/2025/11/performance-inequality-gap-2026/) allows far more, 1.2 to 2 MB in 3 seconds. But that is for a middle phone. Cheap ones are much slower, and their chips have hardly improved since 2022 |
| Code in that visit | 60 KB pressed | Code is the most expensive part on a slow phone |
| The shop's photos on the first screen | 120 KB together | One large one, the rest later |
| 3D pictures on one screen | 3, together 20 KB | More would also look busy |
| The biggest thing is visible | 2.5 s or less | [Google's line for "good"](https://web.dev/articles/defining-core-web-vitals-thresholds), for 75 of 100 visits |
| A tap is answered | 200 ms or less | The same |
| The page jumps while loading | 0.1 or less | The same |
| Things that move at once | 1 | Our own rule |

## 3. Nine rules

1. **One picture, three sizes.** 88, 184 and 280 px, as AVIF with WebP behind it. The phone picks. [Over 90 of 100 browsers read AVIF](https://caniuse.com/avif), the rest get WebP.
2. **Each picture has its place reserved**, with width and height written down. Nothing jumps.
3. **Only the first screen loads at once.** The main photo gets [`fetchpriority="high"`](https://web.dev/articles/fetch-priority). Everything below waits until you scroll near it (`loading="lazy"`).
4. **Loaded once, kept for a year.** A file's name changes when its content changes, so the phone [never asks again](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control) (`max-age=31536000, immutable`). The second visit loads only words and prices.
5. **Colour is a rule, not a picture.** Buttons, grooves, folders, mist and dots are drawn by CSS. The seller's colour changes one line at the top of the page.
6. **The dots are one small pattern** (`radial-gradient`) that fades with a mask. The folder's notch is one short shape.
7. **Only two things may move: place and see-through** (`transform`, `opacity`). The phone's graphics chip does that alone. A shadow never moves: hover fades in a second layer. [Blur is slow to paint](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas).
8. **Real glass (blur) only on the bar at the foot**, and not on weak phones. There it is plain, almost white paper. Nobody misses it.
9. **Long lists sleep.** What is off the screen is not drawn ([`content-visibility: auto`](https://web.dev/articles/content-visibility)). In Google's own example, drawing fell from 232 to 30 ms.

## 4. The pet and the confetti

| | How | Weight |
|---|---|---|
| Pet in the bar | One small face and one with closed eyes. It breathes and blinks by CSS | 7 KB, measured |
| Pet, large | One picture for a mood, loaded when that mood first happens | 10 to 14 KB each, measured |
| Other two pets | Never loaded, until the seller opens the picker | 0 |
| Confetti | 24 small CSS shapes, for 1.2 seconds, then removed | Under 1 KB of code |
| Video, Lottie or a 3D engine | **Not used.** They need their own player, which weighs more than all our pictures together, and keep the phone warm | 0 |

**A buyer never loads the pet.** It is the seller's helper.

Everything stops when the page is hidden, when the phone asks for less movement, and while somebody types or pays.

## 5. Weak phones get a calmer version by themselves

If the phone has 2 GB of memory or less, or "save data" is on:

- no blur and no mist
- the picture at 88 px only
- the pet stands still, confetti is one soft flash
- the same words, buttons and colours. Nothing is missing

## 6. How it is watched

- **Before each release:** a test adds up the files of five pages (shop, item, order, seller's Today, inbox). Over the limit means it does not go out.
- **After it:** each page measures its own three times (seen, answered, jumped) and sends only the numbers. No names. We look at the slowest 25 of 100, not at the average.
- **By hand:** once for each release on one real cheap phone, inside Instagram, on mobile data.

## 7. In this order, when the build starts

1. Press files small, and give them names that change with the content. Half a day, and the biggest win.
2. Letters as WOFF2, cut to what is used.
3. A script that makes the three sizes of all pictures.
4. Seller's code in parts.
5. The size test, so it stays that way.

No new service and no monthly cost. It runs on the server you already have.

## Not checked

- **Instagram's own browser.** I found no reliable page about its picture formats. That is why WebP always stands behind AVIF. Try it on a real phone first.
- The 30 KB for the letters is an aim. 68 KB is what the file weighs today.
- The numbers of real buyers. We have none yet.
