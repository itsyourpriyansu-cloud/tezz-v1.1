# 12. The web app: sizes, browser bars and the home screen

Decided by you on 31 December 2026: TheZeroApp will be a **PWA**, a web app. People open it in the phone's browser, and whoever comes often puts it on the home screen. So the phone screens are drawn inside a real browser, with smaller words. Drawn in Brilliant, project test 2. **Nothing here is built**, except where it says so.

"Read" means the source was read. Nobody has tested any of this on a real phone yet.

## 1. Sizes of words

The browser takes a part of the height, so the phone gets its own smaller sizes. The font and the two weights stay: Geist, 400 and 600.

| Used for | Phone, size / line | Tablet and laptop |
|---|---|---|
| Name of the page, big amounts | **24 / 30** | 28 / 34 |
| Head of a card, a price | **18 / 24** | 20 / 25 |
| Words, names in a row, buttons, boxes to type in | **16 / 22** | 17 / 22 |
| Quiet words, choices, List-Day-Week-Month | **14 / 20** | 15 / 20 |
| Tabs, hours, names of days, counts | **12 / 16** | 13 / 18 |

- A box to type in is **never under 16**. An iPhone zooms the page in when it is smaller ([source](https://css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom/)).
- A whole sentence is never under 14. Only labels are 12.
- Main button and boxes 48 high. Tabs 50 high in a bar of 58, icons 22. Everything you can tap is still 44 or more.

## 2. The room that is left

| Where | What the browser takes | How sure |
|---|---|---|
| Chrome on Android | 56 on top. It goes away when you scroll down | High, from Chrome's own code |
| Chrome's newer look | 56 on top and 56 at the bottom | Medium. [One report](https://piunikaweb.com/2026/12/14/chrome-android-bottom-toolbar-turn-off/) says it reached everybody in December 2026, not checked for India |
| Safari on iPhone | 98 at the bottom, on a phone of 390 × 844 that leaves 699 | High |
| Instagram's own browser | A bar on top | **Not known.** Drawn as 56, which is a guess |
| On the home screen | Nothing. Only the clock and the home line stay | High |

- In India 95 of 100 phones are Android, 91 of 100 use Chrome, and the most common screen is **360 × 800** ([StatCounter, November 2026](https://gs.statcounter.com/screen-resolution-stats/mobile/india)). So that size with the newer Chrome is the tightest test. It is drawn on canvas 7, board 5.
- Chrome paints its bar in our colour only when the colour is not too pale. Our paper is too pale, so the bar stays Chrome's own.
- Heights in code: use `svh` for what must always fit, and `env(safe-area-inset-bottom)` for the bars at the bottom.
- The one answer of a page stands in the first view. That is why the photo of an item is 256 high now, not 400, and 188 when the page has less than 700 of height: "Ready from" shows without scrolling.

### What four reviews of 244 phones taught us (31 December 2026)

- The page fades out **before** the tabs and the bottom button. No words shine through them. Real glass stays for buttons on a photo.
- The home line of the phone never lies on words.
- A day, a time and the last two words of a heading stay on one line: "Sat 9 Jan", "4 to 5 PM". In code: a space that does not break, and `text-wrap: balance`.
- A long page from below keeps its handle and its name on top while it scrolls inside. A short one stands at the bottom.
- One number, everywhere: the count on Inbox, the room of a day and the money are the same on every screen.

## 3. Putting it on the home screen

| Who | When we offer it | How |
|---|---|---|
| Seller | Once, after the first order. Later under Shop, Settings | Android: one button. iPhone: three steps by hand, a page cannot do it itself |
| Buyer | One quiet card after an order. **Never before paying, never inside Instagram** | The same |

- Reason to give the seller: "you hear about new orders". On an iPhone alerts work **only** after it is on the home screen ([source](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
- Order on an iPhone: add, open it from there, sign in again, then "Turn on alerts".
- A buyer signs in first. On an iPhone the new app starts empty, so orders without a sign-in would seem lost ([source](https://webkit.org/tracking-prevention/)).
- "Not now" is remembered.
- An installed app has no browser "back", so every inner page keeps its own back button.

## 4. Inside Instagram

Many buyers come from a post, and Instagram opens the page in its own browser. The biggest risk is money: on an iPhone some of these browsers do not open UPI apps, and show no error ([Cashfree](https://www.cashfree.com/docs/payments/manage/payment-methods/upi-intent)). So the pay page has a way out: "No payment app opened?", with the steps to open the page in the real browser, a link to copy, and the UPI name to copy.

## 5. What the app has today

| There already | Missing |
|---|---|
| Two app descriptions, one for sellers and one for buyers, with icons | A service worker: needed to open without internet and for alerts |
| Boxes at 16, room for the home line at the bottom | Sending alerts |
| An install button, only on the buyer's Account page | The offer for sellers, and the steps for iPhone |
| "No internet" on top of the page | The way out of Instagram on the pay page |

## 6. To check on real phones

1. A UPI payment from inside Instagram, on Android and on iPhone.
2. Adding a photo from inside Instagram.
3. How high Instagram's bar is.
4. Whether Android offers to install without a service worker. Google's own pages disagree.
5. The top and bottom edges of the installed app on an iPhone.
