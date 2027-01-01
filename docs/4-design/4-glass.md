# 8. Kinds of glass, and how things answer the finger

> **Where this file says "Zee", read "your helper".** It is now a cat, a lion or a dog that the seller picks and names. The cat Mimi is the start. See [file 15](9-your-helper.md).

> **As it is drawn now, 31 December 2026.** The bar at the foot is clear glass, not white paper. The page runs under it and its colours shine through. Try it live: colour-preview.html (old folder, `ux/colour-preview.html`), scroll inside the phone.
>
> - **Slab:** white 62%, blur, colour 180%, bright edge, a light band along the top and bottom inside. In Brilliant it is its own "liquid glass" fill, so it even bends what is under it.
> - **Lens:** white 70 to 90% under the open tab, with its own small light. It slides in 0.45 seconds.
> - **The pet's button** is the same glass, round.
> - **No dark shadow under the slab.** It shone through and made the glass grey.
> - The page fades to 55% behind it, no longer to full. Tab names are `#45423F`, the open one `#1A1918`.
> - On tablet and laptop the bar on top is a lighter pane, without the bend.
> - On weak phones, and where blur does not exist, it turns into nearly white paper by itself ([file 14](11-keep-it-light.md)).

Try all of it in preview.html (old folder, `ux/preview.html`), under "Kinds of glass" and "Try the interactions". Read from Apple's pages on 31 December 2026. The recipe in this file is the current one.

**Honest limit:** Apple's real glass bends light. Only apps made with Apple's tools get it. Ours is a web copy: blur, a light edge, and movement.

## Kinds of glass

Apple's name for each is in brackets, from its [developer pages](https://developer.apple.com/documentation/swiftui/glass).

| Kind | Where we use it | Never |
|---|---|---|
| **Regular** (`regular`) | Tab bar, Zee's button, menus. Almost always this one | On cards, lists or chat |
| **Clear** (`clear`) | Back and share, on top of a cake photo | With small words, or over a plain page |
| **Clear with a dark layer** | The same buttons when the photo is bright | Over a dark photo, where it is not needed |
| **Tinted** (`tint`) | One main button that floats over content, such as "Pick a day" on a buyer's page | On more than one thing |
| **None** (`identity`) | When the person asks for less see-through | |

Shape: a round pill for buttons and bars, [a rounded box for larger things](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views), such as a menu.

**Frosted material is a different thing.** Apple keeps [four thicknesses for content](https://developer.apple.com/design/human-interface-guidelines/materials): ultra-thin, thin, regular, thick. We need one: a caption on a photo, at regular. Black words on it reach 7.9 in the worst case. Ultra-thin reaches 2.9, too weak.

## The recipe

| | Light | Dark |
|---|---|---|
| Bar | White at 62% | `#1C1C1E` at 62% |
| Lens under the open tab | White at 80% | `#2C2C2E` at 80% |
| Blur | 20 px, colour 180% | Same |
| Fade behind the bar | Page colour at 45% | Same |
| Glass with no fade behind it, such as a button on a photo | 62% | **70%** |
| Dark layer under clear glass, bright photo | 45% black | Same |
| Tinted button | `#C81E56` at 92% | Same |

Worst cases, worked out against pure black and pure white. Small words need 4.5, and icons need 3.

| | Light | Dark |
|---|---|---|
| Tab names, with the fade | 10.0 | 8.4 |
| Open tab in pink, on its lens, with the fade | 5.1 | 4.8 |
| Open tab in pink, **no lens** | 3.3, too weak | 3.5, too weak |
| Words, no fade, 62% | 6.3 | 4.3, too weak. So 70%, which gives 5.6 |
| White icon on clear glass over a white photo | 1.3 with no real dark layer, 2.4 at 35%, **3.4 at 45%** | |

Apple suggests a dark layer of [35%](https://developer.apple.com/design/human-interface-guidelines/materials). Its real glass also changes by itself. Ours does not, so we need 45%.

## The navigation bar

Before, the open tab only changed colour. Now a small piece of glass, the **lens**, sits under it. It also makes the pink readable.

| Moment | What happens | Time |
|---|---|---|
| Tap another tab | The lens slides there, stretches on the way and settles | 450 ms. The page changes at once, nobody waits |
| Hold the bar | The lens lifts and turns clearer | 250 ms |
| Drag along the bar | The lens follows the finger. Let go on a tab to open it | Follows live |
| Scroll down | The bar may shrink to the open tab. Scroll up or tap, and it is back | 300 ms. **Later**, only if people need the room |
| Tap Zee | Zee's page grows out of the button | 380 ms |
| Less motion is on | The lens jumps, nothing stretches | 0 |

The sliding lens copies how the iPhone's own bar behaves. Apple's pages say that glass [answers touch with more emphasis](https://developer.apple.com/design/human-interface-guidelines/motion), but give no numbers. **The times and sizes are mine.** Dragging is an extra: a tap always does the same.

## How each thing answers

| You do | It answers | The plain way that always works |
|---|---|---|
| Press glass | Light gathers under the finger, it swells a little. Slide off to cancel | Tap, or Enter |
| Tap "More" | [The button grows into its menu](https://developer.apple.com/documentation/swiftui/glasseffecttransition), and goes back into it | Tap, Escape to close |
| Pull a page by its small bar | [Half, full, or down to close](https://developer.apple.com/design/human-interface-guidelines/sheets) | Tap the small bar, or Close on the left |
| Swipe a reply left | Edit and Skip | The same two inside the chat |
| Hold a switch | The knob turns to glass. Apple allows this [one exception inside content](https://developer.apple.com/design/human-interface-guidelines/materials) | Tap |
| Scroll under a title | Soft: words fade out. Hard: a clear line | Nothing to do |
| Hold a row | A short menu, [with nothing that is only there](https://developer.apple.com/design/human-interface-guidelines/context-menus). **Later** | The buttons inside |

**Soft or hard edge:** soft on phones. [Hard](https://developer.apple.com/documentation/swiftui/scrolledgeeffectstyle) under a title with many controls, or above a table on the laptop. One edge per page, and only where something floats.

**Never a swipe that sends, deletes or takes money.** Swipes happen by accident.

## Rules for every movement

1. **Nothing is hidden behind a gesture.** Apple says shortcuts [add to the plain way, never replace it](https://developer.apple.com/design/human-interface-guidelines/gestures).
2. **It starts within 100 ms**, and can be stopped half way.
3. **It comes from where you touched**, and goes back there.
4. **Not at the left edge of the phone.** Both iPhone and Android use that swipe to go back.
5. **Vibration once, for "Mark ready".** It [can be switched off](https://developer.apple.com/design/human-interface-guidelines/playing-haptics), and iPhone web apps may not have it.
6. **Only position, size and see-through move.** The menu and shrinking bar in the preview change width, which is heavier. Build those two another way if a cheap phone stutters.

## Order to build

1. Glass bar with fade and lens. Solid when the phone cannot draw blur.
2. Press feedback on all buttons.
3. Zee's page growing from its button, then the pull bar.
4. Swipe on a reply, after five sellers have used the plain buttons.
5. Shrinking bar and hold menu, only if somebody misses them.

## Not checked

No real phone yet, so blur on a ₹10,000 Android is unknown. Not compared side by side with a real iPhone. TalkBack and VoiceOver not tried.
