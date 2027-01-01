# Order of work

Each step is its own release, so each can be taken back alone. **Steps 0 to 11 are one run.** Steps 12 to 14 wait for your accounts and for real numbers.

**How it is built:** backend first, then the new screens, in every step. What each step changes, which screens it brings and what you try by hand stands in [the build plan](../2-system/plans/platform/59-build-plan.md).

```mermaid
flowchart LR
  Z["0 to 4<br/>Safe ground"] --> Y["5 to 7<br/>Light and clean"] --> X["8 to 10<br/>Bakery and specialities"] --> W["11<br/>Automatic replies"] --> V["12<br/>First real shops"] --> U["13<br/>Services"] --> T["14<br/>Growth"]
```

| Step | What you get | Details | State |
|---:|---|---|---|
| **0** | **New home.** This folder, a private GitHub project, the app without demo and films, tests, the first release mark, the new addresses for buyers, sellers and you | [46, section 6](../2-system/plans/platform/46-four-layers.md#6-high-reliability-the-short-answer), [56](../2-system/plans/platform/56-addresses-and-own-domains.md) | **Built.** The app is here, written new, in Git and on GitHub |
| **1** | **Danger first.** No cheerful reply to a sad message, alerts that skip every limit | [47, 4.5](../2-system/plans/platform/47-changes-team-and-cracks.md#45-the-ai) | **Built.** Nobody who knows the subject has read the words yet |
| **2** | **No surprise bill.** One list of settings, limits for codes, alerts and photos | [44, section 2](../2-system/plans/platform/44-api-calls-flaws-and-new-design.md#2-the-flaws) | **Built** |
| **3** | **Stay standing.** Time limits, orderly stop, alarms to your phone | [47, 4.4](../2-system/plans/platform/47-changes-team-and-cracks.md#44-server-and-worker) | **Built.** Tested on this PC only |
| **4** | **Change a live database** without losing anything, and a copy that was brought back once | [47, 1.5](../2-system/plans/platform/47-changes-team-and-cracks.md#15-changing-a-live-database) | The change program is ready, the practice is open |
| **5** | **Light and fast.** Screens get told instead of asking all the time. Notices on top | [43, section 5](../2-system/plans/platform/43-scaling-and-fewer-calls.md#5-the-fixes-in-order), [notices](../4-design/15-notices-on-top.md) | **Built** |
| **6** | **Fair turns.** A busy shop never slows a small one | [46, section 13](../2-system/plans/platform/46-four-layers.md#13-workloads-who-goes-first) | Mostly not needed any more: a reply is worked out only when a talk is opened ([0014](../2-system/decisions/0014-replies-when-the-talk-is-opened.md)). Messages to Instagram wait in their own line for each shop, so a busy shop does not hold up a small one. The speed test with many shops was left out on your word on 1 January 2027, and comes with step 12 |
| **7** | **Clean house.** One list of errors, stronger sign-in for you, the photo road | [45, part 2](../2-system/plans/platform/45-low-level-designs.md#part-2-photos) | **Built** |
| **8** | **Items, for bakery and gift shop.** And a seller's own domain | [42](../2-system/plans/shops/42-speciality-stores.md), [50](../2-system/plans/shops/50-bakery-and-food.md), [starting data](../2-system/starting-data.md), [56](../2-system/plans/platform/56-addresses-and-own-domains.md) | **Built, with the Excel file.** Own domains were tested on this PC only, with names that exist only there |
| **9** | **Days and hours.** Work days, "Make it today", new dates, the calendar, cancelling as the seller chose | [51](../2-system/plans/orders/51-work-plan-and-moving-orders.md), [54](../2-system/plans/orders/54-calendar.md) | **Built**, with repeating tasks, hours and reminders. Google comes in step 13 |
| **10** | **When something goes wrong.** Nobody came, part of the money back, ill after eating | [50, section 8](../2-system/plans/shops/50-bakery-and-food.md#8-food-safety-and-law) | **Built** |
| **11** | **Automatic replies with a flow map, offers, several jobs for the helper** | [52](../2-system/plans/messages/52-automatic-replies.md), [58](../2-system/plans/messages/58-flow-map.md), [55](../2-system/plans/messages/55-replies-offers-and-voice.md) | **Built:** offers, automatic replies and the flow map for Instagram and Facebook, one inbox with WhatsApp too, the page with all ready replies, and the helper, typed and spoken. Meta exists only in the tests so far |
| **12** | **First real shops.** Real login codes, Cashfree, Meta's check, speed tests, one baker with ten orders. Messages kept in two cities, old chats | [46, section 5](../2-system/plans/platform/46-four-layers.md#5-the-speed-test-as-a-whole), [57](../2-system/plans/messages/57-message-storage-and-training.md) | Waits for you |
| **13** | **The other kinds of shops, services and booking.** Wedding sellers, reminders, Google Calendar | [48](../2-system/plans/shops/48-service-sellers.md), [49](../2-system/plans/orders/49-booking-calendar.md) | Waits for step 12 |
| **14** | **Growth**, only when the numbers ask for it | [46, section 7](../2-system/plans/platform/46-four-layers.md#7-scalability) | Later |

**"Built" means** tested by programs and looked at by me. You have not tried it yet, so no step is done. What exactly exists: [the app as it is built](../2-system/architecture.md).

**The new look** ([design](../4-design/README.md)) is built together with each step: a step that touches a screen brings its new screen. Offers stood in no step before; I put them in step 11.

**Done** means: every box under "Ready when" of that plan is ticked, the tests are green, and you have tried it by hand.

**14 February 2027:** take no live cake orders on that day. The first rush should not be the first test.

Next: [your decisions](5-decisions.md)
