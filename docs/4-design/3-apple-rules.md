# 6. Apple's rules, for our app

> **Where this file says "Zee", read "your helper".** It is now a cat, a lion or a dog that the seller picks and names. The cat Mimi is the start. See [file 15](9-your-helper.md).

Our design follows [Apple's Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/), above all **Liquid Glass** and the **Icon Composer** way of drawing an icon. This page says, in our own words, what each guideline asks and what we do. Read on 31 December 2026 from Apple's pages. When this page and another file in this folder disagree, **this page wins**, except for the black, white and warm grey look, which you decided afterwards ([file 4](1-look.md#the-look-now)).

How to see it: preview.html (old folder, `ux/preview.html`). What to check: [07, the state review](10-states.md).

## Three facts to know first

1. **We are a web app, so Apple's real glass is not available to us.** Apple's system draws it only for apps made with its own tools. We make a close, honest version: see-through, blurred, with a light edge. The bending of light at the edges is left out.
2. **Icon Composer runs only on a Mac with [macOS 26.4 or later](https://developer.apple.com/icon-composer/).** Your PC runs Windows. Our logo is already cut into layers for it, so anybody with a Mac can finish it. It is needed only when you put an app in Apple's App Store.
3. **Apple's symbols and font are not free for all use.** Apple forbids its symbols, [and anything confusingly similar, in logos and app icons](https://developer.apple.com/design/human-interface-guidelines/sf-symbols). Its San Francisco font may be used [only in software for Apple's own systems](https://developer.apple.com/fonts/). So we use Phosphor icons and Geist.

## The eight principles

Apple [brought these back in June 2026](https://developer.apple.com/design/human-interface-guidelines/design-principles).

| Principle | For us |
|---|---|
| Purpose | Answer buyers, make orders, get paid. Nothing else on Today |
| Agency | The seller sends. Every step can be left, and most can be undone |
| Responsibility | Say what we collect and why. Say that Zee is AI |
| Familiarity | A chat looks like a chat, and an order like a page in an order book |
| Flexibility | Voice, touch and keyboard. Hindi, Telugu, English. Small phone to laptop |
| Simplicity | "Not the same as minimalism": keep what matters close, let the rest fall away |
| Craft | All states drawn, and tried on real phones |
| Delight | A smile at the first order. Never decoration in the middle of work |

## 1. Icons

Source: [Icons](https://developer.apple.com/design/human-interface-guidelines/icons), the page you sent.

| Apple asks | We do | Today |
|---|---|---|
| One simple idea, known at a glance | One picture for one meaning, on every screen | Mostly yes |
| Same size, detail, line weight and view across all icons | Phosphor Regular, 24 px, all of them | One line weight for 46 hand-drawn shapes. The figure of Zee does not match them |
| Line weight close to the words beside it | Regular icon with weight 400 words, Bold icon with 600 | Not checked before |
| Move an uneven icon until it *looks* centred | Check Send, Play and Back by eye, inside the button | Not checked |
| A separate "selected" picture only where needed | Filled only on the open tab | Colour and a pale box |
| Pictures everybody understands, no assumed gender | No hands, no faces of people, no letters inside icons | Yes |
| Words inside an icon only when essential | None. ₹ only for money | Yes |
| Vector files | Phosphor's own files (old folder, `ux/phosphor`), not redrawn | Yes, but drawn by hand |
| A hidden name for each icon, read by screen readers | A name if it stands alone, silent beside words | Built in (`web/ui.js`) |
| No pictures of Apple devices | A plain phone shape | Yes |

**Standard meanings.** Apple lists one picture for each common action. We use the same idea from Phosphor, and never the same picture for two things.

| Action | Phosphor name | | Action | Phosphor name |
|---|---|---|---|---|
| Done, save | `check` | | Search | `magnifying-glass` |
| Close, cancel | `x` | | Filter | `funnel-simple` |
| Delete | `trash` | | Share | `share-network` |
| Undo | `arrow-u-up-left` | | Print | `printer` |
| Write | `note-pencil` | | Account | `user-circle` |
| Rename, edit | `pencil-simple` | | Calendar | `calendar-blank` |
| Copy | `copy` | | Add | `plus` |
| Attach | `paperclip` | | More | `dots-three` |

One difference on purpose: for Share, Apple uses a box with an arrow. Most Indian buyers use Android, where three joined dots is the known sign.

## 2. The app icon, the Icon Composer way

Source: [App icons](https://developer.apple.com/design/human-interface-guidelines/app-icons) and [Icon Composer](https://developer.apple.com/documentation/xcode/creating-your-app-icon-using-icon-composer).

| Apple asks | Our logo A |
|---|---|
| One idea, few shapes, plain background | Two halves of a zero on pink |
| Solid shapes that **overlap** and are partly see-through | The back half is at 75%, the front half solid. They meet on the slope of a Z |
| Clear edges, no thin lines | Thick, filled shapes |
| No words, no photo, no copied buttons | None |
| **No shine, shadow, blur or glow of your own.** The system adds them | None. Today's icon has a colour fade |
| A full square with no rounded corners. The system cuts them | 1024 × 1024, uncut |
| Main part in the middle | Centred |
| Same shape in every look | Only the colours change |

**Files, ready to drop in:** 1-back-half.svg (old folder, `ux/icon/1-back-half.svg`), 2-front-half.svg (old folder, `ux/icon/2-front-half.svg`), flat.svg (old folder, `ux/icon/flat.svg`).

**The six looks.** People choose how icons look on their phone. If we supply only some, Apple makes the others.

| Look | Background | Mark |
|---|---|---|
| Default | Brand pink `#FF3C75` | White |
| Dark | `#1C1C1E` | Soft pink `#FF6B95` |
| Clear light, clear dark | See-through | White, the system decides the rest |
| Tinted light, tinted dark | The person's own colour | The same, in light and dark |

**Steps on a Mac, about four:** import the two halves, set the background to pink, put each half in its own group and set the back one to 75%, then look at all six looks and at the smallest size. Let the shine stay on "Automatic".

**What to make for the web app now:**

| For | File |
|---|---|
| iPhone home screen | 180 × 180 PNG, full square |
| Android | 192 and 512 PNG, and one "maskable" with the mark inside the middle 80% |
| Android themed icons | One single-colour version |
| Browser tab | SVG, checked at 16 px |

I found nothing from Apple that says whether a web app's icon gets the glass looks. Try it on a real iPhone.

## 3. Liquid Glass

Source: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Color](https://developer.apple.com/design/human-interface-guidelines/color) and [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass).

Think of two layers. **Content** lies on the table: photos, words, lists. **Controls** float above it on glass.

| Apple asks | We do |
|---|---|
| Glass only on the control layer, **never on content** | Tab bar and Zee's button. On photos: the back and share buttons |
| Use it sparingly, and do not stack glass on glass | At most two pieces on a screen |
| "Regular" glass where there are words. "Clear" glass only over photos and film | Regular for bars and menus. Clear for the back and share buttons on a photo |
| Glass has no colour of its own. Words on it are black or white | Tab words are black. Only the open tab is pink, on its own lens |
| Colour the *background* of the one main button, not many things | One pink button |
| Fade the content just before it goes under a bar | A soft fade of the page colour |
| Corners follow each other, inside and outside | A round button in a round bar. Card corner = photo corner + space |
| The bar may shrink while scrolling down | Later. Only if people ask for more room |

**The recipe, all kinds of glass, the moving bar and the worst cases** are in [file 8](4-glass.md). The two things to remember: the fade behind the bar and the lens under the open tab are not decoration. Without the lens, the pink tab name falls to 3.3, and 4.5 is needed.

**When glass must turn solid:** the phone cannot draw blur; the person asked for [less see-through, or more contrast](https://developer.apple.com/design/human-interface-guidelines/accessibility). Safari does not tell websites about the first wish, so the glass must be readable without it. Blur also costs power on cheap phones: try it on a ₹10,000 Android, and use solid white if scrolling is not smooth.

## 4. Letters: Geist Sans, and its partners

Source: [Typography](https://developer.apple.com/design/human-interface-guidelines/typography). Your choice of Geist is good: it is free to use (SIL Open Font License), calm, and has the ₹ sign. Three things to know, checked in the font file:

- It has **no Hindi and no Telugu**. It needs partners.
- Its figures have different widths. "1111" is half as wide as "0000". **Always switch on equal-width figures for amounts and times.**
- It is 68 KB whole. As Google slices it, English is 28 KB and the part with ₹ is 16 KB. Manrope is 161 KB today.

**The best combination**

| For | Font | Why |
|---|---|---|
| English, numbers, ₹ | **Geist Sans** | One voice in the whole app |
| Hindi | **Noto Sans Devanagari** | Of four pairs I set side by side, the closest in height and darkness |
| Telugu | **Noto Sans Telugu** | The same family, so the three scripts sit well together |
| If Noto is missing, as on iPhone | Kohinoor, the iPhone's own | Nothing to download |
| Code, or a second display font | None | Apple asks for few typefaces. Geist Mono is not needed |

Noto is normally already on Android phones. If a phone lacks it, it is about 120 KB for each script: load it only on pages that need it.

I tried Anek (more character, but 136 to 251 KB a script) and Mukta (its Hindi looks smaller beside Geist, and it has no Telugu).

```css
font-family: Geist, 'Noto Sans Devanagari', 'Noto Sans Telugu',
             'Kohinoor Devanagari', 'Kohinoor Telugu', system-ui, sans-serif;
```

**Sizes.** Ours are five of Apple's own steps.

| Use | Apple's name | Size / line | Geist weight | Letter space |
|---|---|---|---|---|
| Page title, big amount | Title 1 | 28 / 34 | 600 | -0.02em |
| Section title | Title 3 | 20 / 25 | 600 | -0.01em |
| Main text. Names and buttons in 600 | Body, Headline | 17 / 22 | 400, 600 | 0 |
| Second line | Subhead | 15 / 20 | 400 | 0 |
| Times, tab names | Footnote | 13 / 18 | 400, 600 | 0 |

- Apple's smallest is 11. Ours is 13, for tired eyes and cheap screens.
- Never lighter than 400. Apple warns against thin letters.
- **Hindi and Telugu need more height:** line 1.55 times the size, and never tightened letters, or the marks above and below touch.
- Sizes in `rem`, so the phone's larger text setting works. Try at 200%.
- The logo word may be Geist 600 too. Then Manrope can go.

## 5. Colour and dark

Source: [Color](https://developer.apple.com/design/human-interface-guidelines/color), [Branding](https://developer.apple.com/design/human-interface-guidelines/branding) and [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode).

| Apple asks | We do |
|---|---|
| Brand colour for **main actions, badges and the open tab**, not everywhere | Exactly that ([changed by Apple in September 2026](https://developer.apple.com/design/human-interface-guidelines/branding)) |
| One colour, one meaning | Pink words can always be tapped |
| Never colour alone | A word with every state |
| At least 4.5 to 1 for small words, 3 to 1 for large or bold | All in [file 4](1-look.md#colours) |
| **No light/dark switch inside the app** | Follow the phone. The switch in the preview is only for you |
| Do not show the logo again and again | On sign-in and the shop's foot. Not on work screens |

## 6. Parts

| Part | Apple asks | We do |
|---|---|---|
| [Tab bar](https://developer.apple.com/design/human-interface-guidelines/tab-bars) | Places, not actions. Always there. One-word names. No "More". Never hide a tab, explain an empty one | Four places. Zee is an action, so it stands **beside** the bar |
| [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | 44 × 44 or more. One or two filled per screen. Differ by style, not size. A pressed look. Never fill a dangerous one | One filled. Each reply has a quiet Send, the end of the list has the pink "Send all" |
| [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) | One at a time. Half height first. Swipe down **and** a button to close | Zee's page. Ask before losing typed words |
| [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts) | Rare. Never for what can be undone. No "OK". Say Cancel for the way out | Only money, cancelling, deleting |
| [Lists](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables) | Short text. The row answers the finger | The whole row is the button |
| [Text boxes](https://developer.apple.com/design/human-interface-guidelines/text-fields) | A label, a hint, the right keyboard, checked at the right moment | Number keys for price and phone |
| [Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data) | Choices before typing. Do not ask for what you know | Eggless is three buttons |
| [Switches](https://developer.apple.com/design/human-interface-guidelines/toggles) | Only in a list row, and the change happens at once | Settings only |
| [Search](https://developer.apple.com/design/human-interface-guidelines/searching) | One place for everything, with suggestions | Pull down in Inbox and Orders. Or ask Zee |

## 7. Moments

| Moment | Apple asks | We do |
|---|---|---|
| [Opening the app](https://developer.apple.com/design/human-interface-guidelines/launching) | At once, where you left it. No logo screen | Today, from the last known data |
| [First time](https://developer.apple.com/design/human-interface-guidelines/onboarding) | Learn by doing. Put off what can wait. Sign in as late as you can | Real first item, no tour |
| [Waiting](https://developer.apple.com/design/human-interface-guidelines/loading) | Show something soon. Let people go on | Old content stays, new content slides in |
| [Undo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo) | Say what will be undone, and show it | "Sending to Pooja. Undo" |
| [Messages that vanish](https://developer.apple.com/design/human-interface-guidelines/accessibility) | Avoid timers. Some people need longer | Undo stays **10 seconds**, not 5 |
| [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) | Short, with a reason, never needed to understand. Not on things done all day | 100 to 280 ms |
| [Vibration](https://developer.apple.com/design/human-interface-guidelines/playing-haptics) | Short, seldom, can be off | "Mark ready" only |
| [Notifications](https://developer.apple.com/design/human-interface-guidelines/notifications) | Short, never twice for one thing, nothing private on the lock screen | "3 buyers are waiting", with no names |
| [Words](https://developer.apple.com/design/human-interface-guidelines/writing) | Clear, active, few "my" and "your". Errors beside the problem, without blame | "Shop link", not "My shop link" |
| [AI](https://developer.apple.com/design/human-interface-guidelines/generative-ai) | Say where AI is used and what it cannot do. Ask before what cannot be reversed. Easy to edit and undo | See below |

## What this changed in our own plan

Checking my earlier files against Apple's pages, I had six things wrong or unfinished. All are corrected.

| Before | Now | Why |
|---|---|---|
| "Never say AI on a seller's screen" | Say it plainly **once**, where Zee is first met and in Help: "Zee is an AI helper and can be wrong. You check before anything is sent" | People must know |
| Three pink Send buttons in Inbox | Quiet Send on each, one pink "Send all" | One or two filled per screen |
| Undo for 5 seconds | 10 seconds | Slow readers, screen readers |
| Zee's page closed only by swipe or outside tap | A Close button too | Always a clear way out |
| Grey tab names on glass | Black | Grey was too weak over photos |
| The phone's own letters | Geist with Noto | Your choice |

## Where we differ from Apple, on purpose

| Apple | We | Why |
|---|---|---|
| Capitals On Each Word of buttons | Only the first word | Plain language. Hindi and Telugu have no capitals |
| Icons without words in bars | Words almost everywhere | New app users guess icons wrong |
| Search at the end of the tab bar | Zee stands there | Zee also finds things. **Test this:** people with iPhones may expect search |
| Sign in as late as possible | Phone number first, for now | Drafts without an account need more building. Worth testing with new sellers |

## Not used

Apple's pages on games, watches, TV, Vision Pro, Mac menus and document icons (the last part of the Icons page) do not apply to a phone web app. I read the main rules of about 45 other pages, not every word of each.
